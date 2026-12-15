import { navigationI18n, OrganizationSwitcher, SidebarLink } from '@app-builder/components';
import { HeaderLogo } from '@app-builder/components/HeaderLogo';
import { LeftSidebar } from '@app-builder/components/Layout/LeftSidebar';
import { Nudge } from '@app-builder/components/Nudge';
import { OrganizationChangeProvider } from '@app-builder/components/OrganizationChange';
import { UnavailableBanner } from '@app-builder/components/Settings/UnavailableBanner';
import { VersionUpdateModalContainer } from '@app-builder/components/VersionUpdate';
import { useRefreshToken } from '@app-builder/hooks/useRefreshToken';
import { appConfigMiddleware } from '@app-builder/middlewares/app-config-middleware';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { getOrganizationFeatureFlags } from '@app-builder/server/feature-flags';
import { listInboxes } from '@app-builder/server/inboxes';
import { getCurrentOrganization, listMyOrganizations, listTags, listUsers } from '@app-builder/server/organization';
import { hasAutoAssignmentEntitlement } from '@app-builder/services/entitlements';
import { FeatureFlagsContextProvider } from '@app-builder/services/feature-flags';
import { getNavigationAccess } from '@app-builder/services/navigation-access';
import { OrganizationDetailsContextProvider } from '@app-builder/services/organization/organization-detail';
import { OrganizationObjectTagsContextProvider } from '@app-builder/services/organization/organization-object-tags';
import { OrganizationTagsContextProvider } from '@app-builder/services/organization/organization-tags';
import { OrganizationUsersContextProvider } from '@app-builder/services/organization/organization-users';
import { canListUsers, canReadTags } from '@app-builder/services/permissions';
import { useSegmentIdentification } from '@app-builder/services/segment';
import { useSentryIdentification, useSentryReplay } from '@app-builder/services/sentry';
import { getSettingsAccess } from '@app-builder/services/settings-access';
import { ClientOnly, createFileRoute, Outlet } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { type Namespace } from 'i18next';
import { type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { match, P } from 'ts-pattern';
import { cn } from 'ui-design-system';
import { Icon } from 'ui-icons';

const appBuilderLayoutLoader = createServerFn({ method: 'GET' })
  .middleware([authMiddleware, appConfigMiddleware])
  .handler(async function appBuilderLayout({ context }) {
    const { api, user, entitlements, provider } = context;
    const [organizationDetail, organizations, orgUsers, orgTags, orgObjectTags, inboxes, featureFlags] =
      await Promise.all([
        getCurrentOrganization(api, user.organizationId),
        listMyOrganizations(api),
        canListUsers(user) ? listUsers(api, user.organizationId) : [],
        canReadTags(user) ? listTags(api) : [],
        canReadTags(user) ? listTags(api, { target: 'object' }) : [],
        listInboxes(api),
        getOrganizationFeatureFlags(api),
      ]);

    const settingsSections = getSettingsAccess(user, entitlements, context.appConfig, inboxes, featureFlags);
    const firstSetting = Object.values(settingsSections).find((s) => s.settings.length > 0)?.settings[0];
    return {
      user,
      orgUsers,
      organization: organizationDetail,
      organizations,
      orgTags,
      orgObjectTags,
      featureFlags,
      navigation: {
        ...getNavigationAccess(user, entitlements),
        settings:
          user.sections.settings && firstSetting !== undefined
            ? { isAvailable: true as const, to: firstSetting.to }
            : { isAvailable: false as const },
      },
      entitlements,
      authProviders: context.appConfig.auth.providers,
      authProvider: provider,
      sentryReplayEnabled: organizationDetail.sentryReplayEnabled,
    };
  });

export const Route = createFileRoute('/_app/_builder')({
  loader: () => appBuilderLayoutLoader(),
  component: Builder,
});

const i18n: Namespace = ['common', ...navigationI18n];

const TokenRefresher = () => {
  useRefreshToken();
  return null;
};

const SIDEBAR_NUDGE_CLASS = cn(
  'absolute top-sm end-sm translate-x-[50%] -translate-y-[50%] rounded-full size-2.5',
  'group-sidebar-open:static group-sidebar-open:translate-x-0 group-sidebar-open:translate-y-0',
  'group-sidebar-open:rounded-sm group-sidebar-open:size-6',
  'transition-all delay-400 group-sidebar-open:delay-200 motion-reduce:delay-0 motion-reduce:duration-0',
);
const SIDEBAR_NUDGE_ICON_CLASS = 'size-2.5 group-sidebar-open:size-3';

function SidebarNudge(props: Omit<ComponentProps<typeof Nudge>, 'className' | 'iconClass'>) {
  return <Nudge {...props} className={SIDEBAR_NUDGE_CLASS} iconClass={SIDEBAR_NUDGE_ICON_CLASS} />;
}

function Builder() {
  const {
    user,
    orgUsers,
    organization,
    organizations,
    orgTags,
    orgObjectTags,
    featureFlags,
    entitlements,
    navigation,
    authProvider,
    sentryReplayEnabled,
  } = Route.useLoaderData();
  useSegmentIdentification(user);
  useSentryIdentification(user);
  useSentryReplay(sentryReplayEnabled);
  const { t } = useTranslation(i18n);

  return (
    <>
      <ClientOnly>{authProvider === 'firebase' ? <TokenRefresher /> : null}</ClientOnly>
      <ClientOnly>
        <VersionUpdateModalContainer />
      </ClientOnly>
      <OrganizationChangeProvider
        currentOrganizationId={organization.id}
        currentOrganization={organization}
        organizations={organizations}
        currentUserEmail={user.actorIdentity.email}
        authProvider={authProvider}
      >
        <OrganizationDetailsContextProvider org={organization} currentUser={user} organizations={organizations}>
          <FeatureFlagsContextProvider flags={featureFlags}>
            <OrganizationUsersContextProvider orgUsers={orgUsers}>
              <OrganizationTagsContextProvider orgTags={orgTags}>
                <OrganizationObjectTagsContextProvider tags={orgObjectTags}>
                  <div className="flex min-h-screen flex-col">
                    {/* <DatasetFreshnessBanner /> */}
                    <div className="relative flex min-h-0 flex-1">
                      <LeftSidebar>
                        <div className="h-24 px-xs pt-md">
                          <HeaderLogo />
                        </div>
                        <nav className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden p-sm">
                          <ul className="flex w-full min-w-0 flex-col gap-sm">
                            {/* Organization Switcher */}
                            {organizations.length > 1 && (
                              <li>
                                <OrganizationSwitcher />
                              </li>
                            )}
                            {/* Detection - flat link (tabs are inside the page) */}
                            {navigation.detection && (
                              <li>
                                <SidebarLink
                                  labelTKey="navigation:detection"
                                  to="/detection"
                                  Icon={(props) => <Icon icon="scenarios" {...props} />}
                                />
                              </li>
                            )}
                            {/* User Scoring */}
                            {navigation.userScoring && (
                              <li>
                                {match(entitlements.userScoring)
                                  .with(P.union('allowed', 'test'), () => {
                                    return (
                                      <SidebarLink
                                        labelTKey="navigation:user_scoring"
                                        to="/user-scoring"
                                        Icon={(props) => <Icon icon="123" {...props} />}
                                      />
                                    );
                                  })
                                  .otherwise((value) => {
                                    return (
                                      <div className="text-grey-disabled relative flex gap-sm p-sm">
                                        <Icon icon="123" className="size-6 shrink-0" />
                                        <span className="text-s line-clamp-1 text-start font-medium opacity-0 transition-opacity group-sidebar-open:opacity-100 delay-400 group-sidebar-open:delay-200">
                                          {t('navigation:user_scoring')}
                                        </span>
                                        <SidebarNudge kind={value} content={t('navigation:user_scoring.nudge')} />
                                      </div>
                                    );
                                  })}
                              </li>
                            )}
                            {/* Monitoring (Continuous Screening) */}
                            {navigation.continuousScreening && (
                              <li>
                                {match(entitlements.continuousScreening)
                                  .with(P.union('allowed', 'test'), () => {
                                    return (
                                      <SidebarLink
                                        labelTKey="navigation:continuous_screening"
                                        to="/continuous-screening"
                                        Icon={(props) => <Icon icon="scan-eye" {...props} />}
                                      />
                                    );
                                  })
                                  .otherwise((value) => {
                                    return (
                                      <div className="text-grey-disabled relative flex gap-sm p-sm">
                                        <Icon icon="scan-eye" className="size-6 shrink-0" />
                                        <span className="text-s line-clamp-1 text-start font-medium opacity-0 transition-opacity group-sidebar-open:opacity-100 delay-400 group-sidebar-open:delay-200">
                                          {t('navigation:continuous_screening')}
                                        </span>
                                        <SidebarNudge
                                          kind={value}
                                          content={t('navigation:continuous_screening.nudge')}
                                        />
                                      </div>
                                    );
                                  })}
                              </li>
                            )}
                            {/* Investigations (Cases) */}
                            {navigation.cases && (
                              <li>
                                <SidebarLink
                                  labelTKey="navigation:case_manager"
                                  to="/cases"
                                  Icon={(props) => <Icon icon="case-manager" {...props} />}
                                />
                              </li>
                            )}
                            {/* Global Search (Screening Search) */}
                            {navigation.screeningSearch ? (
                              <li>
                                <SidebarLink
                                  labelTKey="navigation:screening_search"
                                  to="/screening-search"
                                  Icon={(props) => <Icon icon="search" {...props} />}
                                />
                              </li>
                            ) : null}
                            {/* Client detail */}
                            {navigation.clientDetail && (
                              <li>
                                <SidebarLink
                                  labelTKey="navigation:client_detail"
                                  to="/client-detail"
                                  Icon={(props) => <Icon icon="users" {...props} />}
                                />
                              </li>
                            )}
                          </ul>
                        </nav>
                        {/* Secondary Navigation - Bottom */}
                        <nav className="p-sm pb-md">
                          <ul className="flex w-full min-w-0 flex-col gap-sm">
                            {/* Your Data */}
                            {navigation.data && (
                              <li>
                                <SidebarLink
                                  labelTKey="navigation:data"
                                  to="/data"
                                  Icon={(props) => <Icon icon="harddrive" {...props} />}
                                />
                              </li>
                            )}
                            {/* Settings */}
                            {navigation.settings.isAvailable ? (
                              <li>
                                <SidebarLink
                                  labelTKey="navigation:settings"
                                  to={navigation.settings.to}
                                  Icon={(props) => <Icon icon="settings" {...props} />}
                                />
                              </li>
                            ) : null}
                            {/* My Account */}
                            <li>
                              <SidebarLink
                                labelTKey="navigation:my_account"
                                to="/account"
                                Icon={(props) => <Icon icon="user" {...props} />}
                              />
                            </li>
                          </ul>
                        </nav>
                      </LeftSidebar>

                      <Outlet />
                      {hasAutoAssignmentEntitlement(entitlements) ? <UnavailableBanner /> : null}
                    </div>
                  </div>
                </OrganizationObjectTagsContextProvider>
              </OrganizationTagsContextProvider>
            </OrganizationUsersContextProvider>
          </FeatureFlagsContextProvider>
        </OrganizationDetailsContextProvider>
      </OrganizationChangeProvider>
    </>
  );
}
