import { getFeatureFlagsFn, type ReplaceFeatureFlagsInput, replaceFeatureFlagsFn } from '@bo/server-fns/feature-flags';
import { mutationOptions, queryOptions } from '@tanstack/react-query';

export const listFeatureFlagsQueryOptions = () =>
  queryOptions({
    queryKey: ['feature-flags'],
    queryFn: getFeatureFlagsFn,
  });

export const replaceFeatureFlags = () =>
  mutationOptions({
    mutationKey: ['feature-flags', 'replace'],
    mutationFn: (payload: ReplaceFeatureFlagsInput) => replaceFeatureFlagsFn({ data: payload }),
    meta: {
      invalidates: () => [['feature-flags']],
    },
  });
