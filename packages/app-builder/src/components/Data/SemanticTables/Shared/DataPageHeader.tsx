import { useBuilderLayoutData } from '@app-builder/hooks/routes-layout-data';
import { useExportOrgMutation } from '@app-builder/queries/data/export-org';
import { useDataModelPermissions } from '@app-builder/services/data/data-model';
import { hasGraphExplorationEntitlement } from '@app-builder/services/entitlements';
import { useTranslation } from 'react-i18next';
import { Button, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';

export function DataPageHeader({
  handleOpenCreateDrawer,
  handleCreateRelations,
}: {
  handleOpenCreateDrawer: () => void;
  handleCreateRelations: () => void;
}) {
  const { t } = useTranslation(['navigation', 'data']);
  const { canCreateDataModelTable, canExportOrg } = useDataModelPermissions();
  const showGraph = hasGraphExplorationEntitlement(useBuilderLayoutData().entitlements);
  const exportOrgMutation = useExportOrgMutation();

  return (
    <div className="flex items-center justify-between gap-md">
      <Typo variant="title1">{t('navigation:data')}</Typo>
      <div className="flex gap-sm">
        {canExportOrg ? (
          <Button
            variant="secondary"
            appearance="stroked"
            onClick={() => exportOrgMutation.mutate()}
            disabled={exportOrgMutation.isPending}
          >
            {exportOrgMutation.isPending ? (
              <Icon icon="spinner" className="size-5 animate-spin" />
            ) : (
              <Icon icon="download" className="size-5" />
            )}
            {t('data:export_org.button')}
          </Button>
        ) : null}
        {canCreateDataModelTable && showGraph ? (
          <Button variant="primary" appearance="stroked" onClick={handleCreateRelations}>
            <Icon icon="filters" className="size-5" />
            {t('data:create_relations.title')}
          </Button>
        ) : null}
        {canCreateDataModelTable ? (
          <Button variant="primary" onClick={handleOpenCreateDrawer}>
            <Icon icon="plus" className="size-5" />
            {t('data:create_table.title')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
