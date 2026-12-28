import { DataModelObjectValue } from '@app-builder/models';
import { type AggregateExploration } from '@app-builder/models/aggregate-exploration';

export type DataModelExplorerNavigationTab = {
  pivotObject: {
    pivotValue: string;
    pivotObjectName: string;
    isIngested: boolean;
    /** Pivot id, when known, to disambiguate same-valued pivots of different parent types. */
    pivotId?: string;
  };
  sourceObject: Record<string, DataModelObjectValue>;
  /** Stable id of the navigation option taken, when known. Several options can share a
   * target table, so this disambiguates which one produced this tab. */
  navigationOptionId?: string;
  sourceTableName: string;
  sourceFieldName: string;
  targetTableName: string;
  filterFieldName: string;
  orderingFieldName: string;
  /** Rule aggregate or KPI the tab was opened from (label already translated): its filters are added to the request. */
  origin?: Pick<AggregateExploration, 'label' | 'filters' | 'conditions'>;
};
