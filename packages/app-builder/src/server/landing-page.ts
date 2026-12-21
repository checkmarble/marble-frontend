import { type MarbleCoreApi } from '@app-builder/infra/marblecore-api';
import { type FeatureAccesses } from '@app-builder/models/feature-access';
import { type CurrentUser } from '@app-builder/models/user';
import { getNavigationAccess } from '@app-builder/services/navigation-access';
import { getDataModel } from './data-model';

// The first section the user can open, or null when none is open to them (they belong on /lost).
export async function getLandingPage(api: MarbleCoreApi, user: CurrentUser, entitlements: FeatureAccesses) {
  const navigation = getNavigationAccess(user, entitlements);

  if (navigation.data && (await getDataModel(api)).length === 0) return '/data/list' as const;
  if (navigation.detection && navigation.firstDetectionPage) return navigation.firstDetectionPage;
  if (navigation.cases) return '/cases' as const;
  if (navigation.data) return '/data' as const;
  if (navigation.clientDetail) return '/client-detail' as const;
  return null;
}
