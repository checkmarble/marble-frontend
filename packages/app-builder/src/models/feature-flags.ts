import { type OrganizationFeatureFlagsDto } from 'marble-api';

const featureFlagNames = ['CUSTOM_ROLES', 'ROLE_BINDING_CAVEATS', 'SAR_GENERATION'] as const;
export type FeatureFlag = (typeof featureFlagNames)[number];
export type FeatureFlags = Record<FeatureFlag, boolean>;

export const noFeatureFlags: FeatureFlags = {
  CUSTOM_ROLES: false,
  ROLE_BINDING_CAVEATS: false,
  SAR_GENERATION: false,
};

export function adaptFeatureFlags({ flags }: OrganizationFeatureFlagsDto): FeatureFlags {
  return {
    CUSTOM_ROLES: flags['CUSTOM_ROLES'] === true,
    ROLE_BINDING_CAVEATS: flags['ROLE_BINDING_CAVEATS'] === true,
    SAR_GENERATION: flags['SAR_GENERATION'] === true,
  };
}
