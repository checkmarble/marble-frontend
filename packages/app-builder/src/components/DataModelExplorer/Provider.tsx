import { type AggregateExploration } from '@app-builder/models/aggregate-exploration';
import { createSimpleContext } from '@marble/shared';
import { type ReactNode, useCallback, useState } from 'react';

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
};

export const DataModelExplorerContext = createSimpleContext<DataModelExplorerContextValue>('DataModelExplorer');

export function DataModelExplorerProvider({ children }: { children: ReactNode }) {
  const [explorerState, _setExplorerState] = useState<DataModelExplorerState | null>(null);
  const startNavigation = useCallback(
    (tab: DataModelExplorerNavigationTab, client?: ExplorerClient) => {
      _setExplorerState({
        currentTab: tab,
        lastActiveTab: null,
        tabs: [tab],
        filtersByTab: {},
        client,
      });
    },
    [_setExplorerState],
  );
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
    <DataModelExplorerContext.Provider value={{ explorerState, startNavigation, setExplorerState }}>
      {children}
    </DataModelExplorerContext.Provider>
  );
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
