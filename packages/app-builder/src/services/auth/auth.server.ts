import { type GetFeatureAccessAPIClientWithAuth } from '@app-builder/infra/feature-access-api';
import { type GetMarbleCoreAPIClientWithAuth, type MarbleCoreApi } from '@app-builder/infra/marblecore-api';
import { adaptAuthErrors, type CurrentUser } from '@app-builder/models';
import { AppConfig } from '@app-builder/models/app-config';
import { emptyFeatureAccesses, type FeatureAccesses } from '@app-builder/models/feature-access';
import { type AiAssistRepository } from '@app-builder/repositories/AiAssistRepository';
import { type AnalyticsRepository } from '@app-builder/repositories/AnalyticsRepository';
import { type ApiKeyRepository } from '@app-builder/repositories/ApiKeyRepository';
import { AppConfigRepository } from '@app-builder/repositories/AppConfigRepository';
import { type AuditEventsRepository } from '@app-builder/repositories/AuditEventsRepository';
import { type CaseRepository } from '@app-builder/repositories/CaseRepository';
import { Client360Repository } from '@app-builder/repositories/Client360Repository';
import { ContinuousScreeningRepository } from '@app-builder/repositories/ContinuousScreeningRepository';
import { CustomerAggregateRepository } from '@app-builder/repositories/CustomerAggregateRepository';
import { type CustomListsRepository } from '@app-builder/repositories/CustomListRepository';
import { type DataModelRepository } from '@app-builder/repositories/DataModelRepository';
import { type DecisionRepository } from '@app-builder/repositories/DecisionRepository';

import { type makeGetFeatureAccessRepository } from '@app-builder/repositories/FeatureAccessRepository';
import { type GraphRepository } from '@app-builder/repositories/GraphRepository';
import { type InboxRepository } from '@app-builder/repositories/InboxRepository';
import { type OrganizationRepository, readMyOrganizations } from '@app-builder/repositories/OrganizationRepository';
import { PersonalSettingsRepository } from '@app-builder/repositories/PersonalSettingsRepository';
import { type RuleSnoozeRepository } from '@app-builder/repositories/RuleSnoozeRepository';
import { type ScenarioIterationRuleRepository } from '@app-builder/repositories/ScenarioIterationRuleRepository';
import { type ScenarioIterationScreeningRepository } from '@app-builder/repositories/ScenarioIterationScreeningRepository';
import { type ScenarioRepository } from '@app-builder/repositories/ScenarioRepository';
import { type ScreeningRepository } from '@app-builder/repositories/ScreeningRepository';
import { type TestRunRepository } from '@app-builder/repositories/TestRunRepository';
import { type UserRepository } from '@app-builder/repositories/UserRepository';
import { type UserScoringRepository } from '@app-builder/repositories/UserScoringRepository';
import { type WebhookRepository } from '@app-builder/repositories/WebhookRepository';
import { Tokens } from '@app-builder/routes/oidc/auth';
import {
  type AuthSessionData,
  getInstanceSessionLimits,
  useAuthSession,
} from '@app-builder/services/auth/auth-session.server';
import { setToast } from '@app-builder/services/toast.server';
import { CsrfError, validateCsrf } from '@app-builder/utils/csrf.server';
import { getServerEnv } from '@app-builder/utils/environment';
import * as Sentry from '@sentry/node';
import { BackendGlobalError, marblecoreApi, type Token, TokenService, TokenServiceUpdate } from 'marble-api';
import * as z from 'zod/v4';
import { type makeI18nextServerService } from '../i18n/i18next.server';
import { captureUnexpectedError } from '../monitoring';
import { refreshFirebaseIdToken } from './firebase.server';
import {
  discoverTenantOidc,
  type makeOidcService,
  type OidcClientConfig,
  refreshTenantOidcToken,
  setOauth2Cookie,
  tenantOidcClientConfig,
} from './oidc.server';

function redirect(url: string, init?: { status?: number; headers?: HeadersInit }): Response {
  const headers = new Headers(init?.headers);
  headers.set('Location', url);
  return new Response(null, { status: init?.status ?? 302, headers });
}

interface AuthenticatedInfo {
  provider: AuthSessionData['provider'];
  /**
   * @deprecated Use repositories directly
   */
  apiClient: MarbleCoreApi;
  tokenService: TokenService<string>;

  decision: DecisionRepository;
  cases: CaseRepository;
  continuousScreening: ContinuousScreeningRepository;
  customerAggregates: CustomerAggregateRepository;
  screening: ScreeningRepository;
  customListsRepository: CustomListsRepository;
  dataModelRepository: DataModelRepository;
  apiKey: ApiKeyRepository;
  analytics: AnalyticsRepository;
  testRun: TestRunRepository;
  webhookRepository: WebhookRepository;
  graph: GraphRepository;
  ruleSnoozeRepository: RuleSnoozeRepository;
  organization: OrganizationRepository;
  scenario: ScenarioRepository;
  scenarioIterationRuleRepository: ScenarioIterationRuleRepository;
  scenarioIterationScreeningRepository: ScenarioIterationScreeningRepository;
  user: CurrentUser;
  entitlements: FeatureAccesses;
  inbox: InboxRepository;
  personalSettings: PersonalSettingsRepository;
  aiAssistSettings: AiAssistRepository;
  client360: Client360Repository;
  auditEvents: AuditEventsRepository;
  userScoring: UserScoringRepository;
  appConfig: AppConfigRepository;
}

// Throttle activity writes so we don't re-issue the session cookie on every request.
const SESSION_ACTIVITY_WRITE_THROTTLE_MS = 60 * 1000; // 1 min

/** Sign-in starts both session limits, so a stale `lastActivityAt` never logs out a fresh sign-in. */
const startSessionClock = () => {
  const now = Date.now();
  return { authenticatedAt: now, lastActivityAt: now };
};

const isMarbleTokenExpired = (token: Token): boolean => {
  return Date.parse(token.expires_at) < Date.now();
};

const schema = z.object({
  type: z.enum(['google', 'microsoft', 'email']),
  idToken: z.string(),
  refreshToken: z.string().optional(),
  csrf: z.string(),
});
export type AuthPayload = z.infer<typeof schema>;

/** `redirectTo` is the identity provider's sign-in page, which completes the switch on its way back. */
export type OrganizationChangeResult = { redirectTo: string } | undefined;

interface MakeAuthenticationServerServiceArgs {
  marbleCoreApiClient: MarbleCoreApi;
  getMarbleCoreAPIClientWithAuth: GetMarbleCoreAPIClientWithAuth;
  getFeatureAccessAPIClientWithAuth: GetFeatureAccessAPIClientWithAuth;
  getAppConfigRepository: (marbleCoreApiClient: MarbleCoreApi) => AppConfigRepository;
  getUserRepository: (marbleCoreApiClient: MarbleCoreApi) => UserRepository;
  getInboxRepository: (marbleCoreApiClient: MarbleCoreApi) => InboxRepository;

  getDecisionRepository: (marbleCoreApiClient: MarbleCoreApi) => DecisionRepository;
  getCaseRepository: (marbleCoreApiClient: MarbleCoreApi) => CaseRepository;
  getContinuousScreeningRepository: (marbleCoreApiClient: MarbleCoreApi) => ContinuousScreeningRepository;
  getCustomerAggregateRepository: (marbleCoreApiClient: MarbleCoreApi) => CustomerAggregateRepository;
  getScreeningRepository: (marbleCoreApiClient: MarbleCoreApi) => ScreeningRepository;
  getCustomListRepository: (marbleCoreApiClient: MarbleCoreApi) => CustomListsRepository;
  getOrganizationRepository: (marbleCoreApiClient: MarbleCoreApi, organizationId: string) => OrganizationRepository;
  getScenarioRepository: (marbleCoreApiClient: MarbleCoreApi) => ScenarioRepository;
  getScenarioIterationRuleRepository: (marbleCoreApiClient: MarbleCoreApi) => ScenarioIterationRuleRepository;
  getScenarioIterationScreeningRepository: (marbleCoreApiClient: MarbleCoreApi) => ScenarioIterationScreeningRepository;
  getDataModelRepository: (marbleCoreApiClient: MarbleCoreApi) => DataModelRepository;
  getApiKeyRepository: (marbleCoreApiClient: MarbleCoreApi) => ApiKeyRepository;
  getAnalyticsRepository: (marbleCoreApiClient: MarbleCoreApi) => AnalyticsRepository;
  getTestRunRepository: (marbleCoreApiClient: MarbleCoreApi) => TestRunRepository;
  getWebhookRepository: (marbleCoreApiClient: MarbleCoreApi) => WebhookRepository;
  getGraphRepository: (marbleCoreApiClient: MarbleCoreApi) => GraphRepository;
  getRuleSnoozeRepository: (marbleCoreApiClient: MarbleCoreApi) => RuleSnoozeRepository;
  getFeatureAccessRepository: ReturnType<typeof makeGetFeatureAccessRepository>;
  getPersonalSettingsRepository: (marbleCoreApiClient: MarbleCoreApi) => PersonalSettingsRepository;
  getAiAssistSettingsRepository: (marbleCoreApiClient: MarbleCoreApi) => AiAssistRepository;
  getClient360TablesRepository: (marbleCoreApiClient: MarbleCoreApi) => Client360Repository;
  getAuditEventsRepository: (marbleCoreApiClient: MarbleCoreApi) => AuditEventsRepository;
  getUserScoringRepository: (marbleCoreApiClient: MarbleCoreApi) => UserScoringRepository;
  makeOidcService: (config: OidcClientConfig) => ReturnType<typeof makeOidcService>;
  i18nextService: ReturnType<typeof makeI18nextServerService>;
}

function expectedErrors(error: unknown) {
  return error instanceof CsrfError || error instanceof z.ZodError;
}

export function makeAuthenticationServerService({
  marbleCoreApiClient: unauthenticatedMarbleCoreApiClient,
  getMarbleCoreAPIClientWithAuth,
  getFeatureAccessAPIClientWithAuth,
  getAppConfigRepository,
  getUserRepository,
  getInboxRepository,
  getDecisionRepository,
  getCaseRepository,
  getContinuousScreeningRepository,
  getCustomerAggregateRepository,
  getScreeningRepository,
  getCustomListRepository,
  getOrganizationRepository,
  getScenarioRepository,
  getScenarioIterationRuleRepository,
  getScenarioIterationScreeningRepository,
  getDataModelRepository,
  getApiKeyRepository,
  getAnalyticsRepository,
  getTestRunRepository,
  getWebhookRepository,
  getGraphRepository,
  getRuleSnoozeRepository,
  getFeatureAccessRepository,
  getPersonalSettingsRepository,
  getAiAssistSettingsRepository,
  getClient360TablesRepository,
  getAuditEventsRepository,
  getUserScoringRepository,
  makeOidcService,
  i18nextService,
}: MakeAuthenticationServerServiceArgs) {
  async function refreshOidcTokens(
    appConfig: AppConfig,
    refreshToken: string,
    tenantId: string | undefined,
  ): Promise<{ idToken: string; accessToken: string; refreshToken: string | null }> {
    if (tenantId) {
      const tokens = await refreshTenantOidcToken(tenantId, refreshToken);
      return { idToken: tokens.idToken, accessToken: tokens.accessToken, refreshToken: tokens.refreshToken || null };
    }

    const oidc = await makeOidcService(appConfig.auth.oidc);
    const response = await oidc.refreshToken(refreshToken);
    return {
      idToken: response.idToken(),
      accessToken: response.accessToken(),
      refreshToken: response.hasRefreshToken() ? response.refreshToken() : null,
    };
  }

  /**
   * Exchange the provider refresh token (Firebase or OIDC) stored in the session
   * for a fresh Marble token. Returns a `status: false` update when no refresh is
   * possible (no stored refresh token, or unsupported provider).
   *
   * Used both proactively when an SSR request finds an expired Marble token (see
   * `isAuthenticated`) and reactively when the backend answers 401 (see the
   * authorization fetch middleware via `getTokenService`).
   */
  async function refreshMarbleToken(organizationIdOverride?: string): Promise<TokenServiceUpdate> {
    const appConfigRepository = getAppConfigRepository(unauthenticatedMarbleCoreApiClient);
    const appConfig = await appConfigRepository.getAppConfig();
    const authSession = await useAuthSession();
    const storedRefreshToken = authSession.data.refreshToken;
    const organizationId = organizationIdOverride ?? organizationIdFromMarbleToken(authSession.data);

    if (!storedRefreshToken) {
      return { status: false, marbleToken: null, refreshToken: null };
    }

    if (authSession.data.provider === 'oidc') {
      const tenantId = authSession.data.oidcTenantId;
      const response = await refreshOidcTokens(appConfig, storedRefreshToken, tenantId);

      const marbleToken = await getToken({
        idToken: response.idToken,
        oldToken: response.accessToken,
        organizationId,
        tenantId,
      });

      return { status: true, marbleToken, refreshToken: response.refreshToken };
    }

    if (authSession.data.provider === 'firebase') {
      const { idToken, refreshToken } = await refreshFirebaseIdToken(appConfig, storedRefreshToken);

      const marbleToken = await getToken({ idToken, organizationId });

      return { status: true, marbleToken, refreshToken };
    }

    return { status: false, marbleToken: null, refreshToken: null };
  }

  function getTokenService(marbleAccessToken: string, request: Request | undefined = undefined): TokenService<string> {
    let update: { value: TokenServiceUpdate } = {
      value: { status: false, marbleToken: null, refreshToken: null },
    };

    return {
      getToken: () => Promise.resolve(update.value.marbleToken?.access_token ?? marbleAccessToken),
      getUpdate: () => update.value,
      get tokenUpdated() {
        return update.value.status;
      },
      refreshToken: async () => {
        if (request) {
          const result = await refreshMarbleToken();
          if (result.status) {
            update.value = result;
            return result.marbleToken.access_token;
          }
        }

        // No refresh possible — force a logout.
        const authSession = await useAuthSession();
        await authSession.clear();
        throw redirect('/sign-in');
      },
    };
  }

  async function authenticate(
    request: Request,
    payload: { idToken: string; refreshToken?: string; csrf: string },
    options: {
      successRedirect: string;
      failureRedirect: string;
    },
  ): Promise<{ redirectTo: string }> {
    const authSession = await useAuthSession();
    const preferredOrganizationId = organizationIdFromMarbleToken(authSession.data);
    let redirectUrl = options.failureRedirect;

    try {
      await validateCsrf(request, payload.csrf);

      const marbleToken = await getToken({ idToken: payload.idToken, preferredOrganizationId });

      await authSession.update({
        authToken: marbleToken,
        provider: 'firebase',
        oidcTenantId: undefined,
        authError: undefined,
        ...startSessionClock(),
        // Persist the Firebase refresh token so the server can refresh the Marble
        // token during SSR without a browser (fixes logout after inactivity).
        ...(payload.refreshToken ? { refreshToken: payload.refreshToken } : {}),
      });
      redirectUrl = options.successRedirect;
    } catch (error) {
      await authSession.update({ authError: { message: adaptAuthErrors(error) } });
      redirectUrl = options.failureRedirect;

      // Sign-in failures otherwise bounce the user back silently. Expected errors
      // (CSRF, validation) aren't reported to Sentry, so log the cause for observability.
      console.warn('[auth] sign-in failed', {
        cause: error instanceof Error ? `${error.constructor.name}: ${error.message}` : String(error),
      });

      if (!expectedErrors(error)) {
        captureUnexpectedError(error, 'auth.server@authenticate', request);
      }
    }

    return { redirectTo: redirectUrl };
  }

  async function authenticateOidc(
    request: Request,
    tokens: Tokens,
    options: {
      successRedirect: string;
      failureRedirect: string;
      tenantId?: string;
      /** The organization to open, when this sign-in completes an organization switch. */
      organizationId?: string;
      /** Shown instead of a sign-in error, for a user who stays signed in and never sees the sign-in page. */
      failureToast?: string;
    },
  ): Promise<never> {
    const authSession = await useAuthSession();
    const preferredOrganizationId = organizationIdFromMarbleToken(authSession.data);
    let redirectUrl = options.failureRedirect;

    try {
      const { idToken, accessToken, refreshToken } = tokens;
      const { tenantId } = options;

      const { organizationId } = options;
      const marbleToken = await getToken({
        idToken,
        oldToken: accessToken,
        organizationId,
        preferredOrganizationId,
        tenantId,
      });

      await authSession.update({
        authToken: marbleToken,
        provider: 'oidc',
        oidcTenantId: tenantId,
        authError: undefined,
        // An organization switch continues the current session, so it must not restart the max-age clock.
        ...(organizationId && authSession.data.authenticatedAt ? { lastActivityAt: Date.now() } : startSessionClock()),
        // A stored token may belong to another account or identity provider: never carry it over.
        refreshToken: refreshToken || undefined,
      });

      redirectUrl = options.successRedirect;
    } catch (error) {
      if (options.failureToast) {
        await setToast({ type: 'error', message: options.failureToast });
      } else {
        await authSession.update({ authError: { message: adaptAuthErrors(error) } });
      }
      redirectUrl = options.failureRedirect;

      if (!expectedErrors(error)) {
        captureUnexpectedError(error, 'auth.server@authenticate', request);
      }
    }

    throw redirect(redirectUrl);
  }

  async function refresh(
    request: Request,
    payload: { idToken?: string; csrf: string; newOrganizationId?: string },
    options: {
      failureRedirect: string;
      preserveSessionOnFailure?: boolean;
    },
  ): Promise<void> {
    const authSession = await useAuthSession();
    const organizationId = payload.newOrganizationId ?? organizationIdFromMarbleToken(authSession?.data);
    // Never rebuild a session that was cleared or has expired: only sign-in starts one.
    if (!authSession.data.authToken) {
      await authSession.clear();
      throw redirect(options.failureRedirect);
    }
    try {
      await validateCsrf(request, payload.csrf);

      // OIDC has no Firebase client user. Exchange the refresh token stored at
      // sign-in for credentials scoped to the requested organization.
      if (!payload.idToken) {
        if (authSession.data.provider !== 'oidc') {
          throw new Error('Missing id token');
        }

        const refreshed = await refreshMarbleToken(payload.newOrganizationId);
        if (!refreshed.status) {
          throw new Error('Unable to refresh stored OIDC credentials');
        }

        await authSession.update({
          authToken: refreshed.marbleToken,
          ...(refreshed.refreshToken ? { refreshToken: refreshed.refreshToken } : {}),
        });
        return;
      }

      const marbleToken = await getToken({ idToken: payload.idToken, organizationId });

      await authSession.update({ authToken: marbleToken });
    } catch (error) {
      if (!expectedErrors(error)) {
        captureUnexpectedError(error, 'auth.server@refresh', request);
      }
      if (options.preserveSessionOnFailure) {
        throw error;
      }

      await authSession.clear();
      throw redirect(options.failureRedirect);
    }
  }

  async function changeOrganization(
    request: Request,
    payload: { csrf: string; newOrganizationId: string; idToken?: string },
  ): Promise<OrganizationChangeResult> {
    const authSession = await useAuthSession();
    if (authSession.data.provider === 'firebase') {
      if (!payload.idToken) throw new Error('A Firebase ID token is required to switch organizations');
      await refresh(
        request,
        { ...payload, idToken: payload.idToken },
        {
          failureRedirect: '/sign-in',
          preserveSessionOnFailure: true,
        },
      );
      return undefined;
    }

    if (authSession.data.provider !== 'oidc') throw new Error('Unsupported authentication provider');
    await validateCsrf(request, payload.csrf);
    const appConfig = await getAppConfigRepository(unauthenticatedMarbleCoreApiClient).getAppConfig();
    const tenantId = authSession.data.oidcTenantId;
    if (!authSession.data.refreshToken) {
      return { redirectTo: await startOrganizationSwitchSignIn(request, appConfig, authSession.data, payload) };
    }
    const response = await refreshOidcTokens(appConfig, authSession.data.refreshToken, tenantId);
    // Rotation may invalidate the old refresh token even if the target
    // organization exchange fails. Keep the active Marble token until success.
    if (response.refreshToken) {
      await authSession.update({ refreshToken: response.refreshToken });
    }
    const marbleToken = await getToken({
      idToken: response.idToken,
      oldToken: response.accessToken,
      organizationId: payload.newOrganizationId,
      tenantId,
    });
    await authSession.update({ authToken: marbleToken });
    return undefined;
  }

  /** Without a refresh token, only the identity provider can issue the tokens for another organization. */
  async function startOrganizationSwitchSignIn(
    request: Request,
    appConfig: AppConfig,
    session: AuthSessionData,
    { newOrganizationId }: { newOrganizationId: string },
  ): Promise<string> {
    const tenantId = session.oidcTenantId;
    const email = emailFromMarbleToken(session);

    let config = appConfig.auth.oidc;
    if (tenantId) {
      const domain = email?.slice(email.lastIndexOf('@') + 1).toLowerCase();
      const discovery = domain ? await discoverTenantOidc(domain) : null;
      if (discovery?.tenant_id !== tenantId) throw new Error('The tenant identity provider cannot be found');
      config = tenantOidcClientConfig(discovery);
    }

    const oidc = await makeOidcService(config);
    const { url, state, codeVerifier } = await oidc.buildAuthorizationUrl({ loginHint: email });
    setOauth2Cookie(request, {
      state,
      codeVerifier,
      tenantId,
      organizationId: newOrganizationId,
      redirectTo: '/app-router',
    });
    return url;
  }

  async function isAuthenticated(
    request: Request,
    options?: { successRedirect?: never; failureRedirect?: never },
  ): Promise<AuthenticatedInfo | null>;
  async function isAuthenticated(
    request: Request,
    options: { successRedirect: string; failureRedirect?: never },
  ): Promise<null>;
  async function isAuthenticated(
    request: Request,
    options: { successRedirect?: never; failureRedirect: string },
  ): Promise<AuthenticatedInfo>;
  async function isAuthenticated(
    request: Request,
    options: { successRedirect: string; failureRedirect: string },
  ): Promise<null>;
  async function isAuthenticated(
    request: Request,
    options:
      | { successRedirect?: never; failureRedirect?: never }
      | { successRedirect: string; failureRedirect?: never }
      | { successRedirect?: never; failureRedirect: string }
      | { successRedirect: string; failureRedirect: string } = {},
  ): Promise<AuthenticatedInfo | null> {
    const authSession = await useAuthSession();

    let marbleToken = authSession.data.authToken;

    const now = Date.now();
    const { lastActivityAt, authenticatedAt } = authSession.data;

    // Sliding idle timeout and absolute max age since sign-in. The organization
    // values come with the Marble token and can only shorten the instance limits.
    const instance = getInstanceSessionLimits();
    const idleTimeoutMs = Math.min(marbleToken?.session_idle_timeout_seconds ?? Infinity, instance.idleTimeout) * 1000;
    const maxAgeMs = Math.min(marbleToken?.session_max_age_seconds ?? Infinity, instance.maxAge) * 1000;
    if (
      marbleToken &&
      ((lastActivityAt && now - lastActivityAt > idleTimeoutMs) ||
        (authenticatedAt && now - authenticatedAt > maxAgeMs))
    ) {
      await authSession.clear();
      if (options.failureRedirect) throw redirect(options.failureRedirect);
      else return null;
    }

    // The browser can't see the Marble token expiry under SSR, so an expired
    // token would otherwise log the user out after inactivity. If we hold a
    // provider refresh token, mint a fresh Marble token server-side first.
    if (marbleToken && isMarbleTokenExpired(marbleToken)) {
      const refreshed = await refreshMarbleToken().catch((error) => {
        console.warn(`SSR token refresh failed: ${error.message}`);

        return null;
      });
      if (refreshed?.status) {
        await authSession.update({
          authToken: refreshed.marbleToken,
          ...(refreshed.refreshToken ? { refreshToken: refreshed.refreshToken } : {}),
        });
        marbleToken = refreshed.marbleToken;
      }
    }

    if (!marbleToken || isMarbleTokenExpired(marbleToken)) {
      if (options.failureRedirect) throw redirect(options.failureRedirect);
      else return null;
    }

    // Record activity for the idle timeout, throttled to avoid re-issuing the
    // session cookie on every request.
    if (!lastActivityAt || now - lastActivityAt > SESSION_ACTIVITY_WRITE_THROTTLE_MS) {
      // Sessions opened before `authenticatedAt` existed start their max age here.
      await authSession.update({ lastActivityAt: now, ...(!authenticatedAt && { authenticatedAt: now }) });
    }

    const tokenService = getTokenService(marbleToken.access_token, request);
    const marbleCoreApiClient = getMarbleCoreAPIClientWithAuth(tokenService);
    const featureAccessApiClient = getFeatureAccessAPIClientWithAuth(
      getTokenService(marbleToken.access_token, request),
    );

    let user: CurrentUser;
    let entitlements: FeatureAccesses;
    try {
      user = await getUserRepository(marbleCoreApiClient).getCurrentUser();
      entitlements = user.organizationId
        ? await getFeatureAccessRepository(featureAccessApiClient).getEntitlements()
        : emptyFeatureAccesses();
    } catch (err) {
      if (err instanceof BackendGlobalError) {
        const t = await i18nextService.getFixedT(request, ['common']);
        const message =
          err.code === 'disallowed-network'
            ? t('common:errors.backend_global_error.disallowed-network')
            : t('common:errors.backend_global_error.unknown');
        await setToast({
          type: 'error',
          message,
        });
      }

      Sentry.captureException(err);
      if (options.failureRedirect) throw redirect(options.failureRedirect);
      else return null;
    }

    if (options.successRedirect) throw redirect(options.successRedirect);

    return {
      provider: authSession.data.provider,
      tokenService,
      apiClient: marbleCoreApiClient,

      decision: getDecisionRepository(marbleCoreApiClient),
      cases: getCaseRepository(marbleCoreApiClient),
      continuousScreening: getContinuousScreeningRepository(marbleCoreApiClient),
      customerAggregates: getCustomerAggregateRepository(marbleCoreApiClient),
      screening: getScreeningRepository(marbleCoreApiClient),
      customListsRepository: getCustomListRepository(marbleCoreApiClient),
      scenario: getScenarioRepository(marbleCoreApiClient),
      scenarioIterationRuleRepository: getScenarioIterationRuleRepository(marbleCoreApiClient),
      scenarioIterationScreeningRepository: getScenarioIterationScreeningRepository(marbleCoreApiClient),
      organization: getOrganizationRepository(marbleCoreApiClient, user.organizationId),
      dataModelRepository: getDataModelRepository(marbleCoreApiClient),
      apiKey: getApiKeyRepository(marbleCoreApiClient),
      analytics: getAnalyticsRepository(marbleCoreApiClient),
      testRun: getTestRunRepository(marbleCoreApiClient),
      webhookRepository: getWebhookRepository(marbleCoreApiClient),
      graph: getGraphRepository(marbleCoreApiClient),
      ruleSnoozeRepository: getRuleSnoozeRepository(marbleCoreApiClient),
      user,
      entitlements,
      inbox: getInboxRepository(marbleCoreApiClient),
      personalSettings: getPersonalSettingsRepository(marbleCoreApiClient),
      aiAssistSettings: getAiAssistSettingsRepository(marbleCoreApiClient),
      client360: getClient360TablesRepository(marbleCoreApiClient),
      auditEvents: getAuditEventsRepository(marbleCoreApiClient),
      userScoring: getUserScoringRepository(marbleCoreApiClient),
      appConfig: getAppConfigRepository(marbleCoreApiClient),
    };
  }

  async function logout(_request: Request, options: { redirectTo: string }): Promise<{ redirectTo: string }> {
    const authSession = await useAuthSession();
    await authSession.clear();
    return { redirectTo: options.redirectTo };
  }

  return {
    makeOidcService,
    authenticate,
    authenticateOidc,
    refresh,
    changeOrganization,
    isAuthenticated,
    logout,
  };
}

async function getToken({
  idToken,
  oldToken,
  organizationId,
  preferredOrganizationId,
  tenantId,
}: {
  idToken: string;
  oldToken?: string;
  organizationId?: string;
  preferredOrganizationId?: string;
  tenantId?: string;
}) {
  // Refreshes and switches use an explicit organization. Sign-in first resolves
  // memberships for the incoming account before reusing a session preference.
  const token = await marblecoreApi.postToken(
    {
      authorization: `Bearer ${idToken}`,
      xOidcAccessToken: oldToken,
      xMarbleTenantId: tenantId,
      organizationId: organizationId,
    },
    { baseUrl: getServerEnv('MARBLE_API_URL') },
  );
  if (organizationId) return token;
  const organizations = await readMyOrganizations(() =>
    marblecoreApi.listMyOrganizations({
      headers: { authorization: `Bearer ${token.access_token}` },
      baseUrl: getServerEnv('MARBLE_API_URL'),
    }),
  );
  if (!organizations.length) return token;
  const selectedOrganization =
    organizations.find((org) => org.id === preferredOrganizationId) ??
    organizations.find((org) => org.environment === 'production') ??
    organizations[0]!;
  const tokenWithOrg = await marblecoreApi.postToken(
    {
      authorization: `Bearer ${idToken}`,
      xOidcAccessToken: oldToken,
      xMarbleTenantId: tenantId,
      organizationId: selectedOrganization.id,
    },
    { baseUrl: getServerEnv('MARBLE_API_URL') },
  );
  return tokenWithOrg;
}

const marbleTokenEmailClaimsSchema = z.object({
  credentials: z
    .object({
      actor_identity: z.object({ email: z.string().optional() }).optional(),
    })
    .optional(),
});

function emailFromMarbleToken(authSessionData: AuthSessionData) {
  const payload = authSessionData.authToken?.access_token.split('.')[1];
  if (!payload) return undefined;

  const claims = marbleTokenEmailClaimsSchema.parse(JSON.parse(Buffer.from(payload, 'base64url').toString()));
  return claims.credentials?.actor_identity?.email;
}

function organizationIdFromMarbleToken(authSessionData?: AuthSessionData): string | undefined {
  if (!authSessionData?.authToken) return undefined;
  const accessToken = authSessionData.authToken.access_token;
  const payload = accessToken.split('.')[1];
  if (!payload) return undefined;

  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
    credentials?: { organization_id?: string };
  };
  const organizationId = claims.credentials?.organization_id;

  // Tokens issued without an org carry the nil UUID.
  if (!organizationId || organizationId === '00000000-0000-0000-0000-000000000000') return undefined;
  return organizationId;
}
