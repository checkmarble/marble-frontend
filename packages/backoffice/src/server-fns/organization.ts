import { env } from '@bo/env';
import { needAuth } from '@bo/middlewares/auth';
import { OVERRIDABLE_FEATURES, patchOrganizationFeaturesPayloadSchema } from '@bo/schemas/features';
import { orgImportSpecSchema } from '@bo/schemas/org-import';
import {
  CLIENT_OBJECT_FETCH_ERROR,
  CLIENT_OBJECT_FORBIDDEN_ERROR,
  CLIENT_OBJECT_NOT_FOUND_ERROR,
  organizationClientObjectInputSchema,
  organizationDataModelInputSchema,
} from '@bo/schemas/screenings';
import { createUserPayloadSchema, DUPLICATE_EMAIL_ERROR } from '@bo/schemas/user';
import { completeOrganizationCreation } from '@bo/server-fns/complete-organization-creation';
import { isRedirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { backofficeApi, marblecoreApi } from 'marble-api';
import * as R from 'remeda';
import { z } from 'zod/v4';

export const getOrganizationsFn = createServerFn({ method: 'GET' })
  .middleware([needAuth])
  .handler(async ({ context }) => {
    const { organizations } = await marblecoreApi.listOrganizations({
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    return organizations;
  });

export const getOrganizationFn = createServerFn({ method: 'GET' })
  .middleware([needAuth])
  .validator(
    z.object({
      orgId: z.uuid(),
    }),
  )
  .handler(async ({ context, data }) => {
    const { organization } = await marblecoreApi.getOrganization(data.orgId, {
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    return organization;
  });

export const getOrganizationUsersFn = createServerFn({ method: 'GET' })
  .middleware([needAuth])
  .validator(
    z.object({
      orgId: z.uuid(),
    }),
  )
  .handler(async ({ context, data }) => {
    const { users } = await marblecoreApi.listOrganizationUsers(
      data.orgId,
      { withTfa: false },
      {
        baseUrl: env.API_BASE_URL,
        fetch: context.authFetch,
      },
    );

    return users;
  });

export const getOrganizationFeaturesFn = createServerFn({ method: 'GET' })
  .middleware([needAuth])
  .validator(
    z.object({
      orgId: z.uuid(),
    }),
  )
  .handler(async ({ context, data }) => {
    const { feature_access } = await backofficeApi.getOrganizationFeatures(data.orgId, {
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    return feature_access;
  });

export const getOrganizationIndexesFn = createServerFn({ method: 'GET' })
  .middleware([needAuth])
  .validator(
    z.object({
      orgId: z.uuid(),
    }),
  )
  .handler(async ({ context, data }) => {
    const { indexes } = await backofficeApi.listOrganizationIndexes(data.orgId, {
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    return indexes;
  });

export const getOrganizationDataModelFn = createServerFn({ method: 'GET' })
  .middleware([needAuth])
  .validator(organizationDataModelInputSchema)
  .handler(async ({ context, data }) => {
    const { data_model } = await backofficeApi.getOrganizationDataModel(data.orgId, {
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    return data_model;
  });

export const getOrganizationClientObjectFn = createServerFn({ method: 'GET' })
  .middleware([needAuth])
  .validator(organizationClientObjectInputSchema)
  .handler(async ({ context, data }) => {
    try {
      return await backofficeApi.getOrganizationClientObject(data.orgId, data.tableName, data.objectId, {
        baseUrl: env.API_BASE_URL,
        fetch: context.authFetch,
      });
    } catch (error) {
      if (isRedirect(error)) throw error;

      const status = error instanceof Error ? (error as Error & { status?: number }).status : undefined;
      if (status === 404) throw new Error(CLIENT_OBJECT_NOT_FOUND_ERROR);
      if (status === 403) throw new Error(CLIENT_OBJECT_FORBIDDEN_ERROR);
      throw new Error(CLIENT_OBJECT_FETCH_ERROR);
    }
  });

export const listOrganizationArchetypesFn = createServerFn({ method: 'GET' })
  .middleware([needAuth])
  .handler(async ({ context }) => {
    const { archetypes } = await marblecoreApi.listArchetypes({
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    return archetypes;
  });

const patchOrganizationFeaturesFnInputSchema = z.object({
  orgId: z.uuid(),
  features: patchOrganizationFeaturesPayloadSchema,
});

export const patchOrganizationFeaturesFn = createServerFn({ method: 'POST' })
  .middleware([needAuth])
  .validator(patchOrganizationFeaturesFnInputSchema)
  .handler(async ({ context, data }) => {
    await backofficeApi.patchOrganizationFeatures(data.orgId, data.features, {
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });
  });

const createOrganizationUserFnInputSchema = z.object({
  orgId: z.uuid(),
  userPayload: createUserPayloadSchema,
});

const CONFLICT_STATUS = 409;

const isConflictError = (error: unknown) =>
  error instanceof Error && (error as { status?: number }).status === CONFLICT_STATUS;

export const createOrganizationUserFn = createServerFn({ method: 'POST' })
  .middleware([needAuth])
  .validator(createOrganizationUserFnInputSchema)
  .handler(async ({ context, data }) => {
    const { role, ...details } = data.userPayload;
    const payload = { ...details, roles: [{ role }], organization_id: data.orgId };

    try {
      const { user } = await marblecoreApi.createUser(payload, {
        baseUrl: env.API_BASE_URL,
        fetch: context.authFetch,
      });

      return user;
    } catch (error) {
      // `authFetch` throws a router redirect on 401, from inside this try — never swallow it.
      if (isRedirect(error)) throw error;
      if (isConflictError(error)) throw new Error(DUPLICATE_EMAIL_ERROR);
      throw new Error('Failed to create user');
    }
  });

export const organizationEnvironmentSchema = z.enum(['production', 'staging']);

// Organizations are created in production or staging, but an existing one can also be moved to demo.
const editableOrganizationEnvironmentSchema = z.enum(['production', 'staging', 'demo']);

const updateOrganizationEnvironment = (
  orgId: string,
  environment: z.infer<typeof editableOrganizationEnvironmentSchema>,
  authFetch: typeof fetch,
) =>
  marblecoreApi.updateOrganization(
    orgId,
    { environment },
    {
      baseUrl: env.API_BASE_URL,
      fetch: authFetch,
    },
  );

const updateOrganizationEnvironmentFnInputSchema = z.object({
  orgId: z.uuid(),
  environment: editableOrganizationEnvironmentSchema,
});

export const updateOrganizationEnvironmentFn = createServerFn({ method: 'POST' })
  .middleware([needAuth])
  .validator(updateOrganizationEnvironmentFnInputSchema)
  .handler(async ({ context, data }) => {
    await updateOrganizationEnvironment(data.orgId, data.environment, context.authFetch);
  });

export const createEmptyOrganizationFnInputSchema = z.object({
  name: z.string().min(1),
  environment: organizationEnvironmentSchema,
});

export const createEmptyOrganizationFn = createServerFn({ method: 'POST' })
  .middleware([needAuth])
  .validator(createEmptyOrganizationFnInputSchema)
  .handler(async ({ context, data }) => {
    const { organization } = await marblecoreApi.createOrganization(data, {
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    const allRestrictedFeatures = R.fromEntries(
      OVERRIDABLE_FEATURES.map((feature) => [feature, 'restricted'] as const),
    );
    await backofficeApi.patchOrganizationFeatures(organization.id, allRestrictedFeatures, {
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    return organization;
  });

export const importOrganizationFn = createServerFn({ method: 'POST' })
  .middleware([needAuth])
  .validator(orgImportSpecSchema)
  .handler(async ({ context, data }) => {
    const { org_id } = await marblecoreApi.importOrganization(data, {
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    return completeOrganizationCreation({
      orgId: org_id,
      environment: data.org.environment,
      updateEnvironment: (orgId, environment) => updateOrganizationEnvironment(orgId, environment, context.authFetch),
    });
  });

const archetypeAdminSchema = z.object({
  email: z.email(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
});

const applyOrganizationArchetypeFnInputSchema = z.object({
  name: z.string().min(1),
  org_name: z.string().min(1),
  admins: z.array(archetypeAdminSchema).min(1),
  environment: organizationEnvironmentSchema,
});

export const applyOrganizationArchetypeFn = createServerFn({ method: 'POST' })
  .middleware([needAuth])
  .validator(applyOrganizationArchetypeFnInputSchema)
  .handler(async ({ context, data }) => {
    const { org_id } = await marblecoreApi.applyArchetype(
      {
        name: data.name,
        org_name: data.org_name,
        admins: data.admins.map((admin) => ({
          email: admin.email,
          first_name: admin.first_name || undefined,
          last_name: admin.last_name || undefined,
        })),
      },
      {},
      {
        baseUrl: env.API_BASE_URL,
        fetch: context.authFetch,
      },
    );

    return completeOrganizationCreation({
      orgId: org_id,
      environment: data.environment,
      updateEnvironment: (orgId, environment) => updateOrganizationEnvironment(orgId, environment, context.authFetch),
      restrictFeatures: async (orgId) => {
        const allRestrictedFeatures = R.fromEntries(
          OVERRIDABLE_FEATURES.map((feature) => [feature, 'restricted'] as const),
        );
        await backofficeApi.patchOrganizationFeatures(orgId, allRestrictedFeatures, {
          baseUrl: env.API_BASE_URL,
          fetch: context.authFetch,
        });
      },
    });
  });
