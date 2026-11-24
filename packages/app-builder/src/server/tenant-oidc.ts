import { type MarbleCoreApi } from '@app-builder/infra/marblecore-api';
import { isNotFoundHttpError } from '@app-builder/models';
import {
  adaptTenantDomain,
  adaptTenantOidcConfiguration,
  type TenantDomain,
  type TenantOidcConfiguration,
  type TenantOidcConfigurationInput,
} from '@app-builder/models/tenant-oidc';

/** `null` when the tenant has no OIDC configuration yet. */
export async function getTenantOidcConfiguration(
  api: MarbleCoreApi,
  tenantId: string,
): Promise<TenantOidcConfiguration | null> {
  try {
    return adaptTenantOidcConfiguration(await api.getTenantOidcConfiguration(tenantId));
  } catch (error) {
    if (isNotFoundHttpError(error)) return null;
    throw error;
  }
}

export async function putTenantOidcConfiguration(
  api: MarbleCoreApi,
  tenantId: string,
  input: TenantOidcConfigurationInput,
): Promise<void> {
  // A full replace: the backend resets any omitted field, and an omitted `sso_enabled` means true.
  await api.putTenantOidcConfiguration(tenantId, {
    issuer: input.issuer,
    client_id: input.clientId,
    client_secret: input.clientSecret,
    scopes: input.scopes,
    extra_params: input.extraParams,
    email_claim: input.emailClaim,
    sso_enabled: input.ssoEnabled,
  });
}

export async function listTenantOidcDomains(api: MarbleCoreApi, tenantId: string): Promise<TenantDomain[]> {
  const domains = await api.listTenantOidcDomains(tenantId);
  return domains.map(adaptTenantDomain);
}

export async function createTenantOidcDomain(api: MarbleCoreApi, tenantId: string, domain: string): Promise<void> {
  // Without `verified`, the domain stays pending until a Marble admin verifies it.
  await api.createTenantOidcDomain(tenantId, { domain });
}
