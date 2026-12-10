import { OrganizationChangeProvider } from '@app-builder/components/OrganizationChange';
import { Page } from '@app-builder/components/Page';
import { Spinner } from '@app-builder/components/Spinner';
import { AppConfigContext } from '@app-builder/contexts/AppConfigContext';
import {
  useOrganizationChange,
  useOrganizationChangeIfProvided,
} from '@app-builder/contexts/OrganizationChangeContext';
import { useOrganizationSwitchContextQuery } from '@app-builder/queries/auth/organization-switch-context';
import { logoutFn } from '@app-builder/server-fns/auth';
import { segment } from '@app-builder/services/segment';
import { useCanGoBack, useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { match, P } from 'ts-pattern';
import { Button, MenuCommand } from 'ui-design-system';
import { Icon } from 'ui-icons';

export function ForbiddenCard() {
  const { t } = useTranslation(['common']);
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const logout = useServerFn(logoutFn);

  return (
    <div className="bg-surface-card flex w-full max-w-md flex-col items-center gap-md rounded-2xl p-2xl shadow-md">
      <div className="bg-purple-background-light flex size-12 items-center justify-center rounded-full">
        <Icon icon="lock" className="text-purple-primary size-6" />
      </div>
      <div className="flex flex-col items-center gap-xs">
        <p className="text-grey-primary text-center text-m font-semibold">{t('common:errors.forbidden.title')}</p>
        <p className="text-grey-secondary text-center text-s">{t('common:errors.forbidden.subtitle')}</p>
      </div>
      {canGoBack ? (
        <Button variant="secondary" onClick={() => router.history.back()}>
          <Icon icon="arrow-left" className="size-4" />
          {t('common:go_back')}
        </Button>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-sm">
          <ChangeOrganizationButton />
          <Button
            variant="secondary"
            size="medium"
            onClick={() => {
              void segment.reset();
              void logout({ data: {} });
            }}
          >
            <Icon icon="logout" className="size-4" />
            {t('common:auth.logout')}
          </Button>
        </div>
      )}
    </div>
  );
}

// When the `_builder` layout fails to load (e.g. its loader gets a 403) or in the root and `/app-router`
// error boundaries, its switch provider isn't mounted: the card loads the organizations and mounts its own.
function ChangeOrganizationButton() {
  const layoutOrganizationChange = useOrganizationChangeIfProvided();
  // The switch provider needs the app config, which the root only provides when its loader succeeded.
  const appConfig = AppConfigContext.useValueIfProvided();
  const switchContextQuery = useOrganizationSwitchContextQuery(layoutOrganizationChange === null && appConfig !== null);

  if (layoutOrganizationChange) return <ChangeOrganizationMenu />;
  if (!appConfig) return null;

  return match(switchContextQuery)
    .with({ isPending: true }, () => <ChangeOrganizationLoading />)
    .with(
      { isSuccess: true, data: { organizations: P.when((organizations) => organizations.length > 1) } },
      ({ data }) => (
        <OrganizationChangeProvider
          currentOrganizationId={data.currentOrganizationId}
          currentOrganization={data.currentOrganization}
          organizations={data.organizations}
          currentUserEmail={data.currentUserEmail}
          authProvider={data.authProvider}
        >
          <ChangeOrganizationMenu />
        </OrganizationChangeProvider>
      ),
    )
    .otherwise(() => null);
}

function ChangeOrganizationLoading() {
  const { t } = useTranslation(['common']);

  return (
    <>
      <MenuCommand.SelectButton size="medium" disabled aria-busy>
        <span className="flex items-center gap-xs">
          <Spinner className="size-4" />
          {t('common:errors.forbidden.change_organization')}
        </span>
      </MenuCommand.SelectButton>
      <span className="text-s text-grey-secondary">{t('common:or')}</span>
    </>
  );
}

function ChangeOrganizationMenu() {
  const { t } = useTranslation(['common']);
  const { currentOrganizationId, organizations, changeOrganizationId, isSwitching } = useOrganizationChange();
  const [open, setOpen] = useState(false);

  const otherOrganizations = organizations.filter(({ id }) => id !== currentOrganizationId);
  if (otherOrganizations.length === 0) return null;

  return (
    <>
      <MenuCommand.Menu open={open && !isSwitching} onOpenChange={setOpen}>
        <MenuCommand.Trigger>
          <MenuCommand.SelectButton size="medium" disabled={isSwitching}>
            {t('common:errors.forbidden.change_organization')}
          </MenuCommand.SelectButton>
        </MenuCommand.Trigger>
        <MenuCommand.Content align="center" sideOffset={4}>
          {otherOrganizations.length > 10 ? <MenuCommand.Combobox /> : null}
          <MenuCommand.List>
            {otherOrganizations.map((organization) => (
              <MenuCommand.Item
                key={organization.id}
                className="cursor-pointer"
                value={organization.id}
                keywords={[organization.name]}
                onSelect={() => {
                  setOpen(false);
                  changeOrganizationId(organization.id);
                }}
              >
                <span className="inline-flex items-center gap-xs">
                  <span>{organization.name}</span>
                  {organization.environment === 'staging' ? (
                    <Icon icon="tool" className="size-5 p-2xs text-white bg-purple-primary rounded-full" />
                  ) : null}
                </span>
              </MenuCommand.Item>
            ))}
          </MenuCommand.List>
        </MenuCommand.Content>
      </MenuCommand.Menu>
      <span className="text-s text-grey-secondary">{t('common:or')}</span>
    </>
  );
}

export function ForbiddenPage() {
  return (
    <Page.Main className="items-center justify-center p-xl">
      <ForbiddenCard />
    </Page.Main>
  );
}
