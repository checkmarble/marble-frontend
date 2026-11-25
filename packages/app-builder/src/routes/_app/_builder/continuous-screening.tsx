import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { hasContinuousScreeningEntitlement } from '@app-builder/services/entitlements';
import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

const continuousScreeningLayoutLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function continuousScreeningLayout({ context }) {
    const { entitlements } = context;

    if (!hasContinuousScreeningEntitlement(entitlements)) {
      throw redirect({ to: '/app-router' });
    }

    return null;
  });

export const Route = createFileRoute('/_app/_builder/continuous-screening')({
  loader: () => continuousScreeningLayoutLoader(),
  component: () => <Outlet />,
});
