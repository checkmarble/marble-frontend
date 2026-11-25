import { AnalyticsPage } from '@app-builder/components/Cases/Analytics/AnalyticsPage';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { listInboxes } from '@app-builder/server/inboxes';
import { listUsers } from '@app-builder/server/organization';
import { hasAnalyticsEntitlement } from '@app-builder/services/entitlements';
import { canAccessInboxesSettings, canListUsers } from '@app-builder/services/permissions';
import { createFileRoute } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

const casesAnalyticsLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function casesAnalyticsLoader({ context }) {
    const { api, user, entitlements } = context;
    const [inboxes, users] = await Promise.all([
      listInboxes(api),
      canListUsers(user) ? listUsers(api, user.organizationId) : [],
    ]);

    const canViewAdminSections = canAccessInboxesSettings(user, inboxes);
    if (!canViewAdminSections) {
      throw new Response(null, { status: 403 });
    }

    return {
      inboxes,
      users,
      hasAnalyticsEntitlement: hasAnalyticsEntitlement(entitlements),
    };
  });

export const Route = createFileRoute('/_app/_builder/cases/analytics')({
  loader: () => casesAnalyticsLoader(),
  component: CasesAnalytics,
});

function CasesAnalytics() {
  const { inboxes, users, hasAnalyticsEntitlement } = Route.useLoaderData();
  return <AnalyticsPage inboxes={inboxes} users={users} hasAnalyticsEntitlement={hasAnalyticsEntitlement} />;
}
