import { type AppConfig } from '@app-builder/models/app-config';
import { emptyFeatureAccesses } from '@app-builder/models/feature-access';
import { noFeatureFlags } from '@app-builder/models/feature-flags';
import { adaptCurrentUser } from '@app-builder/models/user';
import { describe, expect, it } from 'vitest';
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
  const flags = { ...noFeatureFlags, CUSTOM_ROLES: true };

  it('requires MANAGE_ROLES regardless of role name', () => {
    const without = adaptCurrentUser({ credentials: { ...credentials, roles: ['ADMIN'] } });
    const withPermission = adaptCurrentUser({ credentials: { ...credentials, permissions: ['MANAGE_ROLES'] } });

    expect(getSettingsAccess(without, emptyFeatureAccesses(), config, [], flags).custom_roles.settings).toEqual([]);
    const sections = getSettingsAccess(withPermission, emptyFeatureAccesses(), config, [], flags);
    expect(sections.custom_roles.settings).toEqual([{ title: 'custom_roles', to: '/settings/roles' }]);
    expect(sections.users.settings).toEqual([]);
  });

  it('hides custom roles when the feature flag is off', () => {
    const user = adaptCurrentUser({ credentials: { ...credentials, permissions: ['MANAGE_ROLES'] } });

    expect(getSettingsAccess(user, emptyFeatureAccesses(), config, [], noFeatureFlags).custom_roles.settings).toEqual(
      [],
    );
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
      emptyFeatureAccesses(),
      config,
      [],
      noFeatureFlags,
    );
    const admin = getSettingsAccess(
      adaptCurrentUser({ credentials: { ...credentials, roles: ['ADMIN'] } }),
      emptyFeatureAccesses(),
      config,
      [],
      noFeatureFlags,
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

    expect(getSettingsAccess(reader, emptyFeatureAccesses(), config, [], noFeatureFlags).case_manager.settings).toEqual(
      [],
    );
    expect(
      getSettingsAccess(tagManager, emptyFeatureAccesses(), config, [], noFeatureFlags).case_manager.settings,
    ).toHaveLength(1);
    expect(
      getSettingsAccess(inboxEditor, emptyFeatureAccesses(), config, [], noFeatureFlags).case_manager.settings,
    ).toHaveLength(1);
  });
});

describe('SAR settings access', () => {
  it('follows the SAR_GENERATION flag, not the Case Agent entitlement', () => {
    const user = adaptCurrentUser({
      credentials: {
        organization_id: 'org',
        actor_identity: {},
        roles: ['custom'],
        permissions: ['ORGANIZATIONS_UPDATE'],
        used_second_factor: false,
      },
    });
    const sarSettings = (caseAiAssist: 'allowed' | 'restricted', SAR_GENERATION: boolean) =>
      getSettingsAccess(
        user,
        { ...emptyFeatureAccesses(), caseAiAssist },
        { isManagedMarble: false } as AppConfig,
        [],
        { ...noFeatureFlags, SAR_GENERATION },
      ).sar.settings;

    expect(sarSettings('restricted', true)).toEqual([{ title: 'sar', to: '/settings/sar' }]);
    expect(sarSettings('allowed', false)).toEqual([]);
  });
});
