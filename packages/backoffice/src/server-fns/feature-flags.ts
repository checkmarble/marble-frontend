import { env } from '@bo/env';
import { needAuth } from '@bo/middlewares/auth';
import { createServerFn } from '@tanstack/react-start';
import { backofficeApi } from 'marble-api';
import { z } from 'zod/v4';

export const getFeatureFlagsFn = createServerFn({ method: 'GET' })
  .middleware([needAuth])
  .handler(async ({ context }) => {
    const { flags } = await backofficeApi.getFeatureFlags({
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    return flags;
  });

const replaceFeatureFlagsInputSchema = z.object({
  flags: z.record(z.string(), z.string()),
});

export type ReplaceFeatureFlagsInput = z.infer<typeof replaceFeatureFlagsInputSchema>;

export const replaceFeatureFlagsFn = createServerFn({ method: 'POST' })
  .middleware([needAuth])
  .validator(replaceFeatureFlagsInputSchema)
  .handler(async ({ context, data }) => {
    const { flags } = await backofficeApi.replaceFeatureFlags(data, {
      baseUrl: env.API_BASE_URL,
      fetch: context.authFetch,
    });

    return flags;
  });
