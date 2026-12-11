import { Page } from '@app-builder/components';
import { InboxPanel, type InboxPanelTarget } from '@app-builder/components/Settings/Inboxes/InboxPanel';
import { UpdateOrganizationSettings } from '@app-builder/components/Settings/Organization/UpdateOrganization';
import { SettingCard } from '@app-builder/components/Settings/settingCard';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { type InboxWithCasesCount, tKeyForInboxUserRole } from '@app-builder/models/inbox';
import { listInboxesMetadata, listInboxesWithCaseCount } from '@app-builder/server/inboxes';
import { getCurrentOrganization } from '@app-builder/server/organization';
import { getEntitledInboxUserRoles, hasAutoAssignmentEntitlement } from '@app-builder/services/entitlements';
import {
  canAccessInboxesSettings,
  canCreateInbox,
  canDeleteInbox,
  canEditInbox,
  canUpdateOrganization,
} from '@app-builder/services/permissions';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { createColumnHelper } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as R from 'remeda';
import type { MarbleTableFeatures } from 'ui-design-system';
import { Button, useTable } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { z } from 'zod/v4';

const inboxesLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function inboxesLoader({ context }) {
    const { api, entitlements, user } = context;

    const [allInboxes, escalationInboxes, currentOrganization] = await Promise.all([
      listInboxesWithCaseCount(api),
      listInboxesMetadata(api),
      getCurrentOrganization(api, user.organizationId),
    ]);

    const inboxes = allInboxes.filter((inbox) => canEditInbox(user, inbox));
    if (!canAccessInboxesSettings(user, allInboxes)) {
      throw redirect({ to: '/app-router' });
    }

    return {
      inboxes,
      editableInboxIds: inboxes.filter((inbox) => canEditInbox(user, inbox)).map((inbox) => inbox.id),
      escalationInboxes,
      hasAutoAssignmentEntitlement: hasAutoAssignmentEntitlement(entitlements),
      canDeleteInbox: canDeleteInbox(user),
      inboxUserRoles: getEntitledInboxUserRoles(entitlements),
      userRolesEntitlement: entitlements.userRoles,
      canCreateInbox: canCreateInbox(user),
      canUpdateOrganization: canUpdateOrganization(user),
      organizationId: currentOrganization.id,
      autoAssignQueueLimit: currentOrganization.autoAssignQueueLimit ?? 0,
    };
  });

export const Route = createFileRoute('/_app/_builder/settings/inboxes')({
  validateSearch: z.object({ inboxId: z.string().optional() }),
  loader: () => inboxesLoader(),
  component: CaseManagerSettings,
});

const inboxColumnHelper = createColumnHelper<MarbleTableFeatures, InboxWithCasesCount>();

function CaseManagerSettings() {
  const { t } = useTranslation(['common', 'settings']);
  const {
    inboxes,
    editableInboxIds,
    escalationInboxes,
    hasAutoAssignmentEntitlement,
    canDeleteInbox,
    inboxUserRoles,
    userRolesEntitlement,
    canCreateInbox,
    canUpdateOrganization,
    organizationId,
    autoAssignQueueLimit,
  } = Route.useLoaderData();
  const { inboxId: shortInboxId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [isCreatingInbox, setIsCreatingInbox] = useState(false);

  const editedInbox = shortInboxId
    ? inboxes.find((inbox) => fromUUIDtoSUUID(inbox.id) === shortInboxId && editableInboxIds.includes(inbox.id))
    : undefined;
  const inboxPanelTarget: InboxPanelTarget | null = isCreatingInbox
    ? { mode: 'create' }
    : editedInbox
      ? { mode: 'edit', inboxId: editedInbox.id }
      : null;

  const openEditPanel = (inboxId: string) => {
    setIsCreatingInbox(false);
    navigate({ search: { inboxId: fromUUIDtoSUUID(inboxId) }, resetScroll: false });
  };
  const closePanel = () => {
    setIsCreatingInbox(false);
    if (shortInboxId) navigate({ search: {}, resetScroll: false });
  };

  const inboxColumns = useMemo(() => {
    return [
      inboxColumnHelper.accessor((row) => row.name, {
        id: 'name',
        header: t('settings:inboxes.name'),
        size: 100,
      }),
      inboxColumnHelper.accessor((row) => row.users, {
        id: 'users',
        header: t('settings:inboxes.users'),
        size: 200,
        cell: ({ getValue }) => {
          const users = getValue();
          if (!users) return null;

          return R.pipe(
            users,
            R.groupBy((u) => u.role),
            R.entries(),
            R.map(([role, users]) => {
              return t(tKeyForInboxUserRole(role), { count: users.length });
            }),
            R.join(', '),
          );
        },
      }),
      inboxColumnHelper.accessor((row) => row.casesCount, {
        id: 'cases',
        header: t('settings:inboxes.cases'),
        size: 100,
      }),
      inboxColumnHelper.accessor((row) => row.hasCases, {
        id: 'hasCases',
        header: t('settings:inboxes.hasCases'),
        size: 100,
        cell: ({ getValue }) => {
          return getValue() ? <Icon icon="tick" className="size-4" /> : <Icon icon="x" className="size-4" />;
        },
      }),
    ];
  }, [t]);

  const inboxTable = useTable({
    data: inboxes,
    columns: inboxColumns,
    columnResizeMode: 'onChange',

    enableSorting: false,
  });

  return (
    <Page.Content width="readable">
      <SettingCard
        title={t('settings:inboxes')}
        table={inboxTable}
        onRowClick={(inbox) => openEditPanel(inbox.id)}
        isRowClickable={(inbox) => editableInboxIds.includes(inbox.id)}
        additionalButtons={
          canUpdateOrganization ? (
            <UpdateOrganizationSettings
              hasAutoAssignmentEntitlement={hasAutoAssignmentEntitlement}
              organizationId={organizationId}
              autoAssignQueueLimit={autoAssignQueueLimit}
            />
          ) : null
        }
        addButton={
          canCreateInbox ? (
            <Button
              className="whitespace-nowrap"
              variant="primary"
              appearance="stroked"
              onClick={() => setIsCreatingInbox(true)}
            >
              <Icon icon="new-inbox" className="size-5 shrink-0" />
              {t('settings:inboxes.new_inbox.create')}
            </Button>
          ) : null
        }
      />
      <InboxPanel
        target={inboxPanelTarget}
        onClose={closePanel}
        onInboxCreated={openEditPanel}
        inboxes={inboxes}
        escalationInboxes={escalationInboxes}
        hasAutoAssignmentEntitlement={hasAutoAssignmentEntitlement}
        canDeleteInbox={canDeleteInbox}
        inboxUserRoles={inboxUserRoles}
        userRolesEntitlement={userRolesEntitlement}
      />
    </Page.Content>
  );
}
