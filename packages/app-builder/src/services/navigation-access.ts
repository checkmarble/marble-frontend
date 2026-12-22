import { type FeatureAccesses } from '@app-builder/models/feature-access';
import { type FeatureFlags } from '@app-builder/models/feature-flags';
import { type CurrentUser } from '@app-builder/models/user';
import {
  hasAnalyticsEntitlement,
  hasContinuousScreeningEntitlement,
  hasScreeningSearchEntitlement,
} from '@app-builder/services/entitlements';
import {
  canFreeformScreeningSearch,
  canReadAnalytics,
  canReadCases,
  canReadContinuousScreeningConfig,
  canReadDataModel,
  canReadDecisions,
  canReadLists,
  canReadScenarios,
  canReviewContinuousScreeningHit,
  canUpdateOrganization,
} from '@app-builder/services/permissions';

// Pages gated by both a role permission and a licence: the navigation and the page's redirect share these.
export const canOpenAnalytics = (user: CurrentUser, entitlements: FeatureAccesses) =>
  canReadAnalytics(user) && hasAnalyticsEntitlement(entitlements);

export const canOpenScreeningReview = (user: CurrentUser, entitlements: FeatureAccesses) =>
  canReviewContinuousScreeningHit(user) && hasContinuousScreeningEntitlement(entitlements);

export const canOpenScreeningSearch = (user: CurrentUser, entitlements: FeatureAccesses) =>
  canFreeformScreeningSearch(user) && hasScreeningSearchEntitlement(entitlements);

export const canEditSarSettings = (user: CurrentUser, featureFlags: FeatureFlags) =>
  canUpdateOrganization(user) && featureFlags.SAR_GENERATION;

type DetectionPage = '/detection/scenarios' | '/detection/lists' | '/detection/analytics' | '/detection/decisions';

function getDetectionAccess(user: CurrentUser, entitlements: FeatureAccesses): Record<DetectionPage, boolean> {
  return {
    '/detection/scenarios': canReadScenarios(user) && canReadDataModel(user),
    '/detection/lists': canReadLists(user),
    // The Analytics layout redirects to /detection otherwise: selecting it then would loop
    '/detection/analytics': canReadScenarios(user) && canOpenAnalytics(user, entitlements),
    '/detection/decisions': canReadDecisions(user) && canReadScenarios(user) && canReadDataModel(user),
  };
}

export function getFirstDetectionPage(user: CurrentUser, entitlements: FeatureAccesses): DetectionPage | null {
  const access = getDetectionAccess(user, entitlements);
  return (Object.keys(access) as DetectionPage[]).find((page) => access[page]) ?? null;
}

// Sections only hide an area from the navigation: opening it depends on the reads its layout loader makes.
export function getNavigationAccess(user: CurrentUser, entitlements: FeatureAccesses) {
  const { sections } = user;
  const detectionAccess = getDetectionAccess(user, entitlements);
  const firstDetectionPage = getFirstDetectionPage(user, entitlements);

  return {
    detectionAccess,
    firstDetectionPage,
    detection: sections.scenarios && firstDetectionPage !== null,
    userScoring: sections.customer_scoring,
    continuousScreening: sections.continuous_monitoring && canReadContinuousScreeningConfig(user),
    cases: sections.case_manager && canReadCases(user) && canReadDataModel(user),
    screeningSearch: sections.manual_screening && canOpenScreeningSearch(user, entitlements),
    screeningReview: canOpenScreeningReview(user, entitlements),
    clientDetail: sections.customer_hub && canReadDataModel(user),
    data: sections.data_model && canReadDataModel(user),
  };
}
