import { type CreatedApiKey } from '@app-builder/models/api-keys';
import { type AuthErrors } from '@app-builder/models/auth-errors';
import { getServerEnv } from '@app-builder/utils/environment';
import { useSession } from '@tanstack/react-start/server';
import { type Token } from 'marble-api';

export type AuthSessionData = {
  authToken?: Token;
  provider?: 'firebase' | 'oidc';
  /** Set when the OIDC session was opened through a tenant IdP found by email discovery. */
  oidcTenantId?: string;
  /** Provider refresh token (OIDC or Firebase) used to refresh the Marble token server-side during SSR. */
  refreshToken?: string;
  /** Epoch ms of the last authenticated request, used to enforce the sliding idle timeout. */
  lastActivityAt?: number;
  /** Epoch ms of the last sign-in, used to enforce the organization session max age. */
  authenticatedAt?: number;
  /** Organization last written to the `last_organization` cookie, so requests skip re-reading that cookie. */
  rememberedOrganizationId?: string;
  authError?: { message: AuthErrors };
  createdApiKey?: CreatedApiKey;
};

// Absolute session lifetime (cookie maxAge). The idle timeout is enforced
// in-app via `lastActivityAt`; see `isAuthenticated`.
const DEFAULT_SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days
// Sliding idle timeout: a session is logged out after this much inactivity,
// independently of the absolute lifetime enforced by the session cookie maxAge.
const DEFAULT_SESSION_IDLE_TIMEOUT = 60 * 60 * 24; // 24h

/** Instance session limits in seconds. Organizations can only shorten them. */
export function getInstanceSessionLimits() {
  return {
    maxAge: Number(getServerEnv('SESSION_MAX_AGE')) || DEFAULT_SESSION_MAX_AGE,
    idleTimeout: Number(getServerEnv('SESSION_IDLE_TIMEOUT')) || DEFAULT_SESSION_IDLE_TIMEOUT,
  };
}

export function useAuthSession() {
  return useSession<AuthSessionData>({
    name: 'user_session',
    password: getServerEnv('SESSION_SECRET'),
    maxAge: getInstanceSessionLimits().maxAge,
    cookie: {
      sameSite: 'lax',
      httpOnly: true,
    },
  });
}

// Outlives `user_session` (logout, idle timeout, expiry) so the next sign-in in this browser reopens this organization.
export function useLastOrganizationSession() {
  return useSession<{ organizationId?: string }>({
    name: 'last_organization',
    password: getServerEnv('SESSION_SECRET'),
    // Expires a year after first issue (h3 never moves createdAt); the first request after the next sign-in writes it again.
    maxAge: 60 * 60 * 24 * 365,
    cookie: { sameSite: 'lax', httpOnly: true },
  });
}
