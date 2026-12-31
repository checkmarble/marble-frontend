import { env } from '@bo/env';
import { needAuth } from '@bo/middlewares/auth';
import { isRedirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { backofficeApi } from 'marble-api';
import { z } from 'zod/v4';

export const getLicensesFn = createServerFn({ method: 'GET' })
  .middleware([needAuth])
  .handler(async ({ context }) => {
    const { licenses } = await backofficeApi.getLicenses({
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    return licenses;
  });

const licenseEntitlementsSchema = z.object({
  sso: z.boolean(),
  workflows: z.boolean(),
  analytics: z.boolean(),
  data_enrichment: z.boolean(),
  user_roles: z.boolean(),
  webhooks: z.boolean(),
  rule_snoozes: z.boolean(),
  test_run: z.boolean(),
  sanctions: z.boolean(),
  auto_assignment: z.boolean(),
  case_ai_assist: z.boolean(),
  continuous_screening: z.boolean(),
  user_scoring: z.boolean(),
  lexisnexis: z.boolean(),
  graph_exploration: z.boolean(),
});

export const licensePayloadSchema = z.object({
  expiration_date: z.string(),
  organization_name: z.string().min(1),
  description: z.string(),
  license_entitlements: licenseEntitlementsSchema,
});

export type LicensePayload = z.infer<typeof licensePayloadSchema>;

export const createLicenseFn = createServerFn({ method: 'POST' })
  .middleware([needAuth])
  .validator(licensePayloadSchema)
  .handler(async ({ context, data }) => {
    const { license } = await backofficeApi.createLicense(data, {
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    return license;
  });

const updateLicenseFnInputSchema = z.object({
  licenseId: z.uuid(),
  payload: licensePayloadSchema.extend({
    suspend: z.boolean().optional(),
  }),
});

export type UpdateLicenseInput = z.infer<typeof updateLicenseFnInputSchema>;

export const updateLicenseFn = createServerFn({ method: 'POST' })
  .middleware([needAuth])
  .validator(updateLicenseFnInputSchema)
  .handler(async ({ context, data }) => {
    const { license } = await backofficeApi.updateLicense(data.licenseId, data.payload, {
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    return license;
  });

export const listOfflineLicensesFn = createServerFn({ method: 'GET' })
  .middleware([needAuth])
  .validator(z.object({ licenseId: z.uuid() }))
  .handler(async ({ context, data }) => {
    return backofficeApi.listOfflineLicenses(data.licenseId, {
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });
  });

const createOfflineLicenseFnInputSchema = z.object({
  licenseId: z.uuid(),
  expiration_date: z.iso.datetime(),
  entitlements: licenseEntitlementsSchema,
});

export type CreateOfflineLicenseInput = z.infer<typeof createOfflineLicenseFnInputSchema>;

const BAD_REQUEST_STATUS = 400;
const NOT_IMPLEMENTED_STATUS = 501;

const errorStatus = (error: unknown) => (error instanceof Error && 'status' in error ? error.status : undefined);

// The backend explains why it refuses to sign (suspended parent, out-of-range expiry) in `{ message }`.
const badRequestBodySchema = z.object({ message: z.string().min(1) });

const badRequestMessage = (error: unknown) =>
  error instanceof Error && 'data' in error ? badRequestBodySchema.safeParse(error.data).data?.message : undefined;

export const createOfflineLicenseFn = createServerFn({ method: 'POST' })
  .middleware([needAuth])
  .validator(createOfflineLicenseFnInputSchema)
  .handler(async ({ context, data: { licenseId, ...payload } }) => {
    try {
      return await backofficeApi.createOfflineLicense(licenseId, payload, {
        baseUrl: env.API_BASE_URL,
        fetch: context.authFetch,
      });
    } catch (error) {
      if (isRedirect(error)) throw error;

      switch (errorStatus(error)) {
        case BAD_REQUEST_STATUS:
          throw new Error(badRequestMessage(error) ?? 'The offline licence request was rejected.');
        case NOT_IMPLEMENTED_STATUS:
          throw new Error('Offline licence signing is not configured on this server.');
        default:
          throw new Error('Could not sign the offline licence.');
      }
    }
  });
