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
import { type IconName } from 'ui-icons';

type SettingEntry = {
  title: string;
  to: string;
};

type Section = {
  icon: IconName;
  settings: SettingEntry[];
};

export type Sections = {
  api: Section;
  users: Section;
  custom_roles: Section;
  scenarios: Section;
  case_manager: Section;
  audit: Section;
  ip_whitelisting: Section;
  screening_providers: Section;
  sessions: Section;
  sar: Section;
};

export function getSettingsAccess(
  user: CurrentUser,
  entitlements: FeatureAccesses,
  appConfig: AppConfig,
  inboxes: Inbox[],
  featureFlags: FeatureFlags,
): Sections {
  // Define all sections with their icon and settings, Order of the sections and settings is important
  const sections: Sections = {
    api: {
      icon: 'world',
      settings: [
        ...(canReadApiKey(user) ? [{ title: 'api', to: '/settings/api-keys' }] : []),
        ...(canReadWebhooks(user) ? [{ title: 'webhooks', to: '/settings/webhooks' }] : []),
      ],
    },
    users: {
      icon: 'users',
      settings: [...(canReadUser(user) ? [{ title: 'users', to: '/settings/users' }] : [])],
    },
    custom_roles: {
      icon: 'users',
      settings:
        user.permissions.canManageRoles && featureFlags.CUSTOM_ROLES
          ? [{ title: 'custom_roles', to: '/settings/roles' }]
          : [],
    },
    scenarios: {
      icon: 'world',
      settings: [
        ...(canUpdateOrganization(user) ? [{ title: 'scenarios', to: '/settings/scenarios' }] : []),
        ...(canEditAnalyticsFilters(user) ? [{ title: 'filters-settings', to: '/settings/analytics/filters' }] : []),
      ],
    },
    case_manager: {
      icon: 'case-manager',
      settings: [
        ...(canAccessInboxesSettings(user, inboxes) || canManageTags(user)
          ? [{ title: 'case_manager', to: '/settings/inboxes' }]
          : []),
      ],
    },
    audit: {
      icon: 'history',
      settings: [
        ...(canReadAuditLogs(user) ? [{ title: 'audit.audit_logs_section', to: '/settings/audit-logs' }] : []),
      ],
    },
    ip_whitelisting: {
      icon: 'world',
      settings: [
        ...(canUpdateOrganization(user) && appConfig.isManagedMarble
          ? [{ title: 'ip_whitelisting', to: '/settings/ip-whitelisting' }]
          : []),
      ],
    },
    screening_providers: {
      icon: 'search',
      settings: [
        ...(canUpdateOrganization(user) && !appConfig.isManagedMarble
          ? [{ title: 'screening_providers', to: '/settings/screening-providers' }]
          : []),
      ],
    },
    sessions: {
      icon: 'lock',
      settings: [...(canUpdateOrganization(user) ? [{ title: 'sessions', to: '/settings/sessions' }] : [])],
    },
    sar: {
      icon: 'case-manager',
      settings: [...(canEditSarSettings(user, entitlements) ? [{ title: 'sar', to: '/settings/sar' }] : [])],
    },
  };

  return sections;
}
