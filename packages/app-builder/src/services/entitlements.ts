import { type FeatureAccesses } from '@app-builder/models/feature-access';
import { type FeatureAccessLevelDto } from 'marble-api/generated/feature-access-api';

export const isEntitled = (level: FeatureAccessLevelDto): boolean =>
  level !== 'restricted' && level !== 'missing_configuration';

export const isRestricted = (level: FeatureAccessLevelDto): boolean => level === 'restricted';

export const hasAnyEntitlement = (entitlements: FeatureAccesses): boolean =>
  Object.values(entitlements).some(isEntitled);

export const hasAnalyticsEntitlement = (entitlements: FeatureAccesses) => isEntitled(entitlements.analytics);

export const hasWorkflowsEntitlement = (entitlements: FeatureAccesses) => isEntitled(entitlements.workflows);

export const hasAutoAssignmentEntitlement = (entitlements: FeatureAccesses) => isEntitled(entitlements.autoAssignment);

export const hasContinuousScreeningEntitlement = (entitlements: FeatureAccesses) =>
  isEntitled(entitlements.continuousScreening);

export const hasScreeningSearchEntitlement = (entitlements: FeatureAccesses) =>
  isEntitled(entitlements.sanctions) || hasContinuousScreeningEntitlement(entitlements);

export const hasLexisNexisEntitlement = (entitlements: FeatureAccesses) => isEntitled(entitlements.lexisnexis);

export const hasAiRuleBuildingEntitlement = (entitlements: FeatureAccesses) => isEntitled(entitlements.aiRuleBuilding);

export const hasNameRecognitionEntitlement = (entitlements: FeatureAccesses) =>
  isEntitled(entitlements.nameRecognition);

export const hasUserScoringEntitlement = (entitlements: FeatureAccesses) => isEntitled(entitlements.userScoring);

export const hasSarGenerationEntitlement = (entitlements: FeatureAccesses) => isEntitled(entitlements.caseAiAssist);

export const hasGraphExplorationEntitlement = (entitlements: FeatureAccesses) =>
  isEntitled(entitlements.graphExploration);

export const getEntitledUserRoles = (entitlements: FeatureAccesses) =>
  isEntitled(entitlements.userRoles)
    ? (['VIEWER', 'BUILDER', 'PUBLISHER', 'ADMIN', 'ANALYST'] as const)
    : (['ADMIN'] as const);

export const getEntitledInboxUserRoles = (entitlements: FeatureAccesses) =>
  isEntitled(entitlements.userRoles) ? (['admin', 'member'] as const) : (['admin'] as const);
