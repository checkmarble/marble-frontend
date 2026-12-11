import { Page } from '@app-builder/components';
import { type BreadCrumbProps } from '@app-builder/components/Breadcrumbs';
import { pageLayoutGutter } from '@app-builder/components/Page/page-layout';
import { SettingsPageTitle } from '@app-builder/components/Settings/Navigation/PageTitle';
import { SettingsNavigationSidebar } from '@app-builder/components/Settings/Navigation/Sidebar';
import { appConfigMiddleware } from '@app-builder/middlewares/app-config-middleware';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { getOrganizationFeatureFlags } from '@app-builder/server/feature-flags';
import { listInboxes } from '@app-builder/server/inboxes';
import { getSettingsAccess } from '@app-builder/services/settings-access';
import { createFileRoute, Link, Outlet, useMatches } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { useTranslation } from 'react-i18next';
import { cn } from 'ui-design-system';

const settingsLoader = createServerFn()
  .middleware([authMiddleware, appConfigMiddleware])
  .handler(async function settingsLoader({ context }) {
    const { user, entitlements } = context;
    const appConfig = context.appConfig;

    const [inboxes, featureFlags] = await Promise.all([
      listInboxes(context.api),
      getOrganizationFeatureFlags(context.api),
    ]);
    const groups = getSettingsAccess(user, appConfig, inboxes, featureFlags);

    return { groups, entitlements };
  });

export const Route = createFileRoute('/_app/_builder/settings')({
  staticData: {
    BreadCrumbs: [
      ({ isLast }: BreadCrumbProps) => {
        const { t } = useTranslation(['navigation']);
        return (
          <Link
            to="/settings"
            className={cn('text-s flex items-center font-bold transition-colors', {
              'text-grey-secondary hover:text-grey-primary': !isLast,
            })}
          >
            {t('navigation:settings')}
          </Link>
        );
      },
    ],
  },
  loader: () => settingsLoader(),
  component: Settings,
});

function Settings() {
  const { groups } = Route.useLoaderData();
  const matches = useMatches();
  const hideNavigation = matches.some((m) => m.staticData.hideSettingsNavigation);

  return (
    <Page.Main>
      <div className="flex flex-1 flex-row">
        {hideNavigation ? null : (
          <aside
            className={cn(
              pageLayoutGutter.paddingTop,
              'border-grey-border sticky top-0 h-screen w-60 shrink-0 overflow-y-auto border-e px-md pb-md',
            )}
          >
            <SettingsNavigationSidebar groups={groups} />
          </aside>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {hideNavigation ? null : (
            <SettingsPageTitle groups={groups} className={cn(pageLayoutGutter.paddingX, pageLayoutGutter.paddingTop)} />
          )}
          <Outlet />
        </div>
      </div>
    </Page.Main>
  );
}
