import { CalloutV2, Page } from '@app-builder/components';
import { dataI18n } from '@app-builder/components/Data/data-i18n';
import { ImportOrg } from '@app-builder/components/Data/ImportOrg';
import { SelectArchetype } from '@app-builder/components/Data/SelectArchetype';
import { CreateRelationsPanel } from '@app-builder/components/Data/SemanticTables/CreateTable/CreateRelationsPanel';
import { CreateTableDrawer } from '@app-builder/components/Data/SemanticTables/CreateTable/CreateTableDrawer';
import { adaptCreateTableValue } from '@app-builder/components/Data/SemanticTables/CreateTable/createTable-types';
import { dataModelFlowStyles, TableFlow } from '@app-builder/components/Data/SemanticTables/Flow/TableFlow';
import { DataPageHeader } from '@app-builder/components/Data/SemanticTables/Shared/DataPageHeader';
import { Spinner } from '@app-builder/components/Spinner';
import { useBuilderLayoutData } from '@app-builder/hooks/routes-layout-data';
import { useCreateTableMutation } from '@app-builder/queries/data/create-table';
import { useDataModel, useDataModelPermissions } from '@app-builder/services/data/data-model';
import { hasGraphExplorationEntitlement } from '@app-builder/services/entitlements';
import { ClientOnly, createFileRoute, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, MenuCommand, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';

export const Route = createFileRoute('/_app/_builder/data/list')({
  component: DataList,
  head: () => ({
    links: [{ rel: 'stylesheet', href: dataModelFlowStyles }],
  }),
});

function DataList() {
  const { t } = useTranslation(dataI18n);
  const dataModel = useDataModel();
  const showGraph = hasGraphExplorationEntitlement(useBuilderLayoutData().entitlements);
  const router = useRouter();
  const createTableMutation = useCreateTableMutation();
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const [isCreateRelationsOpen, setIsCreateRelationsOpen] = useState(false);
  const isEmpty = dataModel.length === 0;

  const handleOpenCreateDrawer = () => setIsCreateDrawerOpen(true);
  const handleCreateRelations = () => setIsCreateRelationsOpen(true);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <Page.Content width="fluid" className="min-h-0 flex-1">
        {isEmpty ? (
          <EmptyHeader onCreateTable={handleOpenCreateDrawer} />
        ) : (
          <DataPageHeader
            handleOpenCreateDrawer={handleOpenCreateDrawer}
            handleCreateRelations={handleCreateRelations}
          />
        )}
        <CalloutV2>{t('data:callout')}</CalloutV2>

        {isEmpty ? (
          <DataListEmptyState onCreateTable={handleOpenCreateDrawer} />
        ) : (
          <div className="flex h-[min(600px,75vh)] w-full min-h-[min(600px,75vh)] flex-1 flex-col">
            <ClientOnly
              fallback={
                <div className="flex size-full items-center justify-center">
                  <Spinner className="size-8" />
                </div>
              }
            >
              <TableFlow dataModel={dataModel} />
            </ClientOnly>
          </div>
        )}
      </Page.Content>

      <CreateTableDrawer
        open={isCreateDrawerOpen}
        onClose={() => setIsCreateDrawerOpen(false)}
        onSave={async (values) => {
          try {
            await createTableMutation.mutateAsync(adaptCreateTableValue(values));
            setIsCreateDrawerOpen(false);
            router.invalidate();
            return true;
          } catch {
            return false;
          }
        }}
      />
      {showGraph ? (
        <CreateRelationsPanel open={isCreateRelationsOpen} onClose={() => setIsCreateRelationsOpen(false)} />
      ) : null}
    </div>
  );
}

function EmptyHeader({ onCreateTable }: { onCreateTable: () => void }) {
  const { t } = useTranslation(['navigation', 'data']);
  const { canCreateDataModelTable, canImportOrg } = useDataModelPermissions();

  return (
    <>
      <div className="flex gap-md">
        <Typo variant="title1" className="flex-1">
          {t('data:data-model')}
        </Typo>
        {canImportOrg || canCreateDataModelTable ? (
          <MenuCommand.Menu>
            <MenuCommand.Trigger>
              <Button type="button" size="medium">
                {t('data:empty_state.create_table.title')}
                <Icon icon="plus" className=" size-4" />
              </Button>
            </MenuCommand.Trigger>
            <MenuCommand.Content>
              <MenuCommand.List>
                {canImportOrg ? (
                  <MenuCommand.Item>
                    <ImportOrg>
                      <div className="flex items-center gap-sm cursor-pointer">
                        <Icon icon="upload" className="size-4" />
                        {t('data:create_new_table.from_file')}
                      </div>
                    </ImportOrg>
                  </MenuCommand.Item>
                ) : null}
                {canCreateDataModelTable ? (
                  <MenuCommand.Item>
                    <button className="flex items-center gap-sm" onClick={onCreateTable}>
                      <Icon icon="edit" className="size-4" />
                      {t('data:create_new_table.manually')}
                    </button>
                  </MenuCommand.Item>
                ) : null}
              </MenuCommand.List>
            </MenuCommand.Content>
          </MenuCommand.Menu>
        ) : null}
      </div>
    </>
  );
}

function DataListEmptyState({ onCreateTable }: { onCreateTable: () => void }) {
  const { t } = useTranslation(dataI18n);
  const { canApplyArchetype, canImportOrg, canCreateDataModelTable } = useDataModelPermissions();
  const hasAnyAction = canApplyArchetype || canImportOrg || canCreateDataModelTable;

  return (
    <section className="px-lg py-2xl grid gap-md">
      <div className="grid py-xl w-full place-items-center gap-lg">
        <header className="text-center">
          <p className="font-semibold">{t('data:empty_state.title')}</p>
          <p className="text-sm text-grey-secondary">
            {hasAnyAction ? t('data:empty_state.description') : t('data:empty_state.no_permission_description')}
          </p>
        </header>
        {hasAnyAction ? (
          <div className="grid grid-cols-3 gap-sm">
            {canApplyArchetype ? (
              <SelectArchetype>
                <Button type="button" appearance="stroked" size="medium" className="w-full justify-center">
                  <span>{t('data:empty_state.select_archetype.title')}</span>
                  <Icon icon="category" className="size-4" />
                </Button>
              </SelectArchetype>
            ) : null}
            {canImportOrg ? (
              <ImportOrg>
                <Button type="button" appearance="stroked" size="medium" className="w-full justify-center">
                  <span>{t('data:empty_state.import_org.title')}</span>
                  <Icon icon="upload" className="size-4" />
                </Button>
              </ImportOrg>
            ) : null}
            {canCreateDataModelTable ? (
              <Button
                type="button"
                appearance="stroked"
                size="medium"
                className="w-full justify-center"
                onClick={onCreateTable}
              >
                {t('data:empty_state.create_table.title')}
                <Icon icon="plus" className=" size-4" />
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
