import { type OrganizationFeatureFlagsDto } from 'marble-api';

export const featureFlagNames = ['CUSTOM_ROLES', 'ROLE_BINDING_CAVEATS'] as const;
export type FeatureFlag = (typeof featureFlagNames)[number];
export type FeatureFlags = Record<FeatureFlag, boolean>;

export const noFeatureFlags: FeatureFlags = { CUSTOM_ROLES: false, ROLE_BINDING_CAVEATS: false };

export function adaptFeatureFlags({ flags }: OrganizationFeatureFlagsDto): FeatureFlags {
  return { CUSTOM_ROLES: flags['CUSTOM_ROLES'] === true, ROLE_BINDING_CAVEATS: flags['ROLE_BINDING_CAVEATS'] === true };
}
