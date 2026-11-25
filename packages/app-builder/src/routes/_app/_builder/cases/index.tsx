import { MY_INBOX_ID } from '@app-builder/constants/inboxes';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { listInboxes } from '@app-builder/server/inboxes';
import { canAccessInboxesSettings } from '@app-builder/services/permissions';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

const casesIndexLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function casesIndexLoader({ context }) {
    const { user } = context;

    const inboxes = await listInboxes(context.api);
    if (canAccessInboxesSettings(user, inboxes)) {
      throw redirect({ to: '/cases/overview' });
    }

    throw redirect({ to: '/cases/inboxes/$inboxId', params: { inboxId: MY_INBOX_ID } });
  });

export const Route = createFileRoute('/_app/_builder/cases/')({
  loader: () => casesIndexLoader(),
});
