import { OverviewPage } from '@app-builder/components/Cases/Overview/OverviewPage';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { listInboxes, listInboxesMetadata } from '@app-builder/server/inboxes';
import {
  canAccessAllInboxes,
  canAccessInboxesSettings,
  canUpdateOrganization,
} from '@app-builder/services/permissions';
import { createFileRoute } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

const casesOverviewLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function casesOverviewLoader({ context }) {
    const { api, user, entitlements } = context;

    const [inboxes, allInboxesMetadata] = await Promise.all([listInboxes(api), listInboxesMetadata(api)]);
    const canViewAdminSections = canAccessInboxesSettings(user, inboxes);

    return {
      currentUserId: user.actorIdentity.userId,
      isGlobalAdmin: canAccessAllInboxes(user),
      canEditAiSettings: canUpdateOrganization(user),
      canViewAdminSections,
      allInboxesMetadata,
      entitlements: {
        autoAssignment: entitlements.autoAssignment,
        aiAssist: entitlements.caseAiAssist,
      },
    };
  });

export const Route = createFileRoute('/_app/_builder/cases/overview')({
  loader: () => casesOverviewLoader(),
  component: CasesOverview,
});

function CasesOverview() {
  const loaderData = Route.useLoaderData();
  return <OverviewPage {...loaderData} />;
}
