import {
  type ClientDataListResponse,
  type ClientObjectDetail,
  DataModel,
  type DataModelField,
  FieldStatistics,
  isIdField,
  isRequestTimeoutError,
  type NavigationOption,
  TableModel,
} from '@app-builder/models';
import { CLIENT_DATA_LIST_MAX_FILTERS } from '@app-builder/models/data-model';
import { useClientObjectListQuery } from '@app-builder/queries/data/client-object-list';
import { parseUnknownData } from '@app-builder/utils/parse';
// biome-ignore lint/style/noRestrictedImports: custom-markup grid
import { createColumnHelper, flexRender, useTable as useTanStackTable } from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { toggle } from 'radash';
import { type CSSProperties, type ReactElement, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as R from 'remeda';
import { match, P } from 'ts-pattern';
import type { MarbleTableFeatures } from 'ui-design-system';
import { Button, cn, MenuCommand, marbleTableFeatures, Popover } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { Callout } from '../Callout';
import { CopyToClipboardButton } from '../CopyToClipboardButton';
import { DataFieldValue } from '../Data/DataVisualisation/DataField';
import { resolveFieldCurrency } from '../Data/DataVisualisation/DataFields';
import { FormatData } from '../FormatData';
import { Spinner } from '../Spinner';
import { ClientObjectAnnotationPopover } from './ClientObjectAnnotationPopover';
import { ColumnFilterChips, ColumnFilterPopover } from './ColumnFilter';
import { ColumnSettingsPanel } from './ColumnSettingsPanel';
import { type ColumnFilters, isColumnFilterActive, setColumnFilter, toExplorationFilters } from './column-filters';
import { MIN_COLUMN_WIDTH, useColumnPrefs } from './column-prefs';
import { type DataModelExplorerNavigationTab } from './types';

const CHARACTER_WIDTH = 8;
const DEFAULT_CELL_WIDTH = 300;

type DataTableRenderProps = {
  caseId?: string;
  item: DataModelExplorerNavigationTab;
  dataModel: DataModel;
  filters: ColumnFilters;
  onFiltersChange: (filters: ColumnFilters) => void;
  navigateTo: (tabItem: DataModelExplorerNavigationTab) => void;
};

const FILTER_DEBOUNCE_MS = 400;

export function DataTableRender({
  caseId,
  dataModel,
  item,
  filters,
  onFiltersChange,
  navigateTo,
}: DataTableRenderProps) {
  const { t } = useTranslation(['common', 'cases']);
  const currentTable = dataModel.find((t) => t.name === item.targetTableName);
  const sourceField = item.sourceObject[item.sourceFieldName];
  const filterFieldValue = typeof sourceField === 'string' || typeof sourceField === 'number' ? sourceField : '';

  // Filters are applied by the server: wait for the user to stop typing before querying.
  const [appliedFilters, setAppliedFilters] = useState(filters);
  useEffect(() => {
    const timeout = setTimeout(() => setAppliedFilters(filters), FILTER_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [filters]);
  // Memoized: relative date filters resolve against the current time, which must not change the
  // query on every render.
  const explorationFilters = useMemo(
    () => [...(item.origin?.filters ?? []), ...toExplorationFilters(appliedFilters)],
    [item.origin, appliedFilters],
  );
  const tooManyFilters = explorationFilters.length > CLIENT_DATA_LIST_MAX_FILTERS;

  const dataListQuery = useClientObjectListQuery({
    tableName: item.targetTableName,
    params: {
      sourceTableName: item.sourceTableName,
      filterFieldName: item.filterFieldName,
      filterFieldValue,
      orderingFieldName: item.orderingFieldName,
      filters: explorationFilters,
    },
    enabled: !tooManyFilters,
  });
  // Stable identity: the table only rebuilds its rows when a page arrives.
  const pages = dataListQuery.data?.pages;
  const list = useMemo(() => pages?.flatMap((page) => page.clientDataListResponse.data) ?? [], [pages]);
  const fieldStatistics = pages?.at(-1)?.clientDataListResponse.metadata.fieldStatistics ?? {};

  const isTimeout = isRequestTimeoutError(dataListQuery.error);

  if (!currentTable) {
    return (
      <Callout color="red" icon="error" iconColor="red">
        {t('common:global_error')}
      </Callout>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-sm">
      <ColumnFilterChips table={currentTable} filters={filters} onChange={onFiltersChange} />
      {tooManyFilters ? (
        <Callout color="orange" icon="warning" iconColor="orange">
          {t('cases:data_explorer.too_many_filters', { max: CLIENT_DATA_LIST_MAX_FILTERS })}
        </Callout>
      ) : dataListQuery.isPending ? (
        <div className="flex min-h-60 flex-1 items-center justify-center">
          <Spinner className="size-6" />
        </div>
      ) : (
        <>
          {/* A failed "load more" keeps the pages: the rows already loaded stay on screen. */}
          {pages ? null : (
            <Callout
              // A timeout says nothing about the data: there may be matches the query had no time to find.
              color={isTimeout ? 'orange' : 'red'}
              icon={isTimeout ? 'warning' : 'error'}
              iconColor={isTimeout ? 'orange' : 'red'}
            >
              <div className="flex items-center justify-between gap-md">
                {isTimeout ? t('cases:data_explorer.filters.timeout') : t('common:generic_fetch_data_error')}
                <Button size="small" variant="secondary" onClick={() => dataListQuery.refetch()}>
                  {t('common:retry')}
                </Button>
              </div>
            </Callout>
          )}
          {/* Without pages the headers stay available: narrowing the search means filtering another column. */}
          <DataTable
            caseId={caseId}
            pivotObject={item.pivotObject}
            table={currentTable}
            filters={filters}
            onFiltersChange={onFiltersChange}
            // The rows of the previous filters stay visible while the new ones are fetched.
            isRefreshing={dataListQuery.isPlaceholderData || filters !== appliedFilters}
            navigateTo={navigateTo}
            list={list}
            fieldStatistics={fieldStatistics}
            hideEmptyState={!pages}
            pagination={
              <DataTablePagination
                hasNext={dataListQuery.hasNextPage}
                isLoading={dataListQuery.isFetchingNextPage}
                isError={dataListQuery.isFetchNextPageError}
                onNext={() => {
                  dataListQuery.fetchNextPage();
                }}
              />
            }
          />
        </>
      )}
    </div>
  );
}

type DataTablePaginationProps = {
  hasNext: boolean;
  isLoading: boolean;
  isError: boolean;
  onNext: () => void;
};

function DataTablePagination({ hasNext, isLoading, isError, onNext }: DataTablePaginationProps) {
  const { t } = useTranslation(['common', 'cases']);
  return (
    <>
      {isError ? (
        <span role="alert" className="text-red-primary text-small">
          {t('cases:data_explorer.load_more_error')}
        </span>
      ) : null}
      {hasNext ? (
        <Button variant="secondary" size="small" onClick={onNext} disabled={isLoading}>
          <Icon icon="arrow-up" className="size-4 rotate-180" />
          {t('common:load_more_results')}
        </Button>
      ) : null}
    </>
  );
}

function getHeaderStyle(fieldStatistic: FieldStatistics | undefined) {
  if (!fieldStatistic) return undefined;

  return match(fieldStatistic)
    .with({ type: 'Timestamp' }, () => ({ minWidth: '160px' }))
    .with({ type: 'IpAddress' }, () => ({ minWidth: '160px' }))
    .with({ type: 'Coords' }, () => ({ minWidth: '160px' }))
    .with({ type: 'Bool' }, () => ({ minWidth: '50px' }))
    .with({ type: 'String', format: 'uuid' }, () => ({ minWidth: '100px' }))
    .with({ type: P.union('String', 'Float', 'Int') }, ({ maxLength }) => ({
      minWidth: (maxLength !== undefined ? CHARACTER_WIDTH * maxLength : DEFAULT_CELL_WIDTH) + 'px',
    }))
    .exhaustive();
}

function DataTableCell({ field, value, currency }: { field: DataModelField; value: unknown; currency?: string }) {
  if (value === null || value === undefined || value === '') {
    return <span className="text-grey-secondary">-</span>;
  }
  // A row has no room for the full-size id button, and a foreign key must show its value.
  if (typeof value === 'string' && isIdField(field)) {
    return (
      <CopyToClipboardButton toCopy={value} size="sm" className="bg-surface-card font-mono text-2xs">
        <span className="line-clamp-1">{value}</span>
      </CopyToClipboardButton>
    );
  }
  // DataFieldValue draws a full map for coordinates and only takes primitive values.
  const isPrimitive = typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
  if (!isPrimitive || field.dataType === 'Coords' || field.dataType === 'IpAddress') {
    return (
      <span className="line-clamp-1">
        <FormatData compact type={field.dataType} data={parseUnknownData(value)} />
      </span>
    );
  }
  return (
    <div className={cn('min-w-0 truncate', typeof value === 'number' && 'text-end')}>
      <DataFieldValue field={field} value={value} currency={currency} />
    </div>
  );
}

type DataTableProps = {
  caseId?: string;
  pivotObject: DataModelExplorerNavigationTab['pivotObject'];
  table: TableModel;
  list: ClientDataListResponse['data'];
  pagination: ReactElement;
  fieldStatistics: ClientDataListResponse['metadata']['fieldStatistics'];
  filters: ColumnFilters;
  onFiltersChange: (filters: ColumnFilters) => void;
  isRefreshing: boolean;
  /** Set when the caller already explains why there is no row (failed request). */
  hideEmptyState?: boolean;
  navigateTo: (tab: DataModelExplorerNavigationTab) => void;
};

const ROW_HEIGHT = 48;
const columnHelper = createColumnHelper<MarbleTableFeatures, Record<string, unknown>>();
// Hidden until the header (or the row) is hovered or holds the keyboard focus.
const revealOnHeaderClassName =
  'opacity-0 group-hover/th:opacity-100 group-focus-within/th:opacity-100 data-[state=open]:opacity-100';
// In a column narrowed by the user, the hidden buttons also give their room back to the column name. They stay
// reachable with the keyboard, and in place while the filter popover is open. Only used when no button of the
// header stays visible: revealing one would push a visible button away from under the pointer.
const collapseOnHeaderClassName =
  '[[data-sized]:not(:hover):not(:focus-within):not(:has([data-state=open]))_&]:sr-only';

// A resized column is given its width through a CSS variable set on the table and read by its cells:
// a drag updates the variable, without rendering the table on every move.
const columnWidthVar = (name: string) => `--column-width-${name}`;

// In an auto table layout a cell only keeps a width if it can neither grow nor shrink. While the
// variable is not set, the three properties are ignored and the column follows its content.
function getColumnWidthStyle(name: string, defaultMinWidth?: string): CSSProperties {
  const width = `var(${columnWidthVar(name)})`;
  return {
    width,
    minWidth: defaultMinWidth ? `var(${columnWidthVar(name)}, ${defaultMinWidth})` : width,
    maxWidth: width,
  };
}

function DataTable({
  caseId,
  pivotObject,
  table,
  list,
  fieldStatistics,
  pagination,
  filters,
  onFiltersChange,
  isRefreshing,
  hideEmptyState,
  navigateTo,
}: DataTableProps) {
  const { t } = useTranslation(['common', 'cases']);
  const [prefs, setPrefs] = useColumnPrefs(table);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const hasActiveFilter = Object.values(filters).some(isColumnFilterActive);
  const tableData = useMemo(() => list.map((row) => row.data), [list]);
  const headerRefs = useRef<Map<string, HTMLTableCellElement>>(new Map());
  const [pinnedOffsets, setPinnedOffsets] = useState<Record<string, number>>({});
  // Hovering a header tints its whole column.
  const [hoveredColumn, setHoveredColumn] = useState<string | null>(null);

  // `prefs.visible` only holds names of fields of the table (see reconcileColumnPrefs).
  const fieldByName = useMemo(() => new Map(table.fields.map((field) => [field.name, field])), [table.fields]);
  const columns = useMemo(
    () =>
      prefs.visible.map((name) =>
        columnHelper.accessor(name, {
          id: name,
          header: () => fieldByName.get(name)?.alias || name,
          cell: (info) => {
            const field = fieldByName.get(name);
            if (!field) return null;
            const currency = resolveFieldCurrency(field, table.fields, info.row.original);
            return <DataTableCell field={field} value={info.getValue()} currency={currency} />;
          },
        }),
      ),
    [prefs.visible, fieldByName, table.fields],
  );

  const columnWidthVars = useMemo(
    () => R.mapToObj(Object.entries(prefs.widths), ([name, width]) => [columnWidthVar(name), `${width}px`]),
    [prefs.widths],
  );

  // Stable identity: the table re-renders whenever its state object changes.
  const columnPinning = useMemo(() => ({ start: prefs.pinned, end: [] }), [prefs.pinned]);

  const reactTable = useTanStackTable({
    features: marbleTableFeatures,
    manualSorting: true,
    manualFiltering: true,
    state: { columnPinning },
    data: tableData,
    columns,
  });

  // Only the rows in view are rendered: a client can have thousands of loaded rows.
  const scrollRef = useRef<HTMLDivElement>(null);
  const tableRows = reactTable.getRowModel().rows;
  const rowVirtualizer = useVirtualizer({
    count: tableRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
  });
  const virtualRows = rowVirtualizer.getVirtualItems();
  const paddingTop = virtualRows[0]?.start ?? 0;
  const paddingBottom = rowVirtualizer.getTotalSize() - (virtualRows[virtualRows.length - 1]?.end ?? 0);

  // Each pinned column sticks after the pinned columns before it. Widths depend on the content,
  // so they are measured after every render (state only changes when a width changed).
  useLayoutEffect(() => {
    const offsets: Record<string, number> = {};
    let offset = 0;
    for (const name of prefs.pinned) {
      offsets[name] = offset;
      offset += headerRefs.current.get(name)?.getBoundingClientRect().width ?? 0;
    }
    if (!R.isDeepEqual(pinnedOffsets, offsets)) setPinnedOffsets(offsets);
  });

  const lastPinned = prefs.pinned[prefs.pinned.length - 1];

  const getPinnedCell = (name: string) => {
    const isPinned = prefs.pinned.includes(name);
    return {
      isPinned,
      className: cn(isPinned && 'sticky bg-surface-card', name === lastPinned && 'border-e border-grey-border'),
      style: isPinned ? { insetInlineStart: `${pinnedOffsets[name] ?? 0}px` } : undefined,
    };
  };

  return (
    <div className="flex min-h-0 flex-1 gap-md">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-sm">
        <div
          ref={scrollRef}
          aria-busy={isRefreshing}
          className={cn(
            'border-grey-border min-h-60 flex-1 overflow-auto rounded-md border transition-opacity',
            isRefreshing && 'opacity-60',
          )}
        >
          <table className="min-w-full border-separate border-spacing-0 text-small" style={columnWidthVars}>
            <thead>
              {reactTable.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} className="h-10 text-start">
                  {headerGroup.headers.map((header) => {
                    const name = header.column.id;
                    const field = fieldByName.get(name);
                    const pinnedCell = getPinnedCell(name);
                    const isFiltered = isColumnFilterActive(filters[name]);
                    const hiddenButtonClassName = cn(
                      revealOnHeaderClassName,
                      !isFiltered && !pinnedCell.isPinned && collapseOnHeaderClassName,
                    );

                    return (
                      <th
                        key={header.id}
                        ref={(el) => {
                          if (el) headerRefs.current.set(name, el);
                          else headerRefs.current.delete(name);
                        }}
                        className={cn(
                          'group/th border-grey-border bg-surface-card sticky top-0 z-20 overflow-hidden border-b px-md font-medium',
                          pinnedCell.isPinned && 'z-30',
                          pinnedCell.className,
                          name === hoveredColumn && 'bg-grey-background-light',
                        )}
                        style={{
                          ...getColumnWidthStyle(name, getHeaderStyle(fieldStatistics[name])?.minWidth),
                          ...pinnedCell.style,
                        }}
                        data-sized={prefs.widths[name] !== undefined || undefined}
                        // On the cell rather than the name: in a narrow column, the name has no room while hovered.
                        title={field?.alias || name}
                        onMouseEnter={() => setHoveredColumn(name)}
                        onMouseLeave={() => setHoveredColumn(null)}
                      >
                        <div className="flex items-center gap-sm">
                          <span className="flex-1 truncate text-start">
                            {header.isPlaceholder
                              ? null
                              : flexRender(header.column.columnDef.header, header.getContext())}
                          </span>
                          {field ? (
                            <ColumnFilterPopover
                              field={field}
                              value={filters[name]}
                              onChange={(value) => onFiltersChange(setColumnFilter(filters, name, value))}
                            >
                              <Button
                                variant="secondary"
                                appearance="link"
                                mode="icon"
                                aria-label={t('cases:data_explorer.filters.filter_column')}
                                className={cn(
                                  'shrink-0 enabled:hover:text-purple-primary',
                                  isFiltered ? 'text-purple-primary' : ['text-grey-primary', hiddenButtonClassName],
                                )}
                              >
                                <Icon icon="filters" className="size-5" />
                              </Button>
                            </ColumnFilterPopover>
                          ) : null}
                          {/* While the column settings are open, their draft is the only place to pin. */}
                          <Button
                            variant="secondary"
                            mode="icon"
                            disabled={settingsOpen}
                            aria-label={
                              pinnedCell.isPinned
                                ? t('cases:data_explorer.unpin_column')
                                : t('cases:data_explorer.pin_column')
                            }
                            className={cn(
                              'shrink-0',
                              pinnedCell.isPinned
                                ? 'text-purple-primary'
                                : ['text-grey-secondary', hiddenButtonClassName],
                            )}
                            onClick={() => setPrefs({ ...prefs, pinned: toggle(prefs.pinned, name) })}
                          >
                            <Icon icon={pinnedCell.isPinned ? 'pin' : 'pin-outline'} className="size-4" />
                          </Button>
                        </div>
                        <ColumnResizeHandle
                          name={name}
                          width={prefs.widths[name]}
                          onResize={(width) =>
                            setPrefs({
                              ...prefs,
                              widths:
                                width === undefined ? R.omit(prefs.widths, [name]) : { ...prefs.widths, [name]: width },
                            })
                          }
                        />
                      </th>
                    );
                  })}
                  {/* Takes the width left when the resized columns do not fill the table, instead of stretching them. */}
                  <th
                    aria-hidden="true"
                    className="border-grey-border bg-surface-card sticky top-0 z-20 border-b p-0"
                  />
                  <th className="border-grey-border bg-surface-card sticky end-0 top-0 z-30 w-px border-b px-sm">
                    <div className="flex justify-end">
                      <Button
                        variant="secondary"
                        mode="icon"
                        aria-pressed={settingsOpen}
                        aria-label={t('cases:data_explorer.column_settings.open')}
                        className={cn('shadow-md', settingsOpen ? 'text-purple-primary' : 'text-grey-secondary')}
                        onClick={() => setSettingsOpen((open) => !open)}
                      >
                        <Icon icon="settings" className="size-4" />
                      </Button>
                    </div>
                  </th>
                </tr>
              ))}
            </thead>

            <tbody>
              {paddingTop > 0 ? (
                <tr aria-hidden>
                  <td style={{ height: `${paddingTop}px` }} />
                </tr>
              ) : null}
              {virtualRows.map((virtualRow) => {
                const row = tableRows[virtualRow.index];
                // `tableData` is `list` mapped in order, so indexes match.
                const sourceObject = row ? list[row.index] : undefined;
                if (!row || !sourceObject) {
                  return null;
                }

                return (
                  <tr key={row.id} className="group" style={{ height: `${ROW_HEIGHT}px` }}>
                    {row.getVisibleCells().map((cell) => {
                      const pinnedCell = getPinnedCell(cell.column.id);
                      return (
                        <td
                          key={cell.id}
                          className={cn(
                            'group-hover:bg-grey-background-light overflow-hidden px-md',
                            pinnedCell.isPinned && 'z-10',
                            pinnedCell.className,
                            cell.column.id === hoveredColumn && 'bg-grey-background-light',
                          )}
                          style={{ ...getColumnWidthStyle(cell.column.id), ...pinnedCell.style }}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
                    <td aria-hidden="true" className="group-hover:bg-grey-background-light p-0" />
                    <td className="bg-surface-card group-hover:bg-grey-background-light sticky end-0 z-10 px-sm">
                      <DataTableActionsButton
                        caseId={caseId}
                        navigationOptions={table.navigationOptions}
                        pivotObject={pivotObject}
                        sourceObject={sourceObject}
                        tableName={table.name}
                        navigateTo={navigateTo}
                      />
                    </td>
                  </tr>
                );
              })}
              {paddingBottom > 0 ? (
                <tr aria-hidden>
                  <td style={{ height: `${paddingBottom}px` }} />
                </tr>
              ) : null}
            </tbody>
          </table>
          {list.length === 0 && !hideEmptyState ? (
            <div role="status" className="text-grey-secondary p-md text-center text-small">
              {hasActiveFilter
                ? t('cases:data_explorer.filters.no_match')
                : t('cases:data_explorer.no_table_data', { tableName: table.alias || table.name })}
            </div>
          ) : null}
        </div>
        <div className="flex items-center justify-end gap-sm">{pagination}</div>
      </div>
      {settingsOpen ? (
        <ColumnSettingsPanel
          table={table}
          prefs={prefs}
          onValidate={(draft) => setPrefs({ ...prefs, ...draft })}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}
    </div>
  );
}

// A drag has to move this far before it resizes: a click on the handle must not freeze the column width.
const RESIZE_THRESHOLD = 3;

type ColumnResizeHandleProps = {
  name: string;
  /** The saved width of the column, if it was resized. */
  width: number | undefined;
  /** Called at the end of a drag with the new width, or with `undefined` to follow the content again. */
  onResize: (width: number | undefined) => void;
};

/**
 * Same handle as the design-system `Table` (drag to resize, double click to reset). The drag itself is
 * handled here: the columns of this table have no size until they are resized, and the table is too
 * large to be rendered on every move.
 */
function ColumnResizeHandle({ name, width, onResize }: ColumnResizeHandleProps) {
  const drag = useRef<{ startX: number; startWidth: number; direction: 1 | -1; width?: number } | null>(null);
  const applyWidth = (handle: HTMLElement, value: number | undefined) => {
    const tableStyle = handle.closest('table')?.style;
    if (value === undefined) tableStyle?.removeProperty(columnWidthVar(name));
    else tableStyle?.setProperty(columnWidthVar(name), `${value}px`);
  };

  return (
    <div
      aria-hidden="true"
      className="hover:bg-grey-border active:bg-grey-placeholder absolute inset-y-0 end-0 w-1 cursor-col-resize touch-none select-none"
      onPointerDown={(event) => {
        const header = event.currentTarget.closest('th');
        if (!header || event.button !== 0) return;
        // Captured: the drag goes on outside of the handle, and ends even if the pointer leaves the table.
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
          startX: event.clientX,
          startWidth: header.getBoundingClientRect().width,
          direction: getComputedStyle(header).direction === 'rtl' ? -1 : 1,
        };
      }}
      onPointerMove={(event) => {
        const current = drag.current;
        if (!current) return;
        const delta = (event.clientX - current.startX) * current.direction;
        if (current.width === undefined && Math.abs(delta) < RESIZE_THRESHOLD) return;
        current.width = Math.max(MIN_COLUMN_WIDTH, Math.round(current.startWidth + delta));
        applyWidth(event.currentTarget, current.width);
      }}
      onPointerUp={() => {
        const resizedWidth = drag.current?.width;
        drag.current = null;
        if (resizedWidth !== undefined) onResize(resizedWidth);
      }}
      // Also fired after a pointer up, when the drag is already over: only an interrupted drag is undone here.
      onLostPointerCapture={(event) => {
        if (drag.current?.width !== undefined) applyWidth(event.currentTarget, width);
        drag.current = null;
      }}
      onDoubleClick={() => {
        if (width !== undefined) onResize(undefined);
      }}
    />
  );
}

type DataTableActionsButtonProps = {
  caseId?: string;
  navigationOptions: NavigationOption[] | undefined;
  pivotObject: DataModelExplorerNavigationTab['pivotObject'];
  sourceObject: ClientObjectDetail;
  tableName: string;
  navigateTo: (tab: DataModelExplorerNavigationTab) => void;
};

function DataTableActionsButton({
  caseId,
  navigationOptions,
  pivotObject,
  sourceObject,
  tableName,
  navigateTo,
}: DataTableActionsButtonProps) {
  const { t } = useTranslation(['cases', 'common']);
  const [annotationMenuOpen, setAnnotationMenuOpen] = useState(false);
  const annotations = sourceObject.annotations ?? { files: [], comments: [], tags: [] };

  const annotationsCount = annotations.comments.length + annotations.files.length + annotations.tags.length;
  const hasNavigationOptions = !!navigationOptions?.length;

  if (!sourceObject.metadata.canBeAnnotated && !hasNavigationOptions) return null;

  return (
    <Popover.Root open={annotationMenuOpen} onOpenChange={setAnnotationMenuOpen}>
      <Popover.Anchor asChild>
        <div
          className={cn(
            'relative flex justify-end gap-xs',
            // Rows without annotation only show their actions on hover or keyboard focus.
            annotationsCount === 0 &&
              !annotationMenuOpen &&
              'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 has-data-[state=open]:opacity-100',
          )}
        >
          {sourceObject.metadata.canBeAnnotated ? (
            <Popover.Trigger asChild>
              <Button
                variant="secondary"
                size="small"
                mode={annotationsCount > 0 ? 'normal' : 'icon'}
                aria-label={t('cases:annotations.popover.annotate.title')}
                className="border-purple-border text-purple-primary hover:border-purple-primary data-[state=open]:border-purple-primary shadow-md"
              >
                <Icon icon="comment" className="size-4" />
                {annotationsCount > 0 ? <span className="text-xs font-normal">{annotationsCount}</span> : null}
              </Button>
            </Popover.Trigger>
          ) : null}
          <Popover.Content
            side="bottom"
            align="end"
            sideOffset={4}
            collisionPadding={10}
            className="max-h-none w-[340px]"
          >
            {sourceObject.data.object_id ? (
              <ClientObjectAnnotationPopover
                caseId={caseId}
                tableName={tableName}
                objectId={sourceObject.data.object_id}
                annotations={sourceObject.annotations}
              />
            ) : null}
          </Popover.Content>
          {hasNavigationOptions ? (
            <MenuCommand.Menu>
              <MenuCommand.Trigger>
                <Button
                  variant="secondary"
                  size="small"
                  mode="icon"
                  aria-label={t('cases:case_detail.pivot_panel.explore')}
                  className="hover:border-purple-primary data-[state=open]:border-purple-primary shadow-md"
                >
                  <Icon icon="more-menu" className="size-3.5" />
                </Button>
              </MenuCommand.Trigger>
              <MenuCommand.Content side="bottom" align="end" sideOffset={4} className="text-r min-w-[280px]">
                <MenuCommand.List>
                  <MenuCommand.Group
                    heading={
                      <div className="p-xs py-xs text-xs font-semibold">
                        {t('cases:case_detail.pivot_panel.explore')}
                      </div>
                    }
                  >
                    {navigationOptions.map((navigationOption) => (
                      <MenuCommand.Item
                        forceMount
                        key={navigationOption.id}
                        onSelect={() => {
                          navigateTo({
                            pivotObject,
                            sourceObject: sourceObject.data,
                            navigationOptionId: navigationOption.id,
                            sourceTableName: tableName,
                            sourceFieldName: navigationOption.sourceFieldName,
                            filterFieldName: navigationOption.filterFieldName,
                            targetTableName: navigationOption.targetTableName,
                            orderingFieldName: navigationOption.orderingFieldName,
                          });
                        }}
                      >
                        {navigationOption.targetTableName}
                        <Icon icon="north-east" className="size-5" />
                      </MenuCommand.Item>
                    ))}
                  </MenuCommand.Group>
                </MenuCommand.List>
              </MenuCommand.Content>
            </MenuCommand.Menu>
          ) : null}
        </div>
      </Popover.Anchor>
    </Popover.Root>
  );
}
