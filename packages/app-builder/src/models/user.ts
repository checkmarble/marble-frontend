import { type SectionsVisibility, sectionsVisibility } from '@app-builder/models/custom-role-sections';
import { type ParseKeys } from 'i18next';
import { type CredentialsDto, type RoleBinding, type UserDto } from 'marble-api';
import * as R from 'remeda';

export interface CurrentUser {
  organizationId: string;
  roles: string[];
  actorIdentity: {
    userId?: string;
    email?: string;
    firstName?: string;
    lastName?: string;
  };
  permissions: UserPermissions;
  sections: SectionsVisibility;
}

function NewPermissionsList() {
  return {
    canReadDecisions: 'DECISION_READ',
    canReadScenarios: 'SCENARIO_READ',
    canReadDataModel: 'DATA_MODEL_READ',
    canReadLists: 'CUSTOM_LISTS_READ',
    canReadWriteCases: 'CASE_READ_WRITE',
    canListUsers: 'MARBLE_USER_LIST',
    canReadUsers: 'MARBLE_USER_READ',
    canUpdateUsers: 'MARBLE_USER_UPDATE',
    canReadTags: 'TAG_READ',
    canCreateTag: 'TAG_CREATE',
    canUpdateTag: 'TAG_UPDATE',
    canDeleteTag: 'TAG_DELETE',
    canWriteScreeningWhitelist: 'SCREENING_WHITELIST_WRITE',
    canFreeformSearchScreening: 'SCREENING_FREEFORM_SEARCH',
    canReadContinuousScreeningConfig: 'CONTINUOUS_SCREENING_CONFIG_READ',
    canWriteContinuousScreeningConfig: 'CONTINUOUS_SCREENING_CONFIG_WRITE',
    canWriteContinuousScreeningHit: 'CONTINUOUS_SCREENING_HIT_WRITE',
    canDismissContinuousScreeningHit: 'CONTINUOUS_SCREENING_HIT_DISMISS',
    canReadContinuousScreeningObject: 'CONTINUOUS_SCREENING_OBJECT_READ',
    canWriteContinuousScreeningObject: 'CONTINUOUS_SCREENING_OBJECT_WRITE',
    canManageList: 'CUSTOM_LISTS_EDIT',
    canManageListItem: 'CUSTOM_LISTS_EDIT',
    canManageScenario: 'SCENARIO_CREATE',
    canPublishScenario: 'SCENARIO_PUBLISH',
    canIngestData: 'INGESTION',
    canEditDataModel: 'DATA_MODEL_WRITE',
    canManageDecision: 'DECISION_CREATE',
    canEditInboxes: 'INBOX_EDITOR',
    canReadAnalytics: 'ANALYTICS_READ',
    canManageWebhooks: 'WEBHOOK',
    canCreateUser: 'MARBLE_USER_CREATE',
    canReadApiKey: 'APIKEY_READ',
    canCreateApiKey: 'APIKEY_CREATE',
    canReadSnoozes: 'READ_SNOOZES',
    canCreateSnoozes: 'CREATE_SNOOZE',
    canUpdateScoringRulesets: 'SCORING_UPDATE_RULESETS',
    canUpdateScoringSettings: 'SCORING_UPDATE_SETTINGS',
    canSaveScreeningSearches: 'SCREENING_SAVE_SEARCHES',
    canExportOrganization: 'ORG_EXPORT',
    canReadOrgArchetypes: 'ORG_IMPORT_ARCHETYPE_READ',
    canImportIntoOrganization: 'ORG_IMPORT_INTO_EXISTING',
    canUpdateOrganization: 'ORGANIZATIONS_UPDATE',
    canDeleteAnnotation: 'ANNOTATION_DELETE',
    canWriteRiskTagAnnotation: 'ANNOTATION_RISK_TAG_WRITE',
    canManageRoles: 'MANAGE_ROLES',
  } as const;
}

export type UserPermissions = Record<keyof ReturnType<typeof NewPermissionsList>, boolean>;

export function NewPermissions(): UserPermissions {
  return R.mapValues(NewPermissionsList(), () => false);
}

export function adaptCurrentUser({ credentials, sections }: CredentialsDto): CurrentUser {
  return {
    organizationId: credentials.organization_id,
    roles: credentials.roles ?? [],
    actorIdentity: {
      userId: credentials.actor_identity.user_id,
      email: credentials.actor_identity.email,
      firstName: credentials.actor_identity.first_name,
      lastName: credentials.actor_identity.last_name,
    },
    permissions: R.pipe(
      NewPermissionsList(),
      R.mapValues((permissionList) => credentials.permissions.includes(permissionList)),
    ),
    sections: sectionsVisibility(sections),
  };
}

export interface User {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: RoleBinding[];
  organizationId: string;
  // Only populated when users are fetched with the `withTfa` option; undefined otherwise.
  tfaEnabled?: boolean;
}

export function adaptUser(user: UserDto): User {
  return {
    userId: user.user_id,
    email: user.email,
    firstName: user.first_name,
    lastName: user.last_name,
    roles: normalizeRoleBindings(user.roles ?? []),
    organizationId: user.organization_id,
    tfaEnabled: user.tfa_enabled,
  };
}

// Absent, null and undefined conditions all mean "no restriction"; collapsing them lets bindings
// from the backend and from the form compare equal.
export function normalizeRoleBinding({ conditions, ...binding }: RoleBinding): RoleBinding {
  const defined = R.pickBy(conditions ?? {}, (value) => value !== null && value !== undefined);
  return R.isEmpty(defined) ? binding : { ...binding, conditions: defined };
}

export function normalizeRoleBindings(bindings: RoleBinding[]): RoleBinding[] {
  return bindings.map(normalizeRoleBinding);
}

// Conditions count as added unless the binding with the same id in `current` already holds them.
export function addsRoleConditions(next: RoleBinding[], current: RoleBinding[]): boolean {
  const currentConditions = new Map(normalizeRoleBindings(current).map(({ id, conditions }) => [id, conditions]));
  return normalizeRoleBindings(next).some(
    ({ id, conditions }) =>
      conditions !== undefined && (id === undefined || !R.isDeepEqual(conditions, currentConditions.get(id))),
  );
}

// A user of the organization's tenant, without the role they would hold on a given organization.
export interface TenantUser {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
}

export const isAdmin = (user: CurrentUser) => user.roles.includes('ADMIN');

export const isMarbleAdmin = (user: CurrentUser) => user.roles.includes('MARBLE_ADMIN');

// MARBLE_ADMIN also holds INBOX_EDITOR, but Marble staff are not case assignees.
const NATIVE_INBOX_EDITOR_ROLES = ['ADMIN'];

export function getInboxEditorRoles(customRoles: { slug: string; permissions: string[] }[]): string[] {
  return [
    ...NATIVE_INBOX_EDITOR_ROLES,
    ...customRoles
      .filter((role) => role.permissions.includes(NewPermissionsList().canEditInboxes))
      .map((role) => role.slug),
  ];
}

export const isMarbleCoreUser = (user: CurrentUser) =>
  user.roles.some((role) => ['VIEWER', 'BUILDER', 'PUBLISHER', 'ADMIN', 'ANALYST'].includes(role));

export function tKeyForUserRole(role: string): ParseKeys<['settings']> {
  switch (role) {
    case 'ADMIN':
      return 'settings:users.role.admin';
    case 'TENANT_ADMIN':
      return 'settings:users.role.tenant_admin';
    case 'PUBLISHER':
      return 'settings:users.role.publisher';
    case 'BUILDER':
      return 'settings:users.role.builder';
    case 'VIEWER':
      return 'settings:users.role.viewer';
    case 'ANALYST':
      return 'settings:users.role.analyst';
    default:
      return 'settings:users.role.unknown';
  }
}
