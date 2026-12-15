import { type SettingsItemKey } from '@app-builder/services/settings-access';
import { type ParseKeys } from 'i18next';

export const settingsItemTKeys: Record<SettingsItemKey, ParseKeys<['settings']>> = {
  users: 'settings:users',
  roles: 'settings:custom_roles',
  scenarios: 'settings:scenarios',
  filters: 'settings:filters-settings',
  screening_providers: 'settings:screening_providers',
  inboxes: 'settings:inboxes',
  tags: 'settings:tags',
  sar: 'settings:sar',
  api_keys: 'settings:api_keys',
  webhooks: 'settings:webhooks',
  sessions: 'settings:sessions',
  ip_whitelisting: 'settings:ip_whitelisting',
  audit_logs: 'settings:audit.audit_logs_section',
};
