import { FilterItem, filterItemTriggerClassName } from '@app-builder/components/Filters/FilterPopover';
import { type DataModel, type DataModelField, type TableModel } from '@app-builder/models';
import { useFormatConstant } from '@app-builder/services/ast-node/formatConstant';
import { useOrganizationDetails } from '@app-builder/services/organization/organization-detail';
import { formatNumber, useFormatLanguage } from '@app-builder/utils/format';
import { useCallbackRef } from '@marble/shared';
import { useTranslation } from 'react-i18next';
import * as R from 'remeda';
import { cn, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';

import { CustomerKpiTiles } from '../CustomerKpis/CustomerKpiTiles';
import { type ColumnFilters, getNumberFilterScale } from './column-filters';
import { DataTableRender } from './DataTableRender';
import { DataModelExplorerContext, type DataModelExplorerState, getTabUniqValue } from './Provider';
import { type DataModelExplorerNavigationTab } from './types';

type DataModelExplorerProps = {
  caseId?: string;
  dataModel: DataModel;
};

const NO_FILTERS: ColumnFilters = {};

export function DataModelExplorer(props: DataModelExplorerProps) {
  const explorerContext = DataModelExplorerContext.useValue();
  const { currentUser } = useOrganizationDetails();

  const addTab = useCallbackRef((newTab: DataModelExplorerNavigationTab) => {
    if (!explorerContext.explorerState) return;

    const newTabUniqValue = getTabUniqValue(newTab);
    const existingTab = explorerContext.explorerState.tabs.find((tab) => getTabUniqValue(tab) === newTabUniqValue);

    explorerContext.setExplorerState({
      tabs: existingTab ? explorerContext.explorerState.tabs : [...explorerContext.explorerState.tabs, newTab],
      lastActiveTab: explorerContext.explorerState.currentTab,
      currentTab: existingTab ?? newTab,
    });
  });

  const closeTab = useCallbackRef((tab: DataModelExplorerNavigationTab) => {
    const nextState: Partial<DataModelExplorerState> = {};
    const tabIndex = tabs.indexOf(tab);

    if (tabIndex < 0) {
      return;
    }

    if (tab === currentTab) {
      const previousTab = lastActiveTab && lastActiveTab !== tab ? lastActiveTab : undefined;
      const nextTab = previousTab ?? tabs[tabIndex + 1] ?? tabs[tabIndex - 1];
      if (nextTab) {
        nextState.lastActiveTab = null;
        nextState.currentTab = nextTab;
      }
    }

    const nextTabsState = [...tabs.slice(0, tabIndex), ...tabs.slice(tabIndex + 1)];
    if (nextTabsState.length === 0) {
      explorerContext.setExplorerState(null);
    }

    nextState.tabs = nextTabsState;
    // A closed tab starts without filters if it is opened again.
    nextState.filtersByTab = R.omit(filtersByTab, [getTabUniqValue(tab)]);

    explorerContext.setExplorerState(nextState);
  });

  const removeOrigin = useCallbackRef(() => {
    if (!explorerContext.explorerState) return;
    const { currentTab, lastActiveTab, tabs } = explorerContext.explorerState;
    // Tabs are compared by reference (see closeTab), so every slot gets the same new object.
    const tab = { ...currentTab, origin: undefined };
    explorerContext.setExplorerState({
      tabs: tabs.map((t) => (t === currentTab ? tab : t)),
      currentTab: tab,
      lastActiveTab: lastActiveTab === currentTab ? tab : lastActiveTab,
    });
  });

  if (!explorerContext.explorerState) {
    return null;
  }

  const { currentTab, lastActiveTab, tabs, filtersByTab, client } = explorerContext.explorerState;
  const currentTabUniqValue = getTabUniqValue(currentTab);
  const currentTable = props.dataModel.find((table) => table.name === currentTab.targetTableName);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-md pt-md">
      {client ? <CustomerKpiTiles currentUser={currentUser} {...client} /> : null}
      <div className="flex flex-wrap items-center gap-sm">
        {tabs.map((tab) => {
          const targetTable = props.dataModel.find((table) => table.name === tab.targetTableName);
          return (
            <DataModelExplorerTab
              current={tab === currentTab}
              key={getTabUniqValue(tab)}
              label={targetTable?.alias || tab.targetTableName}
              onClick={() => {
                explorerContext.setExplorerState({
                  lastActiveTab: currentTab,
                  currentTab: tab,
                });
              }}
              onClose={() => {
                closeTab(tab);
              }}
            />
          );
        })}
      </div>
      {currentTab.origin && currentTable ? (
        <ExplorationOrigin origin={currentTab.origin} table={currentTable} onRemove={removeOrigin} />
      ) : null}
      <DataTableRender
        key={`${currentTabUniqValue}|${currentTab.origin?.label ?? ''}`}
        caseId={props.caseId}
        item={currentTab}
        filters={filtersByTab[currentTabUniqValue] ?? NO_FILTERS}
        onFiltersChange={(filters) =>
          explorerContext.setExplorerState({ filtersByTab: { ...filtersByTab, [currentTabUniqValue]: filters } })
        }
        dataModel={props.dataModel}
        navigateTo={addTab}
      />
    </div>
  );
}

function DataModelExplorerTab(props: { current: boolean; label: string; onClick: () => void; onClose: () => void }) {
  const { t } = useTranslation(['cases']);

  return (
    <Tag
      color={props.current ? 'purple' : 'grey'}
      className={cn('rounded-md font-medium', props.current && 'bg-purple-background dark:bg-transparent')}
    >
      <button type="button" aria-current={props.current ? 'true' : undefined} onClick={props.onClick}>
        {props.label}
      </button>
      {props.current ? (
        <button type="button" aria-label={t('cases:data_explorer.close_tab')} onClick={props.onClose}>
          <Icon icon="cross" className="size-3.5" />
        </button>
      ) : null}
    </Tag>
  );
}

function ExplorationOrigin({
  origin,
  table,
  onRemove,
}: {
  origin: NonNullable<DataModelExplorerNavigationTab['origin']>;
  table: TableModel;
  onRemove: () => void;
}) {
  const { t } = useTranslation(['filters']);
  const { formatValue, operatorName } = useFormatConstant();
  const language = useFormatLanguage();
  const { label } = origin;

  return (
    <div className="flex flex-row flex-wrap items-center gap-sm">
      <FilterItem.Root>
        <span className={cn(filterItemTriggerClassName, 'text-s font-semibold')}>{label}</span>
        <FilterItem.Clear type="button" aria-label={`${t('filters:clear_filters')}: ${label}`} onClick={onRemove} />
      </FilterItem.Root>
      {origin.conditions.map((condition, index) => {
        const field = table.fields.find((f) => f.name === condition.fieldName);
        return (
          <Tag key={index} color="grey" className="max-w-80">
            <span className="truncate">
              {field?.alias || condition.fieldName} {operatorName(condition.operator, true)}{' '}
              {field && typeof condition.value === 'number'
                ? formatConditionNumber(field, condition.value, language)
                : formatValue(condition.value)}
            </span>
          </Tag>
        );
      })}
    </div>
  );
}

/** Scaled like the column's cells, but unrounded: the chip states the filter that is applied. */
function formatConditionNumber(field: DataModelField, value: number, language: string) {
  const options = { language, maximumFractionDigits: 20 };
  if (field.semanticType === 'percentage') return formatNumber(value, { ...options, style: 'percent' });
  const scale = getNumberFilterScale(field);
  return formatNumber(scale ? value / scale : value, options);
}
