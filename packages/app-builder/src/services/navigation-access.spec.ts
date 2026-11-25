import { emptyFeatureAccesses } from '@app-builder/models/feature-access';
import { adaptCurrentUser } from '@app-builder/models/user';
import { type FeatureAccessLevelDto } from 'marble-api/generated/feature-access-api';
import { describe, expect, it } from 'vitest';
import { canOpenScreeningReview, getFirstDetectionPage, getNavigationAccess } from './navigation-access';

const VIEWER_READS = [
  'ANALYTICS_READ',
  'DECISION_READ',
  'SCENARIO_READ',
  'DATA_MODEL_READ',
  'CUSTOM_LISTS_READ',
  'CASE_READ_WRITE',
  'CONTINUOUS_SCREENING_CONFIG_READ',
  'SCREENING_FREEFORM_SEARCH',
];

function makeUser(permissions: string[], sections: Record<string, boolean> = {}) {
  return adaptCurrentUser({
    credentials: {
      organization_id: 'org',
      actor_identity: {},
      roles: ['custom'],
      permissions,
      used_second_factor: false,
    },
    sections,
  });
}

const withEntitlements = (analytics: FeatureAccessLevelDto = 'allowed') => ({
  ...emptyFeatureAccesses(),
  analytics,
  sanctions: 'allowed' as const,
});

describe('getNavigationAccess', () => {
  it('opens an area only when its section is visible and its layout reads are held', () => {
    expect(getNavigationAccess(makeUser(VIEWER_READS), withEntitlements())).toMatchObject({
      firstDetectionPage: '/detection/scenarios',
      detection: true,
      userScoring: true,
      continuousScreening: true,
      cases: true,
      screeningSearch: true,
      clientDetail: true,
      data: true,
    });
    expect(getNavigationAccess(makeUser(['CASE_READ_WRITE']), withEntitlements())).toMatchObject({
      detection: false,
      data: false,
      clientDetail: false,
      continuousScreening: false,
      cases: false,
    });
    expect(getNavigationAccess(makeUser(['SCENARIO_READ']), withEntitlements()).detection).toBe(false);
    expect(
      getNavigationAccess(makeUser(VIEWER_READS, { case_manager: false, data_model: false }), withEntitlements()),
    ).toMatchObject({ cases: false, data: false, detection: true });
  });
});

describe('getFirstDetectionPage', () => {
  it.each([
    { permissions: VIEWER_READS, analytics: 'allowed', page: '/detection/scenarios' },
    { permissions: ['CUSTOM_LISTS_READ'], analytics: 'allowed', page: '/detection/lists' },
    { permissions: ['SCENARIO_READ', 'ANALYTICS_READ'], analytics: 'allowed', page: '/detection/analytics' },
    { permissions: ['SCENARIO_READ'], analytics: 'allowed', page: null },
    { permissions: ['SCENARIO_READ', 'ANALYTICS_READ'], analytics: 'restricted', page: null },
    { permissions: ['CASE_READ_WRITE'], analytics: 'allowed', page: null },
  ] as const)('lands on $page for $permissions with analytics $analytics', ({ permissions, analytics, page }) => {
    expect(getFirstDetectionPage(makeUser([...permissions]), withEntitlements(analytics))).toBe(page);
  });
});

describe('canOpenScreeningReview', () => {
  it.each([
    { continuousScreening: 'allowed', permissions: ['CONTINUOUS_SCREENING_HIT_WRITE', 'CASE_READ_WRITE'], open: true },
    {
      continuousScreening: 'restricted',
      permissions: ['CONTINUOUS_SCREENING_HIT_WRITE', 'CASE_READ_WRITE'],
      open: false,
    },
    {
      continuousScreening: 'missing_configuration',
      permissions: ['CONTINUOUS_SCREENING_HIT_WRITE', 'CASE_READ_WRITE'],
      open: false,
    },
    { continuousScreening: 'allowed', permissions: ['CASE_READ_WRITE'], open: false },
  ] as const)(
    'is $open with continuous screening $continuousScreening and $permissions',
    ({ continuousScreening, permissions, open }) => {
      expect(
        canOpenScreeningReview(makeUser([...permissions]), { ...emptyFeatureAccesses(), continuousScreening }),
      ).toBe(open);
    },
  );
});
