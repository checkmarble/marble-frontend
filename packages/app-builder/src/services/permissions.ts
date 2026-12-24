import { type CurrentUser, isAdmin, isMarbleAdmin } from '@app-builder/models';
import { type AppConfig } from '@app-builder/models/app-config';
import { type Inbox } from '@app-builder/models/inbox';

// The backend checks the ADMIN or MARBLE_ADMIN role name, not a permission, to list every inbox user
// and to list, grant, change or revoke organization access.
const hasUserAdminRole = (user: CurrentUser) => isAdmin(user) || isMarbleAdmin(user);

export const canListUsers = ({ permissions }: CurrentUser) => permissions.canListUsers && permissions.canReadUsers;

export const canReadUser = (user: CurrentUser) => hasUserAdminRole(user) && canListUsers(user);

const isInboxAdmin = ({ actorIdentity: { userId } }: CurrentUser, inbox: Inbox) =>
  inbox.users.some((inboxUser) => inboxUser.userId === userId && inboxUser.role === 'admin');

export const canAccessAllInboxes = ({ permissions }: CurrentUser) => permissions.canEditInboxes;

export const canAccessInboxesSettings = (user: CurrentUser, inboxes: Inbox[]) =>
  canAccessAllInboxes(user) || inboxes.some((inbox) => isInboxAdmin(user, inbox));

export const canReadTags = ({ permissions }: CurrentUser) => permissions.canReadTags;

export const canManageTags = (user: CurrentUser) => canCreateTag(user) || canEditTag(user) || canDeleteTag(user);

export const canReadAnalytics = ({ permissions }: CurrentUser) => permissions.canReadAnalytics;

export const canReadApiKey = ({ permissions }: CurrentUser) => permissions.canReadApiKey;

export const canUpdateOrganization = ({ permissions }: CurrentUser) => permissions.canUpdateOrganization;

// The backend reads audit events for the ADMIN role only, not MARBLE_ADMIN, with no permission check.
export const canReadAuditLogs = (user: CurrentUser) => isAdmin(user);

export const canReadDataModel = ({ permissions }: CurrentUser) => permissions.canReadDataModel;

// Data model writes read the data model back, so they need DATA_MODEL_READ besides DATA_MODEL_WRITE.
const canWriteDataModel = ({ permissions }: CurrentUser) =>
  permissions.canEditDataModel && permissions.canReadDataModel;

// Reading the exported fields behind the filters needs DATA_MODEL_WRITE.
export const canEditAnalyticsFilters = (user: CurrentUser) => canWriteDataModel(user);

export const canCreateNavigationOption = (user: CurrentUser) => canWriteDataModel(user);

// Stricter on purpose: the backend only checks DATA_MODEL_READ for customer KPIs.
export const canEditCustomerKpi = (user: CurrentUser) => canWriteDataModel(user);

export const canReadDecisions = ({ permissions }: CurrentUser) => permissions.canReadDecisions;

export const canReadScenarios = ({ permissions }: CurrentUser) => permissions.canReadScenarios;

export const canReadLists = ({ permissions }: CurrentUser) => permissions.canReadLists;

export const canReadCases = ({ permissions }: CurrentUser) => permissions.canReadWriteCases;

export const canReadContinuousScreeningConfig = ({ permissions }: CurrentUser) =>
  permissions.canReadContinuousScreeningConfig;

export const canEditContinuousScreeningConfig = (user: CurrentUser) =>
  canReadContinuousScreeningConfig(user) && user.permissions.canWriteContinuousScreeningConfig;

export const canReadContinuousScreeningObject = ({ permissions }: CurrentUser) =>
  permissions.canReadContinuousScreeningObject;

export const canEditObjectMonitoring = (user: CurrentUser) =>
  canReadContinuousScreeningConfig(user) &&
  canReadContinuousScreeningObject(user) &&
  user.permissions.canWriteContinuousScreeningObject;

export const canReviewContinuousScreeningHit = ({ permissions }: CurrentUser) =>
  permissions.canWriteContinuousScreeningHit && permissions.canReadWriteCases;

export const canWhitelistCounterparty = ({ permissions }: CurrentUser) => permissions.canWriteScreeningWhitelist;

// A continuous screening no-hit review always whitelists the counterparty.
export const canMarkPendingMatchesAsNoHit = (user: CurrentUser) =>
  canReviewContinuousScreeningHit(user) && canWhitelistCounterparty(user);

export const canDismissContinuousScreening = ({ permissions }: CurrentUser) =>
  permissions.canDismissContinuousScreeningHit;

export const canReadRuleSnoozes = ({ permissions }: CurrentUser) =>
  permissions.canReadDecisions && permissions.canReadScenarios && permissions.canReadSnoozes;

export const canCreateRuleSnooze = ({ permissions }: CurrentUser) =>
  permissions.canReadWriteCases && permissions.canCreateSnoozes;

export const canReviewScreeningMatch = ({ permissions }: CurrentUser) =>
  permissions.canReadDecisions && permissions.canReadWriteCases;

export const canFreeformScreeningSearch = ({ permissions }: CurrentUser) => permissions.canFreeformSearchScreening;

export const canReadWebhooks = ({ permissions }: CurrentUser) => permissions.canManageWebhooks;

export const canCreateInbox = ({ permissions }: CurrentUser) => permissions.canEditInboxes;

export const canCreateDataModelTable = (user: CurrentUser) => canWriteDataModel(user);

export const canEditDataModelInfo = (user: CurrentUser) => canWriteDataModel(user);

export const canCreateDataModelField = (user: CurrentUser) => canWriteDataModel(user);

export const canEditDataModelField = (user: CurrentUser) => canWriteDataModel(user);

export const canCreateDataModelLink = (user: CurrentUser) => canWriteDataModel(user);

export const canCreateDataModelPivot = (user: CurrentUser) => canWriteDataModel(user);

export const canIngestData = ({ permissions }: CurrentUser) => permissions.canIngestData;

export const canExportOrg = ({ permissions }: CurrentUser) => permissions.canExportOrganization;

export const canImportOrg = ({ permissions }: CurrentUser) => permissions.canImportIntoOrganization;

export const canApplyArchetype = ({ permissions }: CurrentUser) =>
  permissions.canReadOrgArchetypes && permissions.canImportIntoOrganization;

export const canDeleteDataModelTable = ({ permissions }: CurrentUser) => permissions.canEditDataModel;

export const canDeleteDataModelField = (user: CurrentUser) => canWriteDataModel(user);

export const canDeleteDataModelLink = (user: CurrentUser) => canWriteDataModel(user);

export const canDeleteDataModelPivot = (user: CurrentUser) => canWriteDataModel(user);

export const canCreateList = ({ permissions }: CurrentUser) => permissions.canManageList;

export const canCreateListValue = ({ permissions }: CurrentUser) => permissions.canManageListItem;

export const canDeleteListValue = ({ permissions }: CurrentUser) => permissions.canManageListItem;

export const canEditList = ({ permissions }: CurrentUser) => permissions.canManageList;

export const canDeleteList = ({ permissions }: CurrentUser) => permissions.canManageList;

export const canEditScenario = ({ permissions }: CurrentUser) => permissions.canManageScenario;

export const canManualTriggerScenario = ({ permissions }: CurrentUser) => permissions.canManageDecision;

export const canPublishScenario = ({ permissions }: CurrentUser) => permissions.canPublishScenario;

// Committing a draft needs SCENARIO_CREATE, not SCENARIO_PUBLISH.
export const canCommitIteration = ({ permissions }: CurrentUser) => permissions.canManageScenario;

export const canEditWorkflows = ({ permissions }: CurrentUser) => permissions.canPublishScenario;

export const canCreateDraft = ({ permissions }: CurrentUser) => permissions.canManageScenario;

export const canCreateApiKey = ({ permissions }: CurrentUser) => permissions.canCreateApiKey;

// The backend has no API key delete permission: deleting one checks APIKEY_CREATE.
export const canDeleteApiKey = ({ permissions }: CurrentUser) => permissions.canCreateApiKey;

// The backend serves the tenant OIDC routes only when it lists the `oidc` provider: without it they 404.
export const canConfigureSso = ({ permissions }: CurrentUser, appConfig: AppConfig) =>
  permissions.canUpdateTenantOidc && appConfig.auth.providers.includes('oidc');

export const canEditInbox = (user: CurrentUser, inbox: Inbox) => canAccessAllInboxes(user) || isInboxAdmin(user, inbox);

export const canDeleteInbox = ({ permissions }: CurrentUser) => permissions.canEditInboxes;

export const canCreateTag = ({ permissions }: CurrentUser) => permissions.canReadTags && permissions.canCreateTag;

export const canEditTag = ({ permissions }: CurrentUser) => permissions.canReadTags && permissions.canUpdateTag;

export const canDeleteTag = ({ permissions }: CurrentUser) => permissions.canReadTags && permissions.canDeleteTag;

export const canCreateUser = ({ permissions }: CurrentUser) => permissions.canCreateUser;

export const canEditUser = (user: CurrentUser) => hasUserAdminRole(user) && user.permissions.canUpdateUsers;

// Removing a user revokes their grant; MARBLE_USER_DELETE only guards deleting the account.
export const canRevokeUserAccess = (user: CurrentUser) => hasUserAdminRole(user) && user.permissions.canUpdateUsers;

export const canGrantUserAccess = (user: CurrentUser) =>
  hasUserAdminRole(user) && user.permissions.canListUsers && user.permissions.canUpdateUsers;

export const canCreateWebhook = ({ permissions }: CurrentUser) => permissions.canManageWebhooks;

export const canEditWebhook = ({ permissions }: CurrentUser) => permissions.canManageWebhooks;

export const canDeleteWebhook = ({ permissions }: CurrentUser) => permissions.canManageWebhooks;
