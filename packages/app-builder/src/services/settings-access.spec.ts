import { type AppConfig } from '@app-builder/models/app-config';
import { adaptCurrentUser } from '@app-builder/models/user';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSettingsAccess } from './settings-access';

describe('custom roles settings access', () => {
  const config = { isManagedMarble: false } as AppConfig;
  const credentials = {
    organization_id: 'org',
    actor_identity: {},
    roles: ['ANALYST'],
    permissions: [] as string[],
    used_second_factor: false,
  };
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('requires MANAGE_ROLES regardless of role name', () => {
    vi.stubEnv('CUSTOM_ROLES_ENABLED', 'all');
    const without = adaptCurrentUser({ credentials: { ...credentials, roles: ['ADMIN'] } });
    const withPermission = adaptCurrentUser({ credentials: { ...credentials, permissions: ['MANAGE_ROLES'] } });

    expect(getSettingsAccess(without, config, []).custom_roles.settings).toEqual([]);
    const sections = getSettingsAccess(withPermission, config, []);
    expect(sections.custom_roles.settings).toEqual([{ title: 'custom_roles', to: '/settings/roles' }]);
    expect(sections.users.settings).toEqual([]);
  });

  it('hides custom roles from organizations outside the feature flag', () => {
    vi.stubEnv('CUSTOM_ROLES_ENABLED', 'other-org');
    const user = adaptCurrentUser({ credentials: { ...credentials, permissions: ['MANAGE_ROLES'] } });

    expect(getSettingsAccess(user, config, []).custom_roles.settings).toEqual([]);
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
    );
    const admin = getSettingsAccess(
      adaptCurrentUser({ credentials: { ...credentials, roles: ['ADMIN'] } }),
      config,
      [],
    );

    expect(custom.scenarios.settings).toEqual([{ title: 'scenarios', to: '/settings/scenarios' }]);
    expect(custom.screening_providers.settings).toHaveLength(1);
    expect(custom.audit.settings).toEqual([]);
    expect(admin.scenarios.settings).toEqual([]);
    expect(admin.screening_providers.settings).toEqual([]);
    expect(admin.audit.settings).toEqual([{ title: 'audit.audit_logs_section', to: '/settings/audit-logs' }]);

    const reader = adaptCurrentUser({ credentials: { ...credentials, permissions: ['TAG_READ'] } });
    const tagManager = adaptCurrentUser({ credentials: { ...credentials, permissions: ['TAG_READ', 'TAG_CREATE'] } });
    const inboxEditor = adaptCurrentUser({ credentials: { ...credentials, permissions: ['INBOX_EDITOR'] } });

    expect(getSettingsAccess(reader, config, []).case_manager.settings).toEqual([]);
    expect(getSettingsAccess(tagManager, config, []).case_manager.settings).toHaveLength(1);
    expect(getSettingsAccess(inboxEditor, config, []).case_manager.settings).toHaveLength(1);
  });
});
