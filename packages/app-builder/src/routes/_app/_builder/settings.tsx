import { Page } from '@app-builder/components';
import { type BreadCrumbProps } from '@app-builder/components/Breadcrumbs';
import { pageLayoutGutter } from '@app-builder/components/Page/page-layout';
import { SettingsNavigationTabs } from '@app-builder/components/Settings/Navigation/Tabs';
import { appConfigMiddleware } from '@app-builder/middlewares/app-config-middleware';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { isAnalyst } from '@app-builder/models/user';
import { listInboxes } from '@app-builder/server/inboxes';
import { getSettingsAccess } from '@app-builder/services/settings-access';
import { createFileRoute, Link, Outlet, redirect, useMatches } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { useTranslation } from 'react-i18next';
import { cn } from 'ui-design-system';

const settingsLoader = createServerFn()
  .middleware([authMiddleware, appConfigMiddleware])
  .handler(async function settingsLoader({ context }) {
    const { user, entitlements } = context;
    const appConfig = context.appConfig;

    if (isAnalyst(user)) {
      throw redirect({ to: '/cases' });
    }

    const inboxes = await listInboxes(context.api);
    const sections = getSettingsAccess(user, entitlements, appConfig, inboxes);
    if (appConfig.isManagedMarble) sections.screening_providers.settings = []; // not in SaaS

    return { sections, entitlements };
  });

export const Route = createFileRoute('/_app/_builder/settings')({
  staticData: {
    BreadCrumbs: [
      ({ isLast }: BreadCrumbProps) => {
        const { t } = useTranslation(['settings']);
        return (
          <Link
            to="/settings/api-keys"
            className={cn('text-s flex items-center font-bold transition-colors', {
              'text-grey-secondary hover:text-grey-primary': !isLast,
            })}
          >
            {t('settings:api')}
          </Link>
        );
      },
    ],
  },
  loader: () => settingsLoader(),
  component: Settings,
});

function Settings() {
  const { sections } = Route.useLoaderData();
  const matches = useMatches();
  const hideTabs = matches.some((m) => (m.staticData as { hideTabs?: boolean })?.hideTabs);

  return (
    <Page.Main>
      {hideTabs ? null : (
        <div className={cn(pageLayoutGutter.paddingX, pageLayoutGutter.paddingTop, 'pb-0')}>
          <SettingsNavigationTabs sections={sections} />
        </div>
      )}
      <Outlet />
    </Page.Main>
  );
}
