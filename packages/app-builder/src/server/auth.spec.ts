import { beforeEach, describe, expect, it, vi } from 'vitest';

const TENANT_ID = 'dd3f4dae-8d90-45ac-892d-e9c1a64d59a2';
const OTHER_TENANT_ID = '1b2f0c5e-6a7d-4e8f-9a0b-1c2d3e4f5a6b';
const ORGANIZATION_ID = '7c1f6a2e-3c0b-4a51-9f27-2b8e4a7d9c10';
const LEGACY_CONFIG = { issuer: 'https://legacy.example' };
const DISCOVERY = {
  tenant_id: TENANT_ID,
  issuer: 'https://tenant.example',
  client_id: 'client',
  redirect_uri: 'https://app.example/oidc/callback',
  scopes: ['openid'],
};

const {
  clearSession,
  discoverTenantOidc,
  lastOrganization,
  listMyOrganizations,
  postToken,
  refreshTenantOidcToken,
  setOauth2Cookie,
  setToast,
  session,
  updateLastOrganization,
  updateSession,
} = vi.hoisted(() => {
  const session: {
    data: {
      refreshToken?: string;
      authError?: unknown;
      authenticatedAt?: number;
      lastActivityAt?: number;
      authToken?: unknown;
      rememberedOrganizationId?: string;
      [key: string]: unknown;
    };
  } = { data: {} };
  const lastOrganization = { data: {} as { organizationId?: string } };
  return {
    session,
    lastOrganization,
    updateLastOrganization: vi.fn(async (update: { organizationId?: string }) => {
      Object.assign(lastOrganization.data, update);
    }),
    listMyOrganizations: vi.fn(async () => ({ organizations: [] as { id: string; environment: string }[] })),
    updateSession: vi.fn(async (update: Record<string, unknown>) => {
      Object.assign(session.data, update);
    }),
    clearSession: vi.fn(async () => {
      session.data = {};
    }),
    discoverTenantOidc: vi.fn(),
    postToken: vi.fn(),
    refreshTenantOidcToken: vi.fn(),
    setOauth2Cookie: vi.fn(),
    setToast: vi.fn(),
  };
});

vi.mock('@app-builder/services/auth/auth-session.server', () => ({
  useAuthSession: async () => ({ data: session.data, update: updateSession, clear: clearSession }),
  getInstanceSessionLimits: () => ({ maxAge: 604800, idleTimeout: 86400 }),
  useLastOrganizationSession: async () => ({ data: lastOrganization.data, update: updateLastOrganization }),
}));
vi.mock('@app-builder/services/toast.server', () => ({ setToast }));
vi.mock('@app-builder/utils/csrf.server', () => ({ CsrfError: class extends Error {}, validateCsrf: vi.fn() }));
vi.mock('@app-builder/utils/environment', () => ({ getServerEnv: () => 'http://api' }));
vi.mock('@app-builder/services/auth/oidc.server', () => ({
  discoverTenantOidc,
  makeOidcService: (config: unknown) => makeOidcService(config),
  refreshTenantOidcToken,
  setOauth2Cookie,
  tenantOidcClientConfig: (discovery: { issuer: string }) => ({ issuer: discovery.issuer }),
}));
vi.mock('@app-builder/server/app-config', () => ({
  getAppConfig: async () => ({ auth: { oidc: LEGACY_CONFIG } }),
}));
vi.mock('@app-builder/infra/marblecore-api', () => ({
  createMarbleApi: () => ({ getCredentials: async () => ({}) }),
}));
vi.mock('@app-builder/models/user', () => ({
  adaptCurrentUser: () => ({ organizationId: null, actorIdentity: {} }),
}));
vi.mock('marble-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('marble-api')>()),
  marblecoreApi: { postToken, listMyOrganizations },
}));

const buildAuthorizationUrl = vi.fn(async () => ({
  url: 'https://idp.example/authorize',
  state: 'state',
  codeVerifier: 'verifier',
}));
const makeOidcService = vi.fn(async (_config: unknown) => ({ buildAuthorizationUrl }));

const tokenWithCredentials = (credentials: object) => ({
  access_token: `h.${Buffer.from(JSON.stringify({ credentials })).toString('base64url')}.s`,
  token_type: 'Bearer',
  expires_at: '2100-01-01T00:00:00Z',
});
const marbleToken = (email: unknown) => tokenWithCredentials({ actor_identity: { email } });

const authService = () => import('./auth');

const request = new Request('https://app.example/');
const switchOrganization = async () =>
  (await authService()).changeOrganization(request, { csrf: 'csrf', newOrganizationId: ORGANIZATION_ID });

describe('authenticateOidc', () => {
  const signIn = async (refreshToken: string) => {
    const tokens = { sub: 'sub', accessToken: 'access', refreshToken, idToken: 'id', expiredAt: 0 };
    await (await authService()).authenticateOidc(request, tokens, {
      successRedirect: '/app',
      failureRedirect: '/sign-in',
      tenantId: TENANT_ID,
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    session.data = { provider: 'oidc', oidcTenantId: TENANT_ID, refreshToken: 'stored' };
    postToken.mockResolvedValue(marbleToken('ada@example.com'));
  });

  it('never carries a stored refresh token over to a sign-in that returned none', async () => {
    await signIn('');

    expect(updateSession).toHaveBeenCalledWith(expect.objectContaining({ refreshToken: undefined }));
    expect(session.data.refreshToken).toBeUndefined();
  });

  it('stores the refresh token the sign-in returned', async () => {
    await signIn('new');

    expect(session.data.refreshToken).toBe('new');
  });

  it('keeps the session unchanged when Marble rejects the sign-in', async () => {
    postToken.mockRejectedValue(new Error('rejected'));

    await signIn('');

    expect(session.data.refreshToken).toBe('stored');
  });

  it('keeps the max-age clock running when the sign-in completes an organization switch', async () => {
    session.data = { ...session.data, authenticatedAt: 1000, lastActivityAt: 1000 };
    const tokens = { sub: 'sub', accessToken: 'access', refreshToken: 'new', idToken: 'id', expiredAt: 0 };

    await (await authService())
      .authenticateOidc(request, tokens, {
        successRedirect: '/app-router',
        failureRedirect: '/app-router',
        organizationId: ORGANIZATION_ID,
      })
      .catch((response: Response) => response);

    expect(session.data.authenticatedAt).toBe(1000);
    expect(session.data.lastActivityAt).toBeGreaterThan(1000);
  });

  it('shows a toast instead of a sign-in error when a switch is rejected', async () => {
    postToken.mockRejectedValue(new Error('rejected'));
    const tokens = { sub: 'sub', accessToken: 'access', refreshToken: 'new', idToken: 'id', expiredAt: 0 };

    const { redirectTo } = await (await authService()).authenticateOidc(request, tokens, {
      successRedirect: '/sign-in',
      failureRedirect: '/app-router',
      organizationId: ORGANIZATION_ID,
      failureToast: 'failed',
    });

    expect(setToast).toHaveBeenCalledWith({ type: 'error', message: 'failed' });
    expect(session.data.authError).toBeUndefined();
    expect(session.data.refreshToken).toBe('stored');
    expect(redirectTo).toBe('/app-router');
  });
});

describe('isAuthenticated with an expired Marble token', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.data = {
      provider: 'oidc',
      oidcTenantId: TENANT_ID,
      refreshToken: 'expiring',
      authToken: { ...marbleToken('ada@example.com'), expires_at: '2000-01-01T00:00:00Z' },
    };
    postToken.mockResolvedValue(marbleToken('ada@example.com'));
  });

  it('refreshes once for parallel and late requests carrying the same refresh token', async () => {
    refreshTenantOidcToken
      .mockResolvedValueOnce({ idToken: 'id', accessToken: 'access', refreshToken: 'rotated' })
      .mockRejectedValue(new Error('OIDC token request failed with status 401'));
    const { isAuthenticated } = await authService();
    const expiredSession = structuredClone(session.data);
    const requestWithExpiredCookie = () => {
      session.data = structuredClone(expiredSession);
      return isAuthenticated(request);
    };

    const parallel = await Promise.all([requestWithExpiredCookie(), requestWithExpiredCookie()]);
    const late = await requestWithExpiredCookie();

    expect([...parallel, late]).not.toContain(null);
    expect(refreshTenantOidcToken).toHaveBeenCalledTimes(1);
    expect(session.data.refreshToken).toBe('rotated');
  });

  it.each([
    { switchRotates: true, newest: 'third' },
    { switchRotates: false, newest: 'second' },
  ])(
    'gives a late request the newest refresh token (switch rotates: $switchRotates)',
    async ({ switchRotates, newest }) => {
      const tag = `:${switchRotates}`;
      const rotations: Record<string, string | undefined> = {
        [`first${tag}`]: `second${tag}`,
        [`second${tag}`]: switchRotates ? `third${tag}` : undefined,
      };
      session.data.refreshToken = `first${tag}`;
      refreshTenantOidcToken.mockImplementation(async (_tenantId: string, token: string) => ({
        idToken: 'id',
        accessToken: 'access',
        refreshToken: rotations[token],
      }));
      const { isAuthenticated } = await authService();
      const expiredSession = structuredClone(session.data);

      await isAuthenticated(request);
      await switchOrganization();
      session.data = structuredClone(expiredSession);
      await isAuthenticated(request);

      expect(refreshTenantOidcToken).toHaveBeenCalledTimes(2);
      expect(session.data.refreshToken).toBe(`${newest}${tag}`);
    },
  );
});

describe('changeOrganization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    discoverTenantOidc.mockResolvedValue(DISCOVERY);
    postToken.mockResolvedValue(marbleToken('ada@example.com'));
  });

  it('refreshes and replaces the refresh token when one is stored', async () => {
    session.data = { provider: 'oidc', oidcTenantId: TENANT_ID, refreshToken: 'stored' };
    refreshTenantOidcToken.mockResolvedValue({ idToken: 'id', accessToken: 'access', refreshToken: 'rotated' });

    await expect(switchOrganization()).resolves.toBeUndefined();

    expect(refreshTenantOidcToken).toHaveBeenCalledWith(TENANT_ID, 'stored');
    expect(session.data.refreshToken).toBe('rotated');
    expect(buildAuthorizationUrl).not.toHaveBeenCalled();
  });

  describe('without a stored refresh token', () => {
    const noToken = { provider: 'oidc', authToken: marbleToken('Ada@Example.com') };

    it('sends a tenant user to their identity provider, remembering the organization', async () => {
      session.data = { ...noToken, oidcTenantId: TENANT_ID };

      await expect(switchOrganization()).resolves.toEqual({ redirectTo: 'https://idp.example/authorize' });

      expect(discoverTenantOidc).toHaveBeenCalledWith('example.com');
      expect(makeOidcService).toHaveBeenCalledWith({ issuer: DISCOVERY.issuer });
      expect(buildAuthorizationUrl).toHaveBeenCalledWith({ loginHint: 'Ada@Example.com' });
      expect(setOauth2Cookie).toHaveBeenCalledWith(
        request,
        expect.objectContaining({ tenantId: TENANT_ID, organizationId: ORGANIZATION_ID, redirectTo: '/app-router' }),
      );
    });

    it('sends a deployment-wide user to the deployment identity provider', async () => {
      session.data = noToken;

      await expect(switchOrganization()).resolves.toEqual({ redirectTo: 'https://idp.example/authorize' });

      expect(discoverTenantOidc).not.toHaveBeenCalled();
      expect(makeOidcService).toHaveBeenCalledWith(LEGACY_CONFIG);
    });

    it('allows a deployment-wide user without an email claim to sign in again', async () => {
      session.data = { ...noToken, authToken: marbleToken(undefined) };

      await expect(switchOrganization()).resolves.toEqual({ redirectTo: 'https://idp.example/authorize' });

      expect(buildAuthorizationUrl).toHaveBeenCalledWith({ loginHint: undefined });
      expect(discoverTenantOidc).not.toHaveBeenCalled();
    });

    it.each([{ email: 42 }, { email: { email: 'ada@example.com' } }, { email: ['ada@example.com'] }])(
      'rejects a non-string email claim before starting the tenant sign-in: $email',
      async ({ email }) => {
        session.data = { ...noToken, oidcTenantId: TENANT_ID, authToken: marbleToken(email) };

        await expect(switchOrganization()).rejects.toMatchObject({ name: 'ZodError' });

        expect(discoverTenantOidc).not.toHaveBeenCalled();
        expect(makeOidcService).not.toHaveBeenCalled();
        expect(setOauth2Cookie).not.toHaveBeenCalled();
        expect(updateSession).not.toHaveBeenCalled();
      },
    );

    it('fails when the email domain now belongs to another tenant', async () => {
      session.data = { ...noToken, oidcTenantId: OTHER_TENANT_ID };

      await expect(switchOrganization()).rejects.toThrow();

      expect(setOauth2Cookie).not.toHaveBeenCalled();
    });
  });
});

describe('isAuthenticated session limits', () => {
  const now = Date.now();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    {
      name: 'the organization idle timeout',
      token: { session_idle_timeout_seconds: 300 },
      data: { lastActivityAt: now - 301_000 },
    },
    {
      name: 'the organization max age',
      token: { session_max_age_seconds: 3600 },
      data: { lastActivityAt: now, authenticatedAt: now - 3601_000 },
    },
    {
      name: 'the instance idle timeout over a longer organization one',
      token: { session_idle_timeout_seconds: 1_000_000 },
      data: { lastActivityAt: now - 86401_000 },
    },
    {
      name: 'the instance max age over a longer organization one',
      token: { session_max_age_seconds: 1_000_000 },
      data: { lastActivityAt: now, authenticatedAt: now - 604801_000 },
    },
  ])('logs out after $name', async ({ token, data }) => {
    session.data = { provider: 'firebase', authToken: { ...marbleToken('ada@example.com'), ...token }, ...data };

    await expect((await authService()).isAuthenticated(request)).resolves.toBeNull();

    expect(clearSession).toHaveBeenCalled();
    expect(postToken).not.toHaveBeenCalled();
  });

  it('keeps a session within the organization limits', async () => {
    // Stop at the user lookup that follows the limit checks.
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    session.data = {
      provider: 'firebase',
      authToken: {
        ...marbleToken('ada@example.com'),
        session_idle_timeout_seconds: 300,
        session_max_age_seconds: 3600,
      },
      lastActivityAt: now - 60_000,
      authenticatedAt: now - 60_000,
    };

    await (await authService()).isAuthenticated(request).catch(() => null);
    fetchSpy.mockRestore();

    expect(clearSession).not.toHaveBeenCalled();
    expect(session.data.authenticatedAt).toBe(now - 60_000);
  });
});

describe('refresh', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    postToken.mockResolvedValue(marbleToken('ada@example.com'));
  });

  it('does not rebuild a cleared session from a provider token', async () => {
    session.data = { provider: 'firebase' };

    const redirect = await (await authService())
      .refresh(request, { idToken: 'id', csrf: 'csrf' }, { failureRedirect: '/sign-in' })
      .catch((response: Response) => response);

    expect((redirect as Response).headers.get('Location')).toBe('/sign-in');
    expect(clearSession).toHaveBeenCalled();
    expect(postToken).not.toHaveBeenCalled();
  });

  it('starts the session limits at sign-in and keeps the organization limits from the token', async () => {
    session.data = { lastActivityAt: 1 };
    postToken.mockResolvedValue({ ...marbleToken('ada@example.com'), session_idle_timeout_seconds: 600 });

    await (await authService()).authenticate(
      request,
      { idToken: 'id', csrf: 'csrf' },
      { successRedirect: '/app', failureRedirect: '/sign-in' },
    );

    expect(session.data.authenticatedAt).toBeGreaterThan(1);
    expect(session.data.lastActivityAt).toBe(session.data.authenticatedAt);
    expect(session.data['authToken']).toMatchObject({ session_idle_timeout_seconds: 600 });
  });
});

describe('remembered organization', () => {
  const PRODUCTION_ORG = '3a9e1d7c-5b2f-4c8a-9e61-0d4b7f2a8c35';
  const STAGING_ORG = 'b6c2e8f4-1a7d-4f3b-8c59-2e0a9d6b4f17';
  const signIn = async () =>
    (await authService()).authenticate(
      request,
      { idToken: 'id', csrf: 'csrf' },
      { successRedirect: '/app', failureRedirect: '/sign-in' },
    );

  beforeEach(() => {
    vi.clearAllMocks();
    session.data = {};
    postToken.mockResolvedValue(marbleToken('ada@example.com'));
    listMyOrganizations.mockResolvedValueOnce({
      organizations: [
        { id: PRODUCTION_ORG, environment: 'production' },
        { id: STAGING_ORG, environment: 'staging' },
      ],
    });
  });

  it('reopens the organization remembered by this browser', async () => {
    lastOrganization.data = { organizationId: STAGING_ORG };

    await expect(signIn()).resolves.toEqual({ redirectTo: '/app' });

    expect(postToken).toHaveBeenLastCalledWith(
      expect.objectContaining({ organizationId: STAGING_ORG }),
      expect.anything(),
    );
  });

  it('falls back to the default organization when the remembered one is not a membership', async () => {
    lastOrganization.data = { organizationId: ORGANIZATION_ID };

    await signIn();

    expect(postToken).toHaveBeenLastCalledWith(
      expect.objectContaining({ organizationId: PRODUCTION_ORG }),
      expect.anything(),
    );
  });
});

describe('isAuthenticated', () => {
  const PRODUCTION_ORG = '3a9e1d7c-5b2f-4c8a-9e61-0d4b7f2a8c35';
  const STAGING_ORG = 'b6c2e8f4-1a7d-4f3b-8c59-2e0a9d6b4f17';

  beforeEach(() => {
    vi.clearAllMocks();
    lastOrganization.data = { organizationId: PRODUCTION_ORG };
    session.data = { rememberedOrganizationId: PRODUCTION_ORG, lastActivityAt: Date.now() };
  });

  it.each([
    { previous: 'the remembered organization', token: tokenWithCredentials({ organization_id: PRODUCTION_ORG }) },
    { previous: 'the same new organization', token: tokenWithCredentials({ organization_id: STAGING_ORG }) },
    { previous: 'no organization', token: marbleToken('ada@example.com') },
  ])('writes the last organization once when a request with $previous precedes a switch', async ({ token }) => {
    const { isAuthenticated } = await authService();

    session.data.authToken = token;
    await isAuthenticated(request);
    session.data.authToken = tokenWithCredentials({ organization_id: STAGING_ORG });
    await isAuthenticated(request);

    expect(updateLastOrganization.mock.calls).toEqual([[{ organizationId: STAGING_ORG }]]);
    expect(lastOrganization.data.organizationId).toBe(STAGING_ORG);
    expect(session.data.rememberedOrganizationId).toBe(STAGING_ORG);
  });
});
