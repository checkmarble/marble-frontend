import { DataModel } from '@app-builder/models';
import { useTranslation } from 'react-i18next';
import { Panel } from 'ui-design-system';
import { DataModelExplorer } from '../DataModelExplorer/DataModelExplorer';
import { DataModelExplorerContext } from '../DataModelExplorer/Provider';

type DataExplorerPanelProps = {
  dataModel: DataModel;
  /** Case the exploration was opened from: annotations made in the panel are linked to it. */
  caseId?: string;
};

/** Open while the provider holds an exploration: `startNavigation` opens it, closing it ends the exploration. */
export function DataExplorerPanel({ dataModel, caseId }: DataExplorerPanelProps) {
  const { t } = useTranslation(['client360']);
  const { explorerState, setExplorerState } = DataModelExplorerContext.useValue();

  return (
    <Panel.Root
      open={explorerState !== null}
      onOpenChange={(open) => {
        if (!open) setExplorerState(null);
      }}
    >
      <Panel.Container className="max-w-[80vw]">
        {/* Bounded height: the table scrolls inside the panel, so its header stays visible. */}
        <Panel.Content className="h-screen min-h-0">
          <Panel.Header>{t('client360:client_detail.data_exploration.panel_title')}</Panel.Header>
          <div className="z-0 flex min-h-0 flex-1 flex-col">
            <DataModelExplorer caseId={caseId} dataModel={dataModel} />
          </div>
        </Panel.Content>
      </Panel.Container>
    </Panel.Root>
  );
}
