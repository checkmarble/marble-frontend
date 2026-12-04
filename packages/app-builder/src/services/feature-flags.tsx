import { type FeatureFlag, type FeatureFlags } from '@app-builder/models/feature-flags';
import { createSimpleContext } from '@app-builder/utils/create-context';

const FeatureFlagsContext = createSimpleContext<FeatureFlags>('FeatureFlags');

export function FeatureFlagsContextProvider({ flags, children }: { flags: FeatureFlags; children: React.ReactNode }) {
  return <FeatureFlagsContext.Provider value={flags}>{children}</FeatureFlagsContext.Provider>;
}

export const useFeatureFlags = () => FeatureFlagsContext.useValue();

export const useFeatureFlag = (flag: FeatureFlag) => useFeatureFlags()[flag];
