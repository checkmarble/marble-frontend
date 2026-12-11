import { Callout, CopyToClipboardButton, Page } from '@app-builder/components';
import { CreateApiKey } from '@app-builder/components/Settings/ApiKey/CreateApiKey';
import { DeleteApiKey } from '@app-builder/components/Settings/ApiKey/DeleteApiKey';
import { SettingCard } from '@app-builder/components/Settings/settingCard';
import { authMiddleware } from '@app-builder/middlewares/auth-middleware';
import { type ApiKey, type CreatedApiKey } from '@app-builder/models/api-keys';
import { listApiKeys } from '@app-builder/server/api-keys';
import { useAuthSession } from '@app-builder/services/auth/auth-session.server';
import { tKeyForApiKeyRole } from '@app-builder/services/i18n/translation-keys/api-key';
import { canCreateApiKey, canDeleteApiKey, canReadApiKey, canReadDataModel } from '@app-builder/services/permissions';
import { downloadFile } from '@app-builder/utils/download-file';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { createColumnHelper } from '@tanstack/react-table';
import { type OpenApiSpec } from 'marble-api';
import { useMemo } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import type { MarbleTableFeatures } from 'ui-design-system';
import { Button, useTable } from 'ui-design-system';
import { Icon } from 'ui-icons';

const apiKeysLoader = createServerFn()
  .middleware([authMiddleware])
  .handler(async function apiKeysLoader({ context }) {
    const { api, user } = context;

    if (!canReadApiKey(user)) throw redirect({ to: '/app-router' });

    const [apiKeys, openapiV1] = await Promise.all([
      listApiKeys(api),
      canReadDataModel(user) ? api.getDataModelOpenApiOfVersion('v1') : null,
    ]);

    const authSession = await useAuthSession();
    const createdApiKey = authSession.data.createdApiKey;
    if (createdApiKey) {
      await authSession.update({ createdApiKey: undefined });
    }

    return {
      apiKeys,
      openapiV1,
      createdApiKey,
      canCreateApiKey: canCreateApiKey(user),
      canDeleteApiKey: canDeleteApiKey(user),
    };
  });

export const Route = createFileRoute('/_app/_builder/settings/api-keys')({
  loader: () => apiKeysLoader(),
  component: ApiKeys,
});

const apiKeyColumnHelper = createColumnHelper<MarbleTableFeatures, ApiKey>();

function ApiKeys() {
  const { t } = useTranslation(['common', 'settings', 'api']);
  const { apiKeys, openapiV1, createdApiKey, canCreateApiKey, canDeleteApiKey } = Route.useLoaderData();

  const apiKeyColumns = useMemo(() => {
    return [
      apiKeyColumnHelper.accessor((row) => row.prefix, {
        id: 'prefix',
        header: t('settings:api_keys.value'),
        size: 150,
        cell: ({ getValue }) => {
          return <span>{`${getValue()}*************`}</span>;
        },
      }),
      apiKeyColumnHelper.accessor((row) => row.description, {
        id: 'description',
        header: t('settings:api_keys.description'),
        size: 250,
      }),
      apiKeyColumnHelper.accessor((row) => row.roles, {
        id: 'role',
        header: t('settings:api_keys.role'),
        size: 150,
        cell: ({ getValue }) =>
          getValue()
            .map(({ role }) => t(tKeyForApiKeyRole(role)))
            .join(', '),
      }),
      apiKeyColumnHelper.display({
        id: 'actions',
        size: 300,
        cell: ({ cell }) => {
          if (!canDeleteApiKey) return null;
          return (
            <div className="flex justify-end opacity-0 group-hover:opacity-100 focus-within:opacity-100">
              <DeleteApiKey apiKey={cell.row.original} />
            </div>
          );
        },
      }),
    ];
  }, [canDeleteApiKey, t]);

  const apiKeyTable = useTable({
    data: apiKeys,
    columns: apiKeyColumns,
    columnResizeMode: 'onChange',
  });

  return (
    <Page.Content width="readable">
      {createdApiKey ? <CreatedAPIKey createdApiKey={createdApiKey} /> : null}

      <SettingCard
        title={t('settings:api_keys')}
        table={apiKeyTable}
        addButton={canCreateApiKey ? <CreateApiKey /> : null}
        additionalButtons={openapiV1 ? <DownloadOpenApiSpecButton openapiV1={openapiV1} /> : null}
      />
    </Page.Content>
  );
}

function DownloadOpenApiSpecButton({ openapiV1 }: { openapiV1: OpenApiSpec }) {
  const { t } = useTranslation(['common', 'api']);

  return (
    <Button
      variant="secondary"
      appearance="stroked"
      onClick={() => {
        try {
          const blob = new Blob([JSON.stringify(openapiV1)], {
            type: 'application/json;charset=utf-8,',
          });
          const url = URL.createObjectURL(blob);
          void downloadFile(url, 'openapi-v1.json');
        } catch (_error) {
          toast.error(t('common:errors.unknown'));
        }
      }}
    >
      <Icon icon="download" className="size-4" />
      {t('api:download_openapi_spec_v1')}
    </Button>
  );
}

function CreatedAPIKey({ createdApiKey }: { createdApiKey: CreatedApiKey }) {
  const { t } = useTranslation(['settings']);
  return (
    <Callout variant="outlined">
      <div className="flex flex-col gap-xs">
        <span className="font-bold">{t('settings:api_keys.new_api_key')}</span>
        <span>{t('settings:api_keys.copy_api_key')}</span>
        <CopyToClipboardButton toCopy={createdApiKey.key}>
          <span className="text-s line-clamp-1 font-semibold">{createdApiKey.key}</span>
        </CopyToClipboardButton>
      </div>
    </Callout>
  );
}
