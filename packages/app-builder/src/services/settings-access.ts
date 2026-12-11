import { type AppConfig } from '@app-builder/models/app-config';
import { type FeatureFlags } from '@app-builder/models/feature-flags';
import { type Inbox } from '@app-builder/models/inbox';
import { type CurrentUser } from '@app-builder/models/user';
import {
  canAccessInboxesSettings,
  canEditAnalyticsFilters,
  canManageTags,
  canReadApiKey,
  canReadAuditLogs,
  canReadUser,
  canReadWebhooks,
  canUpdateOrganization,
} from '@app-builder/services/permissions';
import { type IconName } from 'ui-icons';

export type SettingsGroupKey = 'team' | 'detection' | 'case_manager' | 'developers' | 'security';

export type SettingsItemKey =
  | 'users'
  | 'roles'
  | 'scenarios'
  | 'filters'
  | 'screening_providers'
  | 'inboxes'
  | 'tags'
  | 'api_keys'
  | 'webhooks'
  | 'sessions'
  | 'ip_whitelisting'
  | 'audit_logs';

type SettingsItem = {
  key: SettingsItemKey;
  to: string;
  icon: IconName;
};

export type SettingsGroup = {
  key: SettingsGroupKey;
  items: SettingsItem[];
};

type SettingsGroupDefinition = {
  key: SettingsGroupKey;
  items: (SettingsItem & { allowed: boolean })[];
};

export function getSettingsAccess(
  user: CurrentUser,
  appConfig: AppConfig,
  inboxes: Inbox[],
  featureFlags: FeatureFlags,
): SettingsGroup[] {
  const groups: SettingsGroupDefinition[] = [
    {
      key: 'team',
      items: [
        { key: 'users', to: '/settings/users', icon: 'users', allowed: canReadUser(user) },
        {
          key: 'roles',
          to: '/settings/roles',
          icon: 'policy',
          allowed: user.permissions.canManageRoles && featureFlags.CUSTOM_ROLES,
        },
      ],
    },
    {
      key: 'detection',
      items: [
        { key: 'scenarios', to: '/settings/scenarios', icon: 'scenarios', allowed: canUpdateOrganization(user) },
        {
          key: 'filters',
          to: '/settings/analytics/filters',
          icon: 'filters',
          allowed: canEditAnalyticsFilters(user),
        },
        {
          key: 'screening_providers',
          to: '/settings/screening-providers',
          icon: 'manage-search',
          allowed: canUpdateOrganization(user) && !appConfig.isManagedMarble,
        },
      ],
    },
    {
      key: 'case_manager',
      items: [
        { key: 'inboxes', to: '/settings/inboxes', icon: 'inbox', allowed: canAccessInboxesSettings(user, inboxes) },
        { key: 'tags', to: '/settings/tags', icon: 'category', allowed: canManageTags(user) },
      ],
    },
    {
      key: 'developers',
      items: [
        { key: 'api_keys', to: '/settings/api-keys', icon: 'code', allowed: canReadApiKey(user) },
        { key: 'webhooks', to: '/settings/webhooks', icon: 'link', allowed: canReadWebhooks(user) },
      ],
    },
    {
      key: 'security',
      items: [
        { key: 'sessions', to: '/settings/sessions', icon: 'schedule', allowed: canUpdateOrganization(user) },
        {
          key: 'ip_whitelisting',
          to: '/settings/ip-whitelisting',
          icon: 'dns',
          allowed: canUpdateOrganization(user) && appConfig.isManagedMarble,
        },
        { key: 'audit_logs', to: '/settings/audit-logs', icon: 'history', allowed: canReadAuditLogs(user) },
      ],
    },
  ];

  return groups
    .map(({ key, items }) => ({
      key,
      items: items.filter(({ allowed }) => allowed).map(({ allowed: _, ...item }) => item),
    }))
    .filter(({ items }) => items.length > 0);
}

export function getFirstSetting(groups: SettingsGroup[]): SettingsItem | undefined {
  return groups[0]?.items[0];
}
