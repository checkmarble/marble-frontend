import { Page } from '@app-builder/components';
import { CustomRolesLoadError } from '@app-builder/components/Settings/Roles/CustomRolesLoadError';
import { SettingCard } from '@app-builder/components/Settings/settingCard';
import { CreateUser } from '@app-builder/components/Settings/Users/CreateUser';
import { EditOrganizationUser } from '@app-builder/components/Settings/Users/EditOrganizationUser';
import { GrantAccess } from '@app-builder/components/Settings/Users/GrantAccess';
import { RevokeAccess } from '@app-builder/components/Settings/Users/RevokeAccess';
import { roleLabel } from '@app-builder/components/Settings/Users/role-label';
import { type UserRoleOption } from '@app-builder/components/Settings/Users/UserRoleSelector';
import { Spinner } from '@app-builder/components/Spinner';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { type TenantUser, type User } from '@app-builder/models';
import { tKeyForUserRole } from '@app-builder/models/user';
import { useTenantUsersWithoutAccessQuery } from '@app-builder/queries/settings/users/get-tenant-users-without-access';
import { useOrganizationUsersTfaQuery } from '@app-builder/queries/settings/users/get-users-tfa';
import { getOrganizationFeatureFlags } from '@app-builder/server/feature-flags';
import { listAllInboxUsers } from '@app-builder/server/inboxes';
import { getEntitledUserRoles, isEntitled } from '@app-builder/services/entitlements';
import { useOrganizationUsers } from '@app-builder/services/organization/organization-users';
import {
  canCreateUser,
  canEditUser,
  canGrantUserAccess,
  canReadUser,
  canRevokeUserAccess,
} from '@app-builder/services/permissions';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { createColumnHelper } from '@tanstack/react-table';
import { type FeatureAccessLevelDto } from 'marble-api/generated/feature-access-api';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import * as R from 'remeda';
import type { MarbleTableFeatures } from 'ui-design-system';
import { Button, ExpandableGroupTagLine, Tag, useTable } from 'ui-design-system';

const usersLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function usersLoader({ context }) {
    const { user, entitlements } = context;

    if (!canReadUser(user)) throw redirect({ to: '/app-router' });

    const [inboxUsers, customRolesResult] = await Promise.all([
      listAllInboxUsers(context.api),
      getOrganizationFeatureFlags(context.api).then(({ CUSTOM_ROLES }) =>
        CUSTOM_ROLES
          ? context.api.listCustomRoles().then(
              (roles) => ({ roles, error: false }),
              () => ({ roles: [], error: true }),
            )
          : { roles: [], error: false },
      ),
    ]);

    const inboxUsersByUserId = R.pipe(
      inboxUsers,
      R.groupBy(({ userId }) => userId),
      R.mapValues((value) =>
        R.pipe(
          value,
          R.groupBy((v) => v.role),
          R.mapValues((v) => v.length),
          R.entries(),
        ),
      ),
    );

    return {
      inboxUsersByUserId,
      user,
      entitlements,
      userRoles: getEntitledUserRoles(entitlements),
      customRoles: customRolesResult.roles,
      customRolesError: customRolesResult.error,
      canCreateUser: canCreateUser(user),
      canEditUser: canEditUser(user),
      canRevokeUserAccess: canRevokeUserAccess(user),
      canGrantUserAccess: canGrantUserAccess(user),
    };
  });

export const Route = createFileRoute('/_app/_builder/settings/users')({
  loader: () => usersLoader(),
  component: Users,
});

const columnHelper = createColumnHelper<MarbleTableFeatures, User>();

function Users() {
  const { t } = useTranslation(['settings', 'cases']);
  const {
    inboxUsersByUserId,
    user,
    entitlements,
    userRoles: builtInRoles,
    customRoles,
    customRolesError,
    canCreateUser,
    canEditUser,
    canRevokeUserAccess,
    canGrantUserAccess,
  } = Route.useLoaderData();
  const { orgUsers } = useOrganizationUsers();

  const customRoleNames = useMemo(() => new Map(customRoles.map(({ slug, name }) => [slug, name])), [customRoles]);
  const userRoles = useMemo<UserRoleOption[]>(
    () => [
      ...builtInRoles.map((role) => ({ value: role, label: t(tKeyForUserRole(role)) })),
      ...(isEntitled(entitlements.userRoles)
        ? customRoles.map(({ slug, name }) => ({ value: slug, label: name }))
        : []),
    ],
    [builtInRoles, customRoles, entitlements.userRoles, t],
  );

  const tfaQuery = useOrganizationUsersTfaQuery();
  const tfaByUserId = useMemo(
    () => new Map((tfaQuery.data ?? []).map((u) => [u.userId, u.tfaEnabled])),
    [tfaQuery.data],
  );

  const columns = useMemo(() => {
    return [
      columnHelper.accessor((row) => `${row.firstName} ${row.lastName}`, {
        id: 'name',
        header: t('settings:users.name'),
        size: 150,
      }),
      columnHelper.accessor((row) => row.email, {
        id: 'email',
        header: t('settings:users.email'),
        size: 150,
        cell: ({ getValue }) => <div className="overflow-hidden text-ellipsis">{getValue()}</div>,
      }),
      columnHelper.accessor((row) => row.roles, {
        id: 'role',
        header: t('settings:users.role'),
        size: 150,
        cell: ({ getValue }) => (
          <ExpandableGroupTagLine
            classname="gap-xs"
            overflowBehavior="popover"
            items={getValue().map(({ id, role }) => (
              <Tag key={id ?? role} size="small" color="purple">
                {roleLabel(role, t, customRoleNames)}
              </Tag>
            ))}
          />
        ),
      }),
      columnHelper.accessor((row) => row.userId, {
        id: 'tfa',
        header: t('settings:users.tfa'),
        size: 120,
        cell: ({ getValue }) => {
          if (tfaQuery.isPending) return <Spinner className="size-4" />;
          const enabled = tfaByUserId.get(getValue());
          if (enabled === undefined) return <span className="text-grey-secondary">-</span>;
          return enabled ? (
            <Tag color="green">{t('settings:users.tfa.enabled')}</Tag>
          ) : (
            <Tag color="grey">{t('settings:users.tfa.disabled')}</Tag>
          );
        },
      }),
      columnHelper.accessor((row) => row.userId, {
        id: 'inbox_user_role',
        header: t('settings:users.inbox_user_role'),
        size: 200,
        cell: ({ getValue }) => {
          const inboxUsers = inboxUsersByUserId[getValue()];
          if (!inboxUsers) return null;

          return (
            <ul>
              {inboxUsers.map(([role, count]) => {
                return <li key={role}>{t(tKeyForInboxUserRole(role), { count })}</li>;
              })}
            </ul>
          );
        },
      }),
      ...(canRevokeUserAccess || canEditUser
        ? [
            columnHelper.display({
              id: 'actions',
              size: 50,
              cell: ({ cell }) => {
                const orgUser = cell.row.original;
                // Admins cannot change or revoke their own access
                if (orgUser.userId === user.actorIdentity.userId) return null;
                // Marble staff accounts are managed outside the organization's settings
                if (orgUser.roles.some(({ role }) => role === 'MARBLE_ADMIN')) return null;

                return (
                  <div className="flex gap-sm">
                    {canEditUser ? (
                      <div className="group-hover:text-grey-primary focus-within:text-grey-primary text-transparent">
                        <EditOrganizationUser
                          user={orgUser}
                          userRoles={userRoles}
                          entitlement={entitlements.userRoles}
                          roleLabels={customRoleNames}
                        />
                      </div>
                    ) : null}
                    {canRevokeUserAccess ? (
                      <div className="group-hover:text-grey-primary focus-within:text-grey-primary text-transparent">
                        <RevokeAccess userId={orgUser.userId} />
                      </div>
                    ) : null}
                  </div>
                );
              },
            }),
          ]
        : []),
    ];
  }, [
    inboxUsersByUserId,
    customRoleNames,
    canRevokeUserAccess,
    canEditUser,
    t,
    user.actorIdentity.userId,
    userRoles,
    entitlements.userRoles,
    tfaByUserId,
    tfaQuery.isPending,
  ]);

  const table = useTable({
    data: orgUsers,
    columns,
    columnResizeMode: 'onChange',

    enableSorting: false,
  });

  return (
    <Page.Content width="readable">
      {customRolesError ? <CustomRolesLoadError /> : null}
      <SettingCard
        table={table}
        addButton={
          canCreateUser ? (
            <CreateUser orgId={user.organizationId} entitlement={entitlements.userRoles} userRoles={userRoles} />
          ) : null
        }
      />
      {canGrantUserAccess ? (
        <TenantUsersWithoutAccess userRoles={userRoles} entitlement={entitlements.userRoles} />
      ) : null}
    </Page.Content>
  );
}

const tenantUserColumnHelper = createColumnHelper<MarbleTableFeatures, TenantUser>();

// Users of the organization's tenant who have no access to this organization yet.
function TenantUsersWithoutAccess({
  userRoles,
  entitlement,
}: {
  userRoles: readonly UserRoleOption[];
  entitlement: FeatureAccessLevelDto;
}) {
  const { t } = useTranslation(['settings', 'common']);
  const usersQuery = useTenantUsersWithoutAccessQuery();

  const columns = useMemo(
    () => [
      tenantUserColumnHelper.accessor((row) => `${row.firstName} ${row.lastName}`, {
        id: 'name',
        header: t('settings:users.name'),
        size: 150,
      }),
      tenantUserColumnHelper.accessor((row) => row.email, {
        id: 'email',
        header: t('settings:users.email'),
        size: 200,
        cell: ({ getValue }) => <div className="overflow-hidden text-ellipsis">{getValue()}</div>,
      }),
      tenantUserColumnHelper.display({
        id: 'actions',
        size: 120,
        cell: ({ cell }) => (
          <GrantAccess userId={cell.row.original.userId} userRoles={userRoles} entitlement={entitlement} />
        ),
      }),
    ],
    [t, userRoles, entitlement],
  );

  const table = useTable({
    data: usersQuery.data ?? [],
    columns,
    columnResizeMode: 'onChange',
    enableSorting: false,
  });

  if (usersQuery.isError && !usersQuery.data) {
    return (
      <SettingCard title={t('settings:users.tenant_users_without_access')}>
        <div className="flex flex-col items-start gap-sm">
          <p role="alert" className="text-s text-grey-secondary">
            {t('common:generic_fetch_data_error')}
          </p>
          <Button type="button" variant="secondary" onClick={() => void usersQuery.refetch()}>
            {t('common:retry')}
          </Button>
        </div>
      </SettingCard>
    );
  }

  // Most tenants hold a single organization: only show the section when there is someone to add.
  if (!usersQuery.data || usersQuery.data.length === 0) return null;

  return <SettingCard title={t('settings:users.tenant_users_without_access')} table={table} />;
}

const tKeyForInboxUserRole = (role: string) => {
  switch (role) {
    case 'admin':
      return 'settings:users.inbox_user_role.admin_count';
    case 'member':
      return 'settings:users.inbox_user_role.member_count';
    default:
      return 'settings:users.inbox_user_role.unknown';
  }
};
