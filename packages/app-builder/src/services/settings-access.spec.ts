import { type AppConfig } from '@app-builder/models/app-config';
import { noFeatureFlags } from '@app-builder/models/feature-flags';
import { adaptCurrentUser } from '@app-builder/models/user';
import { describe, expect, it } from 'vitest';
import { getSettingsAccess, type SettingsGroup, type SettingsItemKey } from './settings-access';

function findSetting(groups: SettingsGroup[], key: SettingsItemKey) {
  return groups.flatMap((group) => group.items).find((item) => item.key === key);
}

describe('custom roles settings access', () => {
  const config = { isManagedMarble: false } as AppConfig;
  const credentials = {
    organization_id: 'org',
    actor_identity: {},
    roles: ['ANALYST'],
    permissions: [] as string[],
    used_second_factor: false,
  };
  const flags = { ...noFeatureFlags, CUSTOM_ROLES: true };

  it('requires MANAGE_ROLES regardless of role name', () => {
    const without = adaptCurrentUser({ credentials: { ...credentials, roles: ['ADMIN'] } });
    const withPermission = adaptCurrentUser({ credentials: { ...credentials, permissions: ['MANAGE_ROLES'] } });

    expect(findSetting(getSettingsAccess(without, config, [], flags), 'roles')).toBeUndefined();
    const sections = getSettingsAccess(withPermission, config, [], flags);
    expect(findSetting(sections, 'roles')?.to).toBe('/settings/roles');
    expect(findSetting(sections, 'users')).toBeUndefined();
  });

  it('hides custom roles when the feature flag is off', () => {
    const user = adaptCurrentUser({ credentials: { ...credentials, permissions: ['MANAGE_ROLES'] } });

    expect(findSetting(getSettingsAccess(user, config, [], noFeatureFlags), 'roles')).toBeUndefined();
  });
});

describe('settings gated by permission rather than the ADMIN role', () => {
  const config = { isManagedMarble: false } as AppConfig;
  const credentials = {
    organization_id: 'org',
    actor_identity: {},
    roles: ['custom'],
    permissions: [] as string[],
    used_second_factor: false,
  };

  it('gates each entry on its backend check: permissions, and the ADMIN role for audit logs', () => {
    const custom = getSettingsAccess(
      adaptCurrentUser({ credentials: { ...credentials, permissions: ['ORGANIZATIONS_UPDATE'] } }),
      config,
      [],
      noFeatureFlags,
    );
    const admin = getSettingsAccess(
      adaptCurrentUser({ credentials: { ...credentials, roles: ['ADMIN'] } }),
      config,
      [],
      noFeatureFlags,
    );

    expect(findSetting(custom, 'scenarios')?.to).toBe('/settings/scenarios');
    expect(findSetting(custom, 'screening_providers')).toBeDefined();
    expect(findSetting(custom, 'audit_logs')).toBeUndefined();
    expect(findSetting(admin, 'scenarios')).toBeUndefined();
    expect(findSetting(admin, 'screening_providers')).toBeUndefined();
    expect(findSetting(admin, 'audit_logs')?.to).toBe('/settings/audit-logs');

    const reader = adaptCurrentUser({ credentials: { ...credentials, permissions: ['TAG_READ'] } });
    const tagManager = adaptCurrentUser({ credentials: { ...credentials, permissions: ['TAG_READ', 'TAG_CREATE'] } });
    const inboxEditor = adaptCurrentUser({ credentials: { ...credentials, permissions: ['INBOX_EDITOR'] } });

    expect(
      getSettingsAccess(reader, config, [], noFeatureFlags).find((group) => group.key === 'case_manager'),
    ).toBeUndefined();
    expect(findSetting(getSettingsAccess(tagManager, config, [], noFeatureFlags), 'tags')).toBeDefined();
    expect(findSetting(getSettingsAccess(inboxEditor, config, [], noFeatureFlags), 'inboxes')).toBeDefined();
  });
});

describe('SAR settings access', () => {
  it('follows the SAR_GENERATION flag', () => {
    const user = adaptCurrentUser({
      credentials: {
        organization_id: 'org',
        actor_identity: {},
        roles: ['custom'],
        permissions: ['ORGANIZATIONS_UPDATE'],
        used_second_factor: false,
      },
    });
    const sarSetting = (SAR_GENERATION: boolean) =>
      findSetting(
        getSettingsAccess(user, { isManagedMarble: false } as AppConfig, [], { ...noFeatureFlags, SAR_GENERATION }),
        'sar',
      );

    expect(sarSetting(true)?.to).toBe('/settings/sar');
    expect(sarSetting(false)).toBeUndefined();
  });
});
