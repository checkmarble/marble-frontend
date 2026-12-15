import { type AggregateExploration } from '@app-builder/models/aggregate-exploration';
import { createSimpleContext } from '@marble/shared';
import { type ReactNode, useCallback, useState } from 'react';
import * as R from 'remeda';

import { type ColumnFilters } from './column-filters';
import { type DataModelExplorerNavigationTab } from './types';

export type DataModelExplorerState = {
  tabs: DataModelExplorerNavigationTab[];
  currentTab: DataModelExplorerNavigationTab;
  lastActiveTab: DataModelExplorerNavigationTab | null;
  /** Column filters of each open tab, by tab key: they survive a switch to another tab. */
  filtersByTab: Record<string, ColumnFilters>;
  /** Ingested object whose KPIs are displayed above the table, whatever the tab. */
  client?: ExplorerClient;
};

type ExplorerClient = { objectType: string; objectId: string };

type DataModelExplorerContextValue = {
  explorerState: DataModelExplorerState | null;
  setExplorerState: (state: Partial<DataModelExplorerState> | null) => void;
  startNavigation: (tab: DataModelExplorerNavigationTab, client?: ExplorerClient) => void;
  openTab: (tab: DataModelExplorerNavigationTab, client?: ExplorerClient) => void;
};

export const DataModelExplorerContext = createSimpleContext<DataModelExplorerContextValue>('DataModelExplorer');

const newExploration = (tab: DataModelExplorerNavigationTab, client?: ExplorerClient): DataModelExplorerState => ({
  currentTab: tab,
  lastActiveTab: null,
  tabs: [tab],
  filtersByTab: {},
  client,
});

export function DataModelExplorerProvider({ children }: { children: ReactNode }) {
  const [explorerState, _setExplorerState] = useState<DataModelExplorerState | null>(null);
  const startNavigation = useCallback(
    (tab: DataModelExplorerNavigationTab, client?: ExplorerClient) => _setExplorerState(newExploration(tab, client)),
    [],
  );
  const openTab = useCallback((tab: DataModelExplorerNavigationTab, client?: ExplorerClient) => {
    _setExplorerState((state) => {
      if (state === null) return newExploration(tab, client);
      const key = getTabUniqValue(tab);
      const tabs = [...state.tabs.filter((t) => getTabUniqValue(t) !== key), tab];
      return {
        ...state,
        tabs,
        currentTab: tab,
        lastActiveTab: tabs.includes(state.currentTab) ? state.currentTab : null,
        filtersByTab: R.omit(state.filtersByTab, [key]),
      };
    });
  }, []);
  const setExplorerState = useCallback(
    (partialState: Partial<DataModelExplorerState> | null) => {
      _setExplorerState((state) => {
        if (state === null || partialState === null) return null;
        return { ...state, ...partialState };
      });
    },
    [_setExplorerState],
  );

  return (
    <DataModelExplorerContext.Provider value={{ explorerState, startNavigation, openTab, setExplorerState }}>
      {children}
    </DataModelExplorerContext.Provider>
  );
}

export function getTabUniqValue(tab: DataModelExplorerNavigationTab) {
  const sourceId = tab.sourceObject[tab.sourceFieldName];
  return `${tab.sourceTableName}_${tab.sourceFieldName}_${sourceId ?? 'unknown'}_${tab.targetTableName}_${tab.filterFieldName}_${tab.orderingFieldName}`;
}

/** Arguments of `startNavigation` for a rule aggregate or KPI exploration, `label` being its translated origin tag. */
export function getExplorationNavigation(
  { option, sourceValue, filters, conditions }: AggregateExploration,
  label: string,
): [DataModelExplorerNavigationTab, ExplorerClient | undefined] {
  const isObject = option.sourceFieldName === 'object_id';
  return [
    {
      pivotObject: { pivotValue: String(sourceValue), pivotObjectName: option.sourceTableName, isIngested: isObject },
      sourceObject: { [option.sourceFieldName]: sourceValue },
      navigationOptionId: option.id,
      sourceTableName: option.sourceTableName,
      sourceFieldName: option.sourceFieldName,
      targetTableName: option.targetTableName,
      filterFieldName: option.filterFieldName,
      orderingFieldName: option.orderingFieldName,
      origin: { label, filters, conditions },
    },
    isObject ? { objectType: option.sourceTableName, objectId: String(sourceValue) } : undefined,
  ];
}
