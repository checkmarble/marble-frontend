import { appConfigMiddleware } from '@app-builder/middlewares/app-config-middleware';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import {
  type CurrentUser,
  isForbiddenHttpError,
  isHttpError,
  isMarbleError,
  isNotFoundHttpError,
  isStatusBadRequestHttpError,
  isStatusConflictHttpError,
  isUnprocessableEntityHttpError,
  marbleApiErrorMessage,
} from '@app-builder/models';
import { type ExportedFields } from '@app-builder/models/data-model';
import { adaptInboxUserCreateBody } from '@app-builder/models/inbox';
import {
  adaptUnavailability,
  type PersonalSettings,
  transformUnavailability,
} from '@app-builder/models/personal-settings';
import { normalizeRoleBindings } from '@app-builder/models/user';
import {
  adaptWebhookRegisterBodyDto,
  adaptWebhookUpdateBodyDto,
  adaptWebhookWithSecret,
} from '@app-builder/models/webhook';
import {
  addSsoDomainPayloadSchema,
  auditEventsFiltersSchema,
  auditEventsPaginationSchema,
  createApiKeyPayloadSchema,
  createInboxPayloadSchema,
  createInboxUserPayloadSchema,
  createSsoRecoveryKeyPayloadSchema,
  createTagPayloadSchema,
  createUserPayloadSchema,
  createWebhookPayloadSchema,
  createWebhookSecretPayloadSchema,
  deleteApiKeyPayloadSchema,
  deleteInboxPayloadSchema,
  deleteInboxUserPayloadSchema,
  deleteTagPayloadSchema,
  deleteWebhookPayloadSchema,
  editInboxUserAutoAssignPayloadSchema,
  exportedFieldSchema,
  grantOrganizationAccessPayloadSchema,
  organizationGrantRoleSchema,
  revokeOrganizationAccessPayloadSchema,
  revokeWebhookSecretPayloadSchema,
  saveSsoConfigurationPayloadSchema,
  updateAllowedNetworksPayloadSchema,
  updateInboxPayloadSchema,
  updateInboxUserPayloadSchema,
  updateOrganizationPayloadSchema,
  updateOrganizationScenariosPayloadSchema,
  updateOrganizationSessionsPayloadSchema,
  updateOrganizationUserPayloadSchema,
  updateScreeningProvidersPayloadSchema,
  updateTagPayloadSchema,
  updateWebhookPayloadSchema,
} from '@app-builder/schemas/settings';
import { createApiKey, listApiKeys } from '@app-builder/server/api-keys';
import { listAuditEvents } from '@app-builder/server/audit-events';
import { getDataModelTableExportedFields, updateDataModelTableExportedFields } from '@app-builder/server/data-model';
import { createInbox, deleteInbox, updateInbox, updateInboxUser } from '@app-builder/server/inboxes';
import {
  getCurrentOrganization,
  grantAccess,
  listTenantUsersWithoutAccess,
  listUsers,
  revokeAccess,
  updateOrganization,
} from '@app-builder/server/organization';
import { useAuthSession } from '@app-builder/services/auth/auth-session.server';
import {
  createTenantOidcDomain,
  getTenantOidcConfiguration,
  listTenantOidcDomains,
  putTenantOidcConfiguration,
} from '@app-builder/server/tenant-oidc';
import { ssoCallbackUrl } from '@app-builder/services/auth/sso-test.server';
import { getFixedT } from '@app-builder/services/i18n/i18next.server';
import {
  canConfigureSso,
  canCreateApiKey,
  canReadApiKey,
  canReadAuditLogs,
  canReadUser,
} from '@app-builder/services/permissions';

import { FORBIDDEN, UNPROCESSABLE_ENTITY } from '@app-builder/utils/http/http-status-codes';
import * as Sentry from '@sentry/tanstackstart-react';
import { isRedirect, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';

import { type RoleBinding } from 'marble-api';
import { pick } from 'radash';
import * as R from 'remeda';
import { Temporal } from 'temporal-polyfill';
import { z } from 'zod/v4';

// ---- API Keys ----

export const createApiKeyFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(createApiKeyPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      const authSession = await useAuthSession();
      await authSession.update({ createdApiKey: await createApiKey(context.api, data) });
      throw redirect({ to: '/settings/api-keys' });
    } catch (error) {
      if (error instanceof Response || (error as { _isRedirect?: boolean })._isRedirect) throw error;
      throw new Error('Failed to create API key');
    }
  });

export const deleteApiKeyFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(deleteApiKeyPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      await context.api.deleteApiKey(data.apiKeyId);
      throw redirect({ to: '/settings/api-keys' });
    } catch (error) {
      if (error instanceof Response || (error as { _isRedirect?: boolean })._isRedirect) throw error;
      throw new Error('Failed to delete API key');
    }
  });

// ---- Audit Events ----

export const getAuditEventsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .validator(auditEventsFiltersSchema.and(auditEventsPaginationSchema))
  .handler(async ({ context, data }) => {
    const { user } = context;

    if (!canReadAuditLogs(user)) {
      throw redirect({ to: '/app-router' });
    }

    let from: string | undefined;
    let to: string | undefined;

    if (data.dateRange) {
      if (data.dateRange.type === 'dynamic') {
        const now = Temporal.Now.zonedDateTimeISO();
        from = now.add(data.dateRange.fromNow).toInstant().toString();
        to = now.toInstant().toString();
      } else {
        from = data.dateRange.startDate;
        to = data.dateRange.endDate;
      }
    }

    return listAuditEvents(context.api, {
      from,
      to,
      userId: data.userId,
      apiKeyId: data.apiKeyId,
      table: data.table,
      entityId: data.entityId,
      limit: data.limit,
      after: data.after,
    });
  });

// ---- Users ----

// Fetches org users enriched with their MFA/TFA status. Kept separate from the layout
// loader because the backend scans all identity-provider users, which is expensive.
export const getOrganizationUsersWithTfaFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { user } = context;

    if (!canReadUser(user)) {
      throw redirect({ to: '/app-router' });
    }

    const users = await listUsers(context.api, user.organizationId, { withTfa: true });
    return { users };
  });

// ---- Exported Fields (Data Model) ----

export const deleteExportedFieldFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(exportedFieldSchema.and(z.object({ tableId: z.string() })))
  .handler(async ({ context, data }): Promise<ExportedFields> => {
    try {
      const { tableId, ...field } = data;
      const current = await getDataModelTableExportedFields(context.api, tableId);

      if ('triggerObjectField' in field) {
        if (!current.triggerObjectFields.includes(field.triggerObjectField)) {
          throw new Error('Field not exported');
        }
        return updateDataModelTableExportedFields(context.api, tableId, {
          triggerObjectFields: current.triggerObjectFields.filter((f) => f !== field.triggerObjectField),
          ingestedDataFields: current.ingestedDataFields,
        });
      }

      if ('ingestedDataField' in field) {
        if (!current.ingestedDataFields.some((f) => R.isDeepEqual(f, field.ingestedDataField))) {
          throw new Error('Field not exported');
        }
        return updateDataModelTableExportedFields(context.api, tableId, {
          triggerObjectFields: current.triggerObjectFields,
          ingestedDataFields: current.ingestedDataFields.filter((f) => !R.isDeepEqual(f, field.ingestedDataField)),
        });
      }

      throw new Error('Invalid payload');
    } catch {
      throw new Error('Failed to delete exported field');
    }
  });

export const updateExportedFieldFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(exportedFieldSchema.and(z.object({ tableId: z.string() })))
  .handler(async ({ context, data }): Promise<ExportedFields> => {
    try {
      const { tableId, ...field } = data;
      const current = await getDataModelTableExportedFields(context.api, tableId);

      if ('triggerObjectField' in field) {
        if (current.triggerObjectFields.includes(field.triggerObjectField)) {
          throw new Error('Field already exported');
        }
        return updateDataModelTableExportedFields(context.api, tableId, {
          triggerObjectFields: [...current.triggerObjectFields, field.triggerObjectField],
          ingestedDataFields: current.ingestedDataFields,
        });
      }

      if ('ingestedDataField' in field) {
        const exists = (current.ingestedDataFields ?? []).some(
          (f) =>
            f.name === field.ingestedDataField.name &&
            (f.path ?? []).join('.') === field.ingestedDataField.path.join('.'),
        );
        if (exists) {
          throw new Error('Field already exported');
        }
        return updateDataModelTableExportedFields(context.api, tableId, {
          triggerObjectFields: current.triggerObjectFields,
          ingestedDataFields: [...(current.ingestedDataFields ?? []), field.ingestedDataField],
        });
      }

      throw new Error('Invalid payload');
    } catch {
      throw new Error('Failed to update exported field');
    }
  });

// ---- Inboxes ----

export const createInboxFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(createInboxPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      const createdInbox = await createInbox(context.api, { name: data.name });

      if (data.escalationInboxId || data.autoAssignEnabled) {
        try {
          await updateInbox(
            context.api,
            createdInbox.id,
            pick(data, ['name', 'escalationInboxId', 'autoAssignEnabled']),
          );
        } catch (error) {
          await deleteInbox(context.api, createdInbox.id).catch(() => undefined);
          throw error;
        }
      }

      return { inboxId: createdInbox.id };
    } catch {
      throw new Error('Failed to create inbox');
    }
  });

export const deleteInboxFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(deleteInboxPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      await deleteInbox(context.api, data.inboxId);
    } catch {
      throw new Error('Failed to delete inbox');
    }
  });

export const updateInboxFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(updateInboxPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      const updatedInbox = await updateInbox(
        context.api,
        data.id,
        pick(data, ['name', 'escalationInboxId', 'autoAssignEnabled']),
      );
      return { inboxId: updatedInbox.id };
    } catch {
      throw new Error('Failed to update inbox');
    }
  });

export const createInboxUserFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(createInboxUserPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      await context.api.addInboxUser(data.inboxId, adaptInboxUserCreateBody(R.omit(data, ['inboxId'])));
    } catch {
      throw new Error('Failed to create inbox user');
    }
  });

export const deleteInboxUserFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(deleteInboxUserPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      await context.api.deleteInboxUser(data.inboxUserId);
    } catch {
      throw new Error('Failed to delete inbox user');
    }
  });

export const editInboxUserAutoAssignFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(editInboxUserAutoAssignPayloadSchema)
  .handler(async ({ context, data }) => {
    await updateInboxUser(context.api, data.id, { autoAssignable: data.autoAssignable });
  });

export const updateInboxUserFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(updateInboxUserPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      await updateInboxUser(context.api, data.id, pick(data, ['role', 'autoAssignable']));
    } catch {
      throw new Error('Failed to update inbox user');
    }
  });

// ---- Organization ----

export const updateAllowedNetworksFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(updateAllowedNetworksPayloadSchema.and(z.object({ organizationId: z.string() })))
  .handler(async ({ context, data }) => {
    try {
      const subnets = await context.api.updateOrganizationSubnets(data.organizationId, {
        subnets: data.allowedNetworks,
      });
      return { subnets };
    } catch (error) {
      if (isHttpError(error) && error.status === UNPROCESSABLE_ENTITY) {
        return { error: 'ip_not_in_range' as const };
      }
      throw new Error('Failed to update allowed networks');
    }
  });

export const updateOrganizationFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(updateOrganizationPayloadSchema)
  .handler(async ({ context, data }) => {
    await updateOrganization(context.api, context.user.organizationId, {
      autoAssignQueueLimit: data.autoAssignQueueLimit,
    });
  });

export const updateOrganizationScenariosFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(updateOrganizationScenariosPayloadSchema)
  .handler(async ({ context, data }) => {
    await updateOrganization(context.api, context.user.organizationId, {
      defaultScenarioTimezone: data.defaultScenarioTimezone,
      sanctionThreshold: data.sanctionThreshold,
      sanctionLimit: data.sanctionLimit,
    });
  });

export const updateOrganizationSessionsFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(updateOrganizationSessionsPayloadSchema)
  .handler(async ({ context, data }) => {
    await updateOrganization(context.api, context.user.organizationId, data);
  });

export const updateScreeningProvidersFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(updateScreeningProvidersPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      await updateOrganization(context.api, context.user.organizationId, {
        screeningProviders: {
          manualSearch: data.manualSearch,
          transactionMonitoring: data.transactionMonitoring,
          continuousMonitoring: data.continuousMonitoring,
        },
      });
    } catch (error) {
      if (isHttpError(error) && (error.status === FORBIDDEN || error.status === UNPROCESSABLE_ENTITY)) {
        return { error: getHttpErrorMessage(error) ?? 'Failed to update screening providers' };
      }

      throw new Error('Failed to update screening providers');
    }
  });

function getHttpErrorMessage(error: Parameters<typeof isMarbleError>[0]) {
  if (isMarbleError(error)) return error.data.message;
  if (typeof error.data === 'string') return error.data;
  if (
    error.data &&
    typeof error.data === 'object' &&
    'message' in error.data &&
    typeof error.data.message === 'string'
  ) {
    return error.data.message;
  }
}

// ---- SSO ----

export const getSsoSettingsFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware, appConfigMiddleware])
  .handler(async ({ context }) => {
    const { user, api, appConfig } = context;

    if (!canConfigureSso(user, appConfig)) {
      throw redirect({ to: '/' });
    }

    // The key list is secondary: the page must still load to fix or turn off SSO.
    const apiKeysPromise = canReadApiKey(user)
      ? listApiKeys(api).catch((error) => {
          Sentry.captureException(error);
          return null;
        })
      : null;
    const { tenantId } = await getCurrentOrganization(api, user.organizationId);
    const [configuration, domains, apiKeys] = await Promise.all([
      getTenantOidcConfiguration(api, tenantId),
      listTenantOidcDomains(api, tenantId),
      apiKeysPromise,
    ]);

    return {
      configuration,
      domains,
      /** `null` when the list could not be read: nothing may assume there is no recovery key. */
      recoveryKeys:
        apiKeys
          ?.filter((key) => key.roles.some((binding) => binding.role === 'OIDC_CONFIG_EDITOR'))
          .map(({ id, description, prefix, createdAt }) => ({ id, description, prefix, createdAt })) ?? null,
      tenantId,
      callbackUrl: ssoCallbackUrl(appConfig),
      apiUrl: appConfig.urls.api,
      ssoLicensed: appConfig.features.sso,
      canCreateRecoveryKey: canCreateApiKey(user),
    };
  });

export const saveSsoConfigurationFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware, appConfigMiddleware])
  .validator(saveSsoConfigurationPayloadSchema)
  .handler(async ({ context, data }) => {
    const { user, api, appConfig } = context;

    if (!canConfigureSso(user, appConfig)) {
      return { success: false as const, error: 'forbidden' as const };
    }

    try {
      const { tenantId } = await getCurrentOrganization(api, user.organizationId);
      await putTenantOidcConfiguration(api, tenantId, {
        ...data,
        // The backend rejects a blank secret; leaving it out keeps the stored one.
        clientSecret: data.clientSecret.trim() ? data.clientSecret : undefined,
      });
      return { success: true as const };
    } catch (error) {
      if (isRedirect(error)) throw error;
      if (isStatusBadRequestHttpError(error)) {
        return {
          success: false as const,
          error: 'invalid' as const,
          message: marbleApiErrorMessage(error) ?? undefined,
        };
      }
      if (isForbiddenHttpError(error)) {
        // Saving needs the SSO licence, unlike reading the configuration.
        return {
          success: false as const,
          error: appConfig.features.sso ? ('forbidden' as const) : ('license' as const),
        };
      }
      Sentry.captureException(error);
      return { success: false as const, error: 'unknown' as const };
    }
  });

export const addSsoDomainFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware, appConfigMiddleware])
  .validator(addSsoDomainPayloadSchema)
  .handler(async ({ context, data }) => {
    const { user, api, appConfig } = context;

    if (!canConfigureSso(user, appConfig)) {
      return { success: false as const, error: 'forbidden' as const };
    }

    try {
      const { tenantId } = await getCurrentOrganization(api, user.organizationId);
      await createTenantOidcDomain(api, tenantId, data.domain);
      return { success: true as const };
    } catch (error) {
      if (isRedirect(error)) throw error;
      if (isStatusBadRequestHttpError(error)) return { success: false as const, error: 'invalid' as const };
      if (isStatusConflictHttpError(error)) return { success: false as const, error: 'duplicate' as const };
      if (isForbiddenHttpError(error)) return { success: false as const, error: 'forbidden' as const };
      Sentry.captureException(error);
      return { success: false as const, error: 'unknown' as const };
    }
  });

// The recovery key can only read and change the tenant OIDC configuration, so it can turn SSO off
// through the public API when a configuration change locks everyone out.
export const createSsoRecoveryKeyFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware, appConfigMiddleware])
  .validator(createSsoRecoveryKeyPayloadSchema)
  .handler(async ({ context, data }) => {
    const { user, api, appConfig } = context;

    if (!canConfigureSso(user, appConfig) || !canCreateApiKey(user)) {
      return { success: false as const, error: 'forbidden' as const };
    }

    try {
      const { key } = await createApiKey(api, { description: data.description, role: 'OIDC_CONFIG_EDITOR' });
      return { success: true as const, key };
    } catch (error) {
      if (isRedirect(error)) throw error;
      if (isForbiddenHttpError(error)) {
        return { success: false as const, error: 'forbidden' as const };
      }
      Sentry.captureException(error);
      return { success: false as const, error: 'unknown' as const };
    }
  });

// ---- Personal Settings ----

export const getUnavailabilityFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<PersonalSettings> => {
    try {
      return adaptUnavailability(await context.api.getUnavailability());
    } catch (error) {
      if (isNotFoundHttpError(error)) {
        return { until: null };
      }
      throw new Error('Failed to fetch unavailability');
    }
  });

export const setUnavailabilityFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(z.object({ until: z.string().nullable() }))
  .handler(async ({ context, data }) => {
    try {
      await context.api.setUnavailability(
        transformUnavailability({
          until: data.until ? new Date(data.until) : null,
        }),
      );
    } catch (error) {
      if (isMarbleError(error as Parameters<typeof isMarbleError>[0])) {
        throw new Error((error as { data?: { message?: string } }).data?.message ?? 'Failed to set unavailability');
      }
      throw new Error('Failed to set unavailability');
    }
  });

export const cancelUnavailabilityFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    try {
      await context.api.cancelUnavailability();
    } catch (error) {
      if (isMarbleError(error as Parameters<typeof isMarbleError>[0])) {
        throw new Error((error as { data?: { message?: string } }).data?.message ?? 'Failed to cancel unavailability');
      }
      throw new Error('Failed to cancel unavailability');
    }
  });

// ---- Tags ----

export const createTagFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(createTagPayloadSchema)
  .handler(async ({ context, data }) => {
    await context.api.createTag(data);
  });

export const deleteTagFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(deleteTagPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      await context.api.deleteTag(data.tagId);
    } catch {
      throw new Error('Failed to delete tag');
    }
  });

export const updateTagFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(updateTagPayloadSchema)
  .handler(async ({ context, data }) => {
    await context.api.updateTag(data.id, data);
  });

// ---- Users ----

export const createUserFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(createUserPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      await context.api.createUser({
        first_name: data.firstName,
        last_name: data.lastName,
        email: data.email,
        roles: data.roles,
        organization_id: data.organizationId,
      });
    } catch (error) {
      if (isStatusConflictHttpError(error)) {
        return { error: 'duplicate_email' as const };
      }
      throw new Error('Failed to create user');
    }
  });

// Admins cannot change or revoke their own access, which could leave the organization without an admin.
function assertNotOwnAccess(user: CurrentUser, userId: string) {
  if (user.actorIdentity.userId?.toLowerCase() === userId.toLowerCase()) {
    throw new Error('Cannot change your own access');
  }
}

// Users of the organization's tenant who have no access to the organization yet.
export const getTenantUsersWithoutAccessFn = createServerFn({ method: 'GET' })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { user } = context;

    if (!canReadUser(user)) {
      throw redirect({ to: '/app-router' });
    }

    const users = await listTenantUsersWithoutAccess(context.api, user.organizationId);
    return { users };
  });

// Grants the user a role on the current organization, or replaces the role they hold on it.
export const grantOrganizationAccessFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(grantOrganizationAccessPayloadSchema)
  .handler(async ({ context, data }) => {
    const { api, user } = context;
    assertNotOwnAccess(user, data.userId);
    const { tenantId } = await getCurrentOrganization(api, user.organizationId);

    await grantAccess(api, user.organizationId, { tenantId, userId: data.userId, roles: data.roles });
  });

// Updates the user's name and the role they hold on the current organization.
// The backend only lets the user's home organization change their name.
export const updateOrganizationUserFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(updateOrganizationUserPayloadSchema)
  .handler(async ({ context, data }) => {
    const { api, user } = context;
    if (data.roles) {
      assertNotOwnAccess(user, data.userId);
      const [users, customRoles] = await Promise.all([
        listUsers(api, user.organizationId),
        // The custom roles API answers 404 when the CUSTOM_ROLES feature flag is off: no custom role is grantable.
        context.api.listCustomRoles().catch((error: unknown) => {
          if (isNotFoundHttpError(error)) return [];
          throw error;
        }),
      ]);
      const target = users.find((candidate) => candidate.userId.toLowerCase() === data.userId.toLowerCase());
      if (!target || target.roles.length === 0) {
        throw new Error('Cannot replace missing role bindings');
      }
      // Bindings on a role the organization cannot grant (e.g. TENANT_ADMIN, a deleted custom role)
      // must come back exactly as they are: they can be neither changed, removed nor added.
      const grantable = new Set<string>([
        ...organizationGrantRoleSchema.options,
        ...customRoles.map(({ slug }) => slug),
      ]);
      const protectedBindings = (roles: RoleBinding[]) =>
        normalizeRoleBindings(roles).filter(({ role }) => !grantable.has(role));
      if (!R.isDeepEqual(protectedBindings(target.roles), protectedBindings(data.roles))) {
        throw new Error('Cannot change role bindings the organization cannot grant');
      }
    }

    if (data.firstName !== undefined || data.lastName !== undefined) {
      try {
        await api.updateUser(data.userId, { first_name: data.firstName, last_name: data.lastName });
      } catch (error) {
        if (isForbiddenHttpError(error)) return { error: 'name_forbidden' as const };
        throw error;
      }
    }

    if (data.roles) {
      const { tenantId } = await getCurrentOrganization(api, user.organizationId);
      await grantAccess(api, user.organizationId, { tenantId, userId: data.userId, roles: data.roles });
    }
  });

// Revokes the user's access to the current organization. The user account itself is kept.
export const revokeOrganizationAccessFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(revokeOrganizationAccessPayloadSchema)
  .handler(async ({ context, data }) => {
    const { api, user } = context;
    assertNotOwnAccess(user, data.userId);
    const { tenantId } = await getCurrentOrganization(api, user.organizationId);

    await revokeAccess(api, user.organizationId, { tenantId, userId: data.userId });
  });

// ---- Webhooks ----

export const createWebhookFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(createWebhookPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      const { webhook: webhookDto } = await context.api.createWebhook(adaptWebhookRegisterBodyDto(data));
      const webhook = adaptWebhookWithSecret(webhookDto);
      throw redirect({ to: '/settings/webhooks/$webhookId', params: { webhookId: webhook.id } });
    } catch (error) {
      if (error instanceof Response || (error as { _isRedirect?: boolean })._isRedirect) throw error;
      throw new Error(await webhookErrorMessage(error));
    }
  });

export const createWebhookSecretFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(createWebhookSecretPayloadSchema)
  .handler(async ({ context, data }) => {
    await context.api.createWebhookSecret(data.webhookId, {
      expire_existing_in_days: data.expireExistingInDays,
    });
  });

export const deleteWebhookFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(deleteWebhookPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      await context.api.deleteWebhook(data.webhookId);
      throw redirect({ to: '/settings/webhooks' });
    } catch (error) {
      if (error instanceof Response || (error as { _isRedirect?: boolean })._isRedirect) throw error;
      throw new Error('Failed to delete webhook');
    }
  });

export const revokeWebhookSecretFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(revokeWebhookSecretPayloadSchema)
  .handler(async ({ context, data }) => {
    await context.api.revokeWebhookSecret(data.webhookId, data.secretId);
  });

export const updateWebhookFn = createServerFn({ method: 'POST' })
  .middleware([authMiddleware])
  .validator(updateWebhookPayloadSchema)
  .handler(async ({ context, data }) => {
    try {
      await context.api.updateWebhook(data.id, adaptWebhookUpdateBodyDto(data));
    } catch (error) {
      throw new Error(await webhookErrorMessage(error));
    }
  });

// The backend pings the URL before saving: 422 when nothing answers, 400 when the URL itself is refused.
async function webhookErrorMessage(error: unknown) {
  const t = await getFixedT(getRequest(), ['common', 'settings']);
  if (isUnprocessableEntityHttpError(error)) return t('settings:webhooks.errors.endpoint_unreachable');
  if (isStatusBadRequestHttpError(error)) return t('settings:webhooks.errors.invalid_url');
  return t('common:errors.unknown');
}
