import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { getFirstDetectionPage } from '@app-builder/services/navigation-access';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

const detectionIndexLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function detectionIndexLoader({ context }) {
    const firstPage = getFirstDetectionPage(context.user, context.entitlements);
    throw redirect({ to: firstPage ?? '/app-router' });
  });

export const Route = createFileRoute('/_app/_builder/detection/')({
  loader: () => detectionIndexLoader(),
});
