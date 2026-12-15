import { type AppConfig } from '@app-builder/models/app-config';
import { type FeatureAccesses } from '@app-builder/models/feature-access';
import { type FeatureFlags } from '@app-builder/models/feature-flags';
import { type Inbox } from '@app-builder/models/inbox';
import { type CurrentUser } from '@app-builder/models/user';
import { canEditSarSettings } from '@app-builder/services/navigation-access';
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

export type SettingsGroupKey = 'team' | 'detection' | 'case_manager' | 'developers' | 'security';

export type SettingsItemKey =
  | 'users'
  | 'roles'
  | 'scenarios'
  | 'filters'
  | 'screening_providers'
  | 'inboxes'
  | 'tags'
  | 'sar'
  | 'api_keys'
  | 'webhooks'
  | 'sessions'
  | 'ip_whitelisting'
  | 'audit_logs';

type SettingsItem = {
  key: SettingsItemKey;
  to: string;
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
  entitlements: FeatureAccesses,
  appConfig: AppConfig,
  inboxes: Inbox[],
  featureFlags: FeatureFlags,
): SettingsGroup[] {
  const groups: SettingsGroupDefinition[] = [
    {
      key: 'team',
      items: [
        { key: 'users', to: '/settings/users', allowed: canReadUser(user) },
        {
          key: 'roles',
          to: '/settings/roles',
          allowed: user.permissions.canManageRoles && featureFlags.CUSTOM_ROLES,
        },
      ],
    },
    {
      key: 'detection',
      items: [
        { key: 'scenarios', to: '/settings/scenarios', allowed: canUpdateOrganization(user) },
        {
          key: 'filters',
          to: '/settings/analytics/filters',
          allowed: canEditAnalyticsFilters(user),
        },
        {
          key: 'screening_providers',
          to: '/settings/screening-providers',
          allowed: canUpdateOrganization(user) && !appConfig.isManagedMarble,
        },
      ],
    },
    {
      key: 'case_manager',
      items: [
        { key: 'inboxes', to: '/settings/inboxes', allowed: canAccessInboxesSettings(user, inboxes) },
        { key: 'tags', to: '/settings/tags', allowed: canManageTags(user) },
        { key: 'sar', to: '/settings/sar', allowed: canEditSarSettings(user, entitlements) },
      ],
    },
    {
      key: 'developers',
      items: [
        { key: 'api_keys', to: '/settings/api-keys', allowed: canReadApiKey(user) },
        { key: 'webhooks', to: '/settings/webhooks', allowed: canReadWebhooks(user) },
      ],
    },
    {
      key: 'security',
      items: [
        { key: 'sessions', to: '/settings/sessions', allowed: canUpdateOrganization(user) },
        {
          key: 'ip_whitelisting',
          to: '/settings/ip-whitelisting',
          allowed: canUpdateOrganization(user) && appConfig.isManagedMarble,
        },
        { key: 'audit_logs', to: '/settings/audit-logs', allowed: canReadAuditLogs(user) },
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
