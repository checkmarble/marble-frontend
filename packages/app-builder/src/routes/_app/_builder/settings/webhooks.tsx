import { Callout, Page } from '@app-builder/components';
import { Nudge } from '@app-builder/components/Nudge';
import { SettingCard } from '@app-builder/components/Settings/settingCard';
import { CreateWebhook } from '@app-builder/components/Settings/Webhooks/CreateWebhook';
import { EventTypes } from '@app-builder/components/Webhooks/EventTypes';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { type Webhook } from '@app-builder/models/webhook';
import { listWebhooks } from '@app-builder/server/webhooks';
import { webhooksSetupDocHref } from '@app-builder/services/documentation-href';
import { isEntitled } from '@app-builder/services/entitlements';
import { canCreateWebhook, canReadWebhooks } from '@app-builder/services/permissions';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { createColumnHelper } from '@tanstack/react-table';
import { useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { MarbleTableFeatures } from 'ui-design-system';
import { Button, Card, CtaV2ClassName, Typo, useTable } from 'ui-design-system';
import { ExternalLink } from 'ui-design-system/src/ExternalLink/ExternalLink';
import { Icon } from 'ui-icons';

const webhooksLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function webhooksLoader({ context }) {
    const { api, user, entitlements } = context;

    if (!canReadWebhooks(user)) throw redirect({ to: '/app-router' });

    let webhooks: Webhook[] = [];
    let webhooksError = false;

    try {
      webhooks = await listWebhooks(api);
    } catch {
      webhooksError = true;
    }

    return {
      webhooks,
      webhooksError,
      canCreateWebhook: !webhooksError && canCreateWebhook(user),
      webhooksEntitlement: entitlements.webhooks,
    };
  });

export const Route = createFileRoute('/_app/_builder/settings/webhooks')({
  loader: () => webhooksLoader(),
  component: Webhooks,
});

const columnHelper = createColumnHelper<MarbleTableFeatures, Webhook>();

function Webhooks() {
  const { t } = useTranslation(['settings']);
  const { webhooks, webhooksError, canCreateWebhook, webhooksEntitlement } = Route.useLoaderData();

  const columns = useMemo(() => {
    return [
      columnHelper.accessor((row) => row.url, {
        id: 'url',
        header: t('settings:webhooks.url'),
        size: 200,
      }),
      columnHelper.accessor((row) => row.eventTypes, {
        id: 'eventTypes',
        header: t('settings:webhooks.event_types'),
        size: 200,
        cell: ({ getValue }) => {
          const eventTypes = getValue();
          if (eventTypes.length === 0) {
            return <span className="text-grey-disabled text-s">{t('settings:webhooks.event_types.placeholder')}</span>;
          }
          return <EventTypes eventTypes={eventTypes} />;
        },
      }),
    ];
  }, [t]);

  const table = useTable({
    data: webhooks,
    columns,
    columnResizeMode: 'onChange',

    enableSorting: false,
    rowLink: (webhook) => (
      <Link to="/settings/webhooks/$webhookId" params={{ webhookId: fromUUIDtoSUUID(webhook.id) }} />
    ),
  });

  const title = (
    <Typo variant="title2" className="flex flex-1 items-center gap-sm">
      {t('settings:webhooks')}
      {webhooksEntitlement !== 'allowed' && !isEntitled(webhooksEntitlement) ? (
        <Nudge content="" kind={webhooksEntitlement} className="size-5" />
      ) : null}
    </Typo>
  );

  if (webhooksError || !isEntitled(webhooksEntitlement)) {
    return (
      <>
        <Page.Content width="readable">
          <SettingCard
            title={title}
            table={table}
            addButton={
              <span className={CtaV2ClassName({ appearance: 'stroked', variant: 'primary' })} aria-disabled={true}>
                <Icon icon="plus" className="size-5" />
                {t('settings:webhooks.new_webhook')}
              </span>
            }
          >
            <Card className="flex flex-col items-center gap-md p-md">
              <Typo variant="title2" className="text-grey-primary">
                {t('settings:webhooks.configuration_error')}
              </Typo>
              <Callout variant="outlined">
                <p className="whitespace-pre-wrap">
                  <Trans
                    t={t}
                    i18nKey="settings:webhooks.convoy_error"
                    components={{
                      DocLink: <ExternalLink href={webhooksSetupDocHref} />,
                    }}
                  />
                </p>
              </Callout>
            </Card>
          </SettingCard>
        </Page.Content>
        <Outlet />
      </>
    );
  }

  return (
    <>
      <Page.Content width="readable">
        <SettingCard
          title={title}
          table={table}
          addButton={
            canCreateWebhook ? (
              <CreateWebhook webhooksEntitlement={webhooksEntitlement}>
                <Button variant="primary" appearance="stroked">
                  <Icon icon="plus" className="size-5" />
                  {t('settings:webhooks.new_webhook')}
                </Button>
              </CreateWebhook>
            ) : null
          }
        >
          <Callout variant="outlined">
            <p className="whitespace-pre-wrap">
              <Trans
                t={t}
                i18nKey="settings:webhooks.setup_documentation"
                components={{
                  DocLink: <ExternalLink href={webhooksSetupDocHref} />,
                }}
              />
            </p>
          </Callout>
        </SettingCard>
      </Page.Content>
      <Outlet />
    </>
  );
}
