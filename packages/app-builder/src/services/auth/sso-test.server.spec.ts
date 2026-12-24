import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkDiscovery, checkIdToken, finishSsoTest, readEmail, type SsoTestCookieData } from './sso-test.server';

vi.mock('@app-builder/utils/environment', () => ({ getServerEnv: () => 'secret' }));

const ISSUER = 'https://idp.example.com';
const discovery = {
  issuer: ISSUER,
  authorization_endpoint: `${ISSUER}/authorize`,
  token_endpoint: `${ISSUER}/token`,
  jwks_uri: `${ISSUER}/keys`,
};
const HTTP_ISSUER = 'http://localhost:8080/realms/marble';
const httpDiscovery = {
  issuer: HTTP_ISSUER,
  authorization_endpoint: `${HTTP_ISSUER}/auth`,
  token_endpoint: `${HTTP_ISSUER}/token`,
  jwks_uri: `${HTTP_ISSUER}/certs`,
};
const validClaims = { iss: ISSUER, aud: 'client', nonce: 'nonce', sub: 'user-1' };
const header = { alg: 'RS256' };
const expected = { issuer: ISSUER, clientId: 'client', nonce: 'nonce', signingAlgs: ['RS256'] };

describe('the test sign-in mirrors the backend', () => {
  const cases: [string, () => unknown, unknown][] = [
    [
      'an issuer with a trailing slash',
      () => checkDiscovery(ISSUER, { ...discovery, issuer: `${ISSUER}/` }, false),
      { ok: false, error: 'issuer_mismatch' },
    ],
    [
      'a missing endpoint',
      () => checkDiscovery(ISSUER, { ...discovery, jwks_uri: undefined }, false),
      { ok: false, error: 'invalid_discovery' },
    ],
    [
      'credentials in an endpoint',
      () => checkDiscovery(ISSUER, { ...discovery, jwks_uri: 'https://user:pass@idp.example.com/keys' }, false),
      { ok: false, error: 'insecure_url' },
    ],
    [
      'an http issuer outside development',
      () => checkDiscovery(HTTP_ISSUER, httpDiscovery, false),
      { ok: false, error: 'insecure_url' },
    ],
    [
      'an http issuer in development',
      () => checkDiscovery(HTTP_ISSUER, httpDiscovery, true),
      expect.objectContaining({ ok: true }),
    ],
    [
      'RS256 when no listed algorithm is supported',
      () => checkDiscovery(ISSUER, { ...discovery, id_token_signing_alg_values_supported: ['HS256'] }, false),
      expect.objectContaining({ ok: true, signingAlgs: ['RS256'] }),
    ],
    [
      'an unsupported signing algorithm',
      () => checkIdToken({ alg: 'HS256' }, validClaims, expected),
      { reason: 'signing_alg', value: 'HS256' },
    ],
    [
      'another audience',
      () => checkIdToken(header, { ...validClaims, aud: ['other'] }, expected),
      { reason: 'audience' },
    ],
    [
      'an audience list with the client',
      () => checkIdToken(header, { ...validClaims, aud: ['other', 'client'] }, expected),
      null,
    ],
    ['another nonce', () => checkIdToken(header, { ...validClaims, nonce: 'replayed' }, expected), { reason: 'nonce' }],
    [
      'a string email_verified',
      () => checkIdToken(header, { ...validClaims, email_verified: 'true' }, expected),
      { reason: 'claim_type', value: 'email_verified' },
    ],
    ['an unverified email', () => readEmail({ email: 'ada@example.com', email_verified: false }, ''), null],
    ['a missing custom claim', () => readEmail({ email: 'ada@example.com', email_verified: true }, 'upn'), null],
    ['an unverified custom claim', () => readEmail({ upn: 'ada@example.com' }, 'upn'), 'ada@example.com'],
  ];
  it.each(cases)('%s', (_, check, result) => {
    expect(check()).toEqual(result);
  });
});

describe('finishSsoTest token exchange', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const pending: SsoTestCookieData = {
    state: 'state',
    codeVerifier: 'verifier',
    nonce: 'nonce',
    issuer: ISSUER,
    clientId: 'client',
    redirectUri: 'https://app.example.com/oidc/callback',
    tokenEndpoint: `${ISSUER}/token`,
    signingAlgs: ['RS256'],
    startedAt: Date.now(),
    code: 'the-code',
  };
  const secret = "a b!*'()~";
  const json =
    (body: unknown, status = 200) =>
    () =>
      new Response(JSON.stringify(body), { status });
  const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const tokens = json({
    access_token: 'access',
    id_token: `${base64url(header)}.${base64url({ ...validClaims, email: 'ada@example.com', email_verified: true })}.sig`,
  });
  const success = { status: 'success', email: 'ada@example.com', testedAt: expect.any(String) };

  it.each([
    { name: 'Basic accepted', responses: [tokens], result: success },
    {
      name: 'Basic refused, body accepted',
      responses: [json({ error: 'invalid_client' }, 401), tokens],
      result: success,
    },
    {
      name: 'the Basic error over a body invalid_client',
      responses: [
        json({ error: 'invalid_grant', error_description: 'Code expired' }, 400),
        json({ error: 'invalid_client' }, 401),
      ],
      result: { status: 'error', error: 'token_exchange_failed', detail: 'Code expired' },
    },
    {
      name: 'invalid_client from both attempts',
      responses: [json({ error: 'invalid_client' }, 401), json({ error: 'invalid_client' }, 401)],
      result: { status: 'error', error: 'invalid_client' },
    },
    {
      name: 'a refusal without a body',
      responses: [json({}, 400), json({}, 400)],
      result: { status: 'error', error: 'token_exchange_failed', reason: 'http_status', value: '400' },
    },
  ])('reports $name', async ({ responses, result }) => {
    for (const response of responses) fetchMock.mockImplementationOnce(async () => response());

    expect(await finishSsoTest(pending, { clientSecret: secret, emailClaim: '' })).toEqual(result);
    const [basic, body] = fetchMock.mock.calls.map(([, init]) => init);
    expect(new Headers(basic?.headers).get('Authorization')).toBe(
      `Basic ${Buffer.from('client:a+b%21%2A%27%28%29~').toString('base64')}`,
    );
    expect(Object.fromEntries(basic?.body as URLSearchParams)).toMatchObject({
      code: 'the-code',
      code_verifier: 'verifier',
    });
    if (body)
      expect(Object.fromEntries(body.body as URLSearchParams)).toMatchObject({
        client_id: 'client',
        client_secret: secret,
      });
  });
});
