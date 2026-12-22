import { Page } from '@app-builder/components';
import { BreadCrumbLink, type BreadCrumbProps, BreadCrumbs } from '@app-builder/components/Breadcrumbs';
import { LanguagePicker } from '@app-builder/components/LanguagePicker';
import { BackendUsageTrackingSettings } from '@app-builder/components/Settings/BackendUsageTrackingSettings';
import { TwoFactorAuthSettings } from '@app-builder/components/Settings/TwoFactorAuth/TwoFactorAuthSettings';
import { UserAvailabilityStatus } from '@app-builder/components/Settings/UserAvailabilityStatus';
import { AppConfigContext } from '@app-builder/contexts/AppConfigContext';
import { type ThemePreference, useTheme } from '@app-builder/contexts/ThemeContext';
import { useBuilderLayoutData } from '@app-builder/hooks/routes-layout-data';
import { tKeyForUserRole } from '@app-builder/models/user';
import { logoutFn } from '@app-builder/server-fns/auth';
import { toggleProboPreferences, useProboBannerReady } from '@app-builder/services/consent/ProboCookieBanner';
import { hasAutoAssignmentEntitlement } from '@app-builder/services/entitlements';
import { segment } from '@app-builder/services/segment';
import { getFullName } from '@app-builder/services/user';
import { ClientOnly, createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useTranslation } from 'react-i18next';
import { Avatar, Button, Radio, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';

export const Route = createFileRoute('/_app/_builder/account')({
  staticData: {
    availableWithoutAccess: true,
    BreadCrumbs: [
      ({ isLast }: BreadCrumbProps) => {
        const { t } = useTranslation(['navigation']);
        return (
          <BreadCrumbLink to="/account" isLast={isLast}>
            <Icon icon="user" className="me-sm size-6" />
            {t('navigation:my_account')}
          </BreadCrumbLink>
        );
      },
    ],
  },
  component: AccountPage,
});

function AccountPage() {
  const { t } = useTranslation(['settings', 'navigation', 'account', 'common']);
  const { user: currentUser, organization, organizations, entitlements } = useBuilderLayoutData();
  const organizationName =
    organization?.name ?? organizations.find(({ id }) => id === currentUser.organizationId)?.name;
  const logout = useServerFn(logoutFn);

  const { themePreference, setThemePreference } = useTheme();
  const appConfig = AppConfigContext.useValue();
  const { versions } = appConfig;
  const isFirebaseAuth = appConfig.auth.providers.includes('firebase');
  const isProboBannerReady = useProboBannerReady();

  const { firstName, lastName, email } = currentUser.actorIdentity;
  const fullName = getFullName({ firstName, lastName });

  return (
    <>
      <Page.Main>
        <Page.Header className="justify-between">
          <BreadCrumbs />
          <Button
            variant="secondary"
            onClick={() => {
              void segment.reset();
              void logout({ data: {} });
            }}
          >
            {t('common:auth.logout')}
          </Button>
        </Page.Header>
        <Page.Container>
          <Page.Content width="fluid" centered>
            <div className="flex flex-col items-center gap-lg">
              <div className="flex flex-col items-center gap-md">
                <Avatar size="xl" firstName={firstName} lastName={lastName} />
                {fullName ? <p className="text-xl font-semibold tracking-tight">{fullName}</p> : null}
                <div className="flex items-center gap-sm">
                  {currentUser.roles.map((role) => (
                    <Tag key={role} color="purple">
                      {t(tKeyForUserRole(role))}
                    </Tag>
                  ))}
                  {organizationName ? <Tag color="grey">{organizationName}</Tag> : null}
                </div>
                {email ? (
                  <a href={`mailto:${email}`} className="text-s text-purple-primary font-medium underline">
                    {email}
                  </a>
                ) : null}
              </div>

              <div className="bg-surface-card border-grey-border flex flex-col gap-lg rounded-lg border p-md">
                <div className="flex w-[272px] flex-col gap-sm">
                  <label className="text-s">{t('account:language')}</label>
                  <LanguagePicker />
                </div>
                <div className="flex flex-col gap-sm">
                  <span className="text-s">{t('account:dark_mode')}</span>
                  <Radio.Root
                    value={themePreference}
                    onValueChange={(value) => setThemePreference(value as ThemePreference)}
                  >
                    <Radio.Item value="light">
                      <span className="text-s">{t('account:theme.light')}</span>
                    </Radio.Item>
                    <Radio.Item value="dark">
                      <span className="text-s">{t('account:theme.dark')}</span>
                    </Radio.Item>
                    <Radio.Item value="system">
                      <span className="text-s">{t('account:theme.system')}</span>
                    </Radio.Item>
                  </Radio.Root>
                </div>
                <UserAvailabilityStatus hasAutoAssignmentEntitlement={hasAutoAssignmentEntitlement(entitlements)} />
              </div>

              {isFirebaseAuth ? (
                <div className="w-full max-w-md">
                  <ClientOnly fallback={null}>
                    <TwoFactorAuthSettings />
                  </ClientOnly>
                </div>
              ) : null}

              <div className="text-grey-secondary flex items-center gap-md text-xs">
                <span className="flex items-center gap-xs">
                  <Icon icon="monitor" className="size-4" />
                  <span>{versions.appVersion}</span>
                </span>
                <span className="flex items-center gap-xs">
                  <Icon icon="dns" className="size-4" />
                  <span>{versions.apiVersion}</span>
                </span>
              </div>
            </div>
          </Page.Content>
        </Page.Container>
      </Page.Main>
      {/* Outside Page.Main (isolated) so it stays above the app-wide UnavailableBanner */}
      <div className="fixed bottom-md end-md z-30 flex flex-wrap justify-end gap-sm sm:bottom-lg sm:end-lg">
        <BackendUsageTrackingSettings />
        {isProboBannerReady ? (
          <Button type="button" variant="secondary" className="shadow-md" onClick={toggleProboPreferences}>
            <Icon icon="settings" className="size-4" />
            {t('account:cookie_settings')}
          </Button>
        ) : null}
      </div>
    </>
  );
}
