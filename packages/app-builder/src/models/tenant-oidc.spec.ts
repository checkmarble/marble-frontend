import { describe, expect, it } from 'vitest';
import { buildSsoRecoveryCurl, buildSsoUpdateCurl } from './tenant-oidc';

describe('SSO recovery commands', () => {
  // The body is the single-quoted shell word after `-d`; `'\''` is how a quote is written inside it.
  const parseBody = (curl: string) => JSON.parse(curl.slice(curl.indexOf("-d '") + 4, -1).replaceAll(`'\\''`, "'"));

  it('keep the stored secret, quote the key and write the configuration back', () => {
    const withoutKey = buildSsoRecoveryCurl({ apiUrl: 'https://api.example.com' });
    const withKey = buildSsoRecoveryCurl({ apiUrl: 'https://api.example.com', apiKey: `a'b$c` });
    expect(withoutKey).not.toContain('client_secret');
    expect(withoutKey).not.toContain('export');
    expect(withKey.split('\n')[0]).toBe(`export MARBLE_API_KEY='a'\\''b$c'`);
    expect(withKey.split('\n').slice(1).join('\n')).toBe(withoutKey);

    const configuration = {
      issuer: 'https://idp.example.com',
      clientId: `it's "a" \\client`,
      scopes: ['openid', 'offline_access'],
      extraParams: { prompt: "o'clock" },
      emailClaim: 'upn',
      ssoEnabled: true,
    };
    expect(parseBody(buildSsoUpdateCurl({ apiUrl: null, configuration }))).toEqual({
      issuer: configuration.issuer,
      client_id: configuration.clientId,
      scopes: configuration.scopes,
      extra_params: configuration.extraParams,
      email_claim: 'upn',
      sso_enabled: true,
    });
    expect(parseBody(buildSsoUpdateCurl({ apiUrl: null, configuration: null }))).toMatchObject({
      client_secret: 'your-client-secret',
      sso_enabled: false,
    });
  });
});
