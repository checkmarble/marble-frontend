import { getServerEnv, isFlagActive } from '@app-builder/utils/environment';

export const isCustomRolesEnabled = (orgId: string) => isFlagActive(getServerEnv('CUSTOM_ROLES_ENABLED'), orgId);

export const isRoleCaveatsEnabled = (orgId: string) => isFlagActive(getServerEnv('ROLE_CAVEATS_ENABLED'), orgId);

export function assertCustomRolesEnabled(orgId: string) {
  if (!isCustomRolesEnabled(orgId)) throw new Error('Custom roles are not enabled for this organization');
}
