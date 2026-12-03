import { type MarbleCoreApi } from '@app-builder/infra/marblecore-api';
import { adaptFeatureFlags, type FeatureFlags, noFeatureFlags } from '@app-builder/models/feature-flags';

export async function getOrganizationFeatureFlags(api: MarbleCoreApi): Promise<FeatureFlags> {
  try {
    return adaptFeatureFlags(await api.getOrganizationFeatureFlags());
  } catch (error) {
    // Flags only gate optional features: an unavailable endpoint turns them off instead of breaking the page.
    console.warn('Failed to load organization feature flags', error);
    return noFeatureFlags;
  }
}
