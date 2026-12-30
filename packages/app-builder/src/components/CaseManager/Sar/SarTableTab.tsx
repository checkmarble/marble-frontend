import { Callout } from '@app-builder/components/Callout';
import { DataFieldValue } from '@app-builder/components/Data/DataVisualisation/DataField';
import { resolveFieldCurrency } from '@app-builder/components/Data/DataVisualisation/DataFields';
import { IngestedObjectDetailModal } from '@app-builder/components/Data/IngestedObjectDetailModal';
import { Spinner } from '@app-builder/components/Spinner';
import {
  type DataModel,
  type DataModelField,
  type DataModelObjectValue,
  type TableModel,
} from '@app-builder/models/data-model';
import {
  findSarReachedFrom,
  type SarCandidate,
  type SarObjectData,
  type SarObjectRef,
  type SarReachedFrom,
  type SarSelectedObject,
  type SarSuggestion,
} from '@app-builder/models/sar';
import { useObjectDetailsQuery } from '@app-builder/queries/data/get-object-details';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useGetCopyToClipboard } from '@app-builder/utils/use-get-copy-to-clipboard';
import type { ColumnDef } from '@tanstack/react-table';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MarbleTableFeatures } from 'ui-design-system';
import { Button, Checkbox, Input, Table, Tabs, Tag, Tooltip, Typo, useTable } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarAddObjectMenu } from './SarAddObjectMenu';
import { SarCitations } from './SarCaseAgentChat';
import { SarColumnPicker } from './SarColumnPicker';
import { type SarSelectionToggle } from './useSarInputs';
import { type SarObjectLabels } from './useSarObjectLabels';

type SarTableTabProps = {
  sarId: string;
  table: TableModel;
  dataModel: DataModel;
  objectLabels: SarObjectLabels;
  candidates: SarCandidate[];
  selection: SarSelectedObject[];
  disabled: boolean;
  activeObjectId: string | undefined;
  onActiveObjectChange: (objectId?: string) => void;
  onGoTo: (object: SarObjectRef) => void;
  onToggle: (toggles: SarSelectionToggle[]) => void;
  onSuggestionChange?: (object: SarObjectRef, state: 'suggested' | 'excluded') => void;
};

type SarTableFilter = 'all' | 'suggested' | 'declared' | 'context';

/** Show a single object, or select several objects from a table. */
export function SarTableTab({
  sarId,
  table,
  dataModel,
  objectLabels,
  candidates,
  selection,
  disabled,
  activeObjectId,
  onActiveObjectChange,
  onGoTo,
  onToggle,
  onSuggestionChange,
}: SarTableTabProps) {
  const { t } = useTranslation(['sar', 'common']);
  const selected = selection.filter((s) => s.table === table.name);
  const declared = selected.filter((s) => !s.autoAdded);
  const context = selected.filter((s) => s.autoAdded);
  const [filter, setFilter] = useState<SarTableFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hiddenColumns, setHiddenColumns] = useState<ReadonlySet<string>>(new Set());
  const available = candidates.filter((candidate) => candidate.table === table.name);
  const currentIds = new Set([...selected, ...available].map((object) => object.objectId));
  const ids = objectLabels.idsOf(table.name).filter((id) => currentIds.has(id));
  const labelOf = (objectId: string) => objectLabels.labelOf({ table: table.name, objectId });
  const many = ids.length > 1 && !activeObjectId;
  const activeId = activeObjectId ?? ids[0];
  const selectedById = new Map(selected.map((s) => [s.objectId, s]));
  const candidateById = new Map(available.map((c) => [c.objectId, c]));
  const activeSelected = activeId ? selectedById.get(activeId) : undefined;
  const { prefill } = useSarCapabilities();
  const showSuggestions = prefill && available.some((candidate) => candidate.suggestion);
  const suggestionOf = (id: string): SarSuggestion | null =>
    showSuggestions ? (candidateById.get(id)?.suggestion ?? null) : null;
  const suggestedIds = showSuggestions
    ? available
        .filter((candidate) => candidate.suggestion?.state === 'suggested' && !selectedById.has(candidate.objectId))
        .map((candidate) => candidate.objectId)
    : [];
  const changeSuggestion = onSuggestionChange
    ? (id: string, state: 'suggested' | 'excluded') => onSuggestionChange({ table: table.name, objectId: id }, state)
    : undefined;
  const pickableFields = table.fields.filter((field) => field.name !== 'object_id');
  const columns = pickableFields.filter((field) => !hiddenColumns.has(field.name));

  const toggleColumn = (fieldName: string) =>
    setHiddenColumns((previous) => {
      const next = new Set(previous);
      if (!next.delete(fieldName)) next.add(fieldName);
      return next;
    });

  const toggleOf = (objectId: string, promote?: boolean, linkedFrom?: SarReachedFrom): SarSelectionToggle => {
    const entry = selectedById.get(objectId);
    const candidate = candidateById.get(objectId);
    return {
      object: { table: table.name, objectId },
      reachedFrom: entry?.reachedFrom ?? candidate?.reachedFrom ?? linkedFrom,
      promote,
      snapshot: nonEmptyData(entry?.snapshot) ?? nonEmptyData(candidate?.data),
    };
  };
  const toggle = (objectId: string, promote?: boolean, linkedFrom?: SarReachedFrom) =>
    onToggle([toggleOf(objectId, promote, linkedFrom)]);
  const findReachedFrom = (objectId: string, data: SarObjectData | undefined) =>
    findSarReachedFrom(
      { table: table.name, objectId },
      data,
      [...selection.map((entry) => ({ ...entry, data: entry.snapshot })), ...candidates],
      dataModel,
    );

  const filterIds = ids.filter((id) => {
    if (filter === 'declared') return selectedById.get(id)?.autoAdded === false;
    if (filter === 'context') return selectedById.get(id)?.autoAdded === true;
    if (filter === 'suggested') return suggestedIds.includes(id);
    return true;
  });

  const baseRows: ObjectRow[] = filterIds.map((id) => {
    const entry = selectedById.get(id);
    const candidate = candidateById.get(id);
    return {
      id,
      number: objectLabels.numberOf({ table: table.name, objectId: id }),
      label: labelOf(id),
      entry,
      pivot: candidate?.reason === 'pivot',
      data: nonEmptyData(entry?.snapshot) ?? candidate?.data ?? {},
      suggestion: suggestionOf(id),
    };
  });

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const visibleRows = trimmedQuery ? baseRows.filter((row) => matchesRowSearch(row, trimmedQuery)) : baseRows;
  const contextRows = visibleRows.filter((row) => row.entry?.autoAdded);
  const mainRows = visibleRows.filter((row) => !row.entry?.autoAdded);
  const objectTableProps = {
    table,
    fields: columns,
    disabled,
    onToggle: (row: ObjectRow) => toggle(row.id, row.entry?.autoAdded),
    onOpen: onActiveObjectChange,
    onSuggestionChange: changeSuggestion,
  };
  const helpKey = many ? 'sar:inputs.table.many_help' : activeId ? 'sar:inputs.table.help' : null;
  const canAddOthers = !disabled && (many || ids.length <= 1);

  return (
    <section className="flex min-w-0 flex-col gap-md">
      {helpKey || canAddOthers ? (
        <Callout color="purple" icon="lightbulb">
          <span>
            {helpKey ? t(helpKey) : null}{' '}
            {canAddOthers ? t('sar:inputs.table.add_help', { table: table.alias || table.name }) : null}
          </span>
        </Callout>
      ) : null}
      <div className="flex flex-wrap items-center gap-sm">
        {many ? (
          <>
            <Tabs
              variant="fluid"
              value={filter}
              onValueChange={(tab) => {
                if (tab === 'all' || tab === 'suggested' || tab === 'declared' || tab === 'context') setFilter(tab);
              }}
            >
              <Tabs.Button value="all">{t('sar:inputs.table.all', { count: ids.length })}</Tabs.Button>
              {showSuggestions ? (
                <Tabs.Button value="suggested">
                  {t('sar:inputs.table.suggested_tab', { count: suggestedIds.length })}
                </Tabs.Button>
              ) : null}
              <Tabs.Button value="declared">
                {t('sar:inputs.table.declared_tab', { count: declared.length })}
              </Tabs.Button>
              <Tabs.Button value="context">{t('sar:inputs.table.context_tab', { count: context.length })}</Tabs.Button>
            </Tabs>
            <Input
              data-test="sar-objects-search"
              size="medium"
              className="w-56"
              startAdornment="search"
              endAdornment={searchQuery ? 'cross' : undefined}
              onEndAdornmentClick={searchQuery ? () => setSearchQuery('') : undefined}
              aria-label={t('sar:inputs.table.search_label', { table: table.name })}
              placeholder={t('sar:inputs.table.search_placeholder')}
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
            <SarColumnPicker
              fields={pickableFields}
              hiddenFieldNames={hiddenColumns}
              onToggleField={toggleColumn}
              onReset={() => setHiddenColumns(new Set())}
            />
          </>
        ) : activeId ? (
          <>
            {ids.length > 1 ? (
              <Button appearance="link" size="small" onClick={() => onActiveObjectChange()}>
                {t('sar:inputs.table.all', { count: ids.length })}
              </Button>
            ) : null}
            <span className="text-s text-grey-secondary">{t('sar:inputs.table.object')}</span>
            <Tag color="purple">
              {candidateById.get(activeId)?.reason === 'pivot'
                ? t('sar:inputs.table.pivot', { object: labelOf(activeId) })
                : labelOf(activeId)}
            </Tag>
            <CopyObjectId objectId={activeId} label={labelOf(activeId)} />
            {activeSelected ? (
              <Tag color={activeSelected.autoAdded ? 'grey' : 'green'}>
                {t(activeSelected.autoAdded ? 'sar:inputs.table.context' : 'sar:inputs.table.declared')}
              </Tag>
            ) : null}
          </>
        ) : (
          <span className="text-s text-grey-secondary">{t('sar:inputs.table.empty', { table: table.name })}</span>
        )}
        {disabled ? null : (
          <div className="ms-auto">
            <SarAddObjectMenu
              sarId={sarId}
              table={table}
              objectLabels={objectLabels}
              candidates={candidates}
              selection={selection}
              onAdd={(object, reachedFrom, snapshot) => {
                onToggle([{ object, reachedFrom, promote: true, snapshot }]);
                onActiveObjectChange(object.objectId);
              }}
            />
          </div>
        )}
      </div>
      {many ? (
        <>
          {visibleRows.length === 0 && trimmedQuery ? (
            <div className="border-grey-border flex items-center justify-between gap-sm rounded-lg border px-md py-md text-s text-grey-secondary">
              <span>{t('sar:inputs.table.no_matches')}</span>
              <Button appearance="link" size="small" onClick={() => setSearchQuery('')}>
                {t('sar:inputs.table.clear_search')}
              </Button>
            </div>
          ) : (
            <>
              {mainRows.length > 0 || contextRows.length === 0 ? (
                <ObjectTable
                  {...objectTableProps}
                  rows={mainRows}
                  onToggleAll={(rows) => onToggle(rows.map((row) => toggleOf(row.id)))}
                />
              ) : null}
              {contextRows.length > 0 ? (
                <section aria-label={t('sar:inputs.table.context')} className="flex flex-col gap-sm">
                  <div className="flex flex-col gap-2xs">
                    <Typo variant="subtitle2" as="h3">
                      {t('sar:inputs.table.context')}
                    </Typo>
                    <p className="text-xs text-grey-secondary">{t('sar:inputs.table.context_hint')}</p>
                  </div>
                  <ObjectTable {...objectTableProps} rows={contextRows} />
                </section>
              ) : null}
            </>
          )}
          <div className="flex flex-wrap items-center justify-between gap-sm text-xs text-grey-secondary">
            <span>
              {t('sar:inputs.table.showing', { shown: visibleRows.length, total: baseRows.length })}
              {hiddenColumns.size > 0 ? (
                <> · {t('sar:inputs.table.hidden_columns', { count: hiddenColumns.size })}</>
              ) : null}
            </span>
          </div>
        </>
      ) : activeId ? (
        <ActiveObject
          autoAdded={activeSelected?.autoAdded === true}
          onDeclare={() => toggle(activeId, true)}
          table={table}
          objectId={activeId}
          label={labelOf(activeId)}
          knownData={nonEmptyData(activeSelected?.snapshot) ?? nonEmptyData(candidateById.get(activeId)?.data)}
          selected={activeSelected !== undefined}
          candidate={candidateById.has(activeId)}
          disabled={disabled}
          findReachedFrom={(data) => findReachedFrom(activeId, data)}
          onToggle={(reachedFrom) => toggle(activeId, false, reachedFrom)}
          onGoTo={onGoTo}
          suggestion={suggestionOf(activeId)}
          onSuggestionChange={changeSuggestion ? (state) => changeSuggestion(activeId, state) : undefined}
        />
      ) : null}
    </section>
  );
}

type ObjectRow = {
  id: string;
  number: number | undefined;
  label: string;
  entry?: SarSelectedObject;
  pivot: boolean;
  data: SarObjectData;
  suggestion: SarSuggestion | null;
};

function matchesRowSearch(row: ObjectRow, query: string): boolean {
  if (row.id.toLowerCase().includes(query) || row.label.toLowerCase().includes(query)) return true;
  for (const value of Object.values(row.data)) {
    if (value === null || value === undefined) continue;
    const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
    if (text.toLowerCase().includes(query)) return true;
  }
  return false;
}

function sortableFieldValue(value: DataModelObjectValue | undefined): string | number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'object') return JSON.stringify(value);
  return value;
}

function ObjectTable({
  table,
  fields,
  rows,
  disabled,
  onToggle,
  onToggleAll,
  onOpen,
  onSuggestionChange,
}: {
  table: TableModel;
  fields: DataModelField[];
  rows: ObjectRow[];
  disabled: boolean;
  onToggle: (row: ObjectRow) => void;
  onToggleAll?: (rows: ObjectRow[]) => void;
  onOpen: (id: string) => void;
  onSuggestionChange?: (id: string, state: 'suggested' | 'excluded') => void;
}) {
  const { t } = useTranslation(['sar']);
  const isDeclared = (row: ObjectRow) => !!row.entry && !row.entry.autoAdded;
  // An excluded suggestion was the analyst's decision: only its own checkbox brings it back.
  const selectable = rows.filter((row) => isDeclared(row) || row.suggestion?.state !== 'excluded');
  const undeclared = selectable.filter((row) => !isDeclared(row));
  const allDeclared = selectable.length > 0 && undeclared.length === 0;
  const columns: ColumnDef<MarbleTableFeatures, ObjectRow>[] = [
    {
      id: 'object_id',
      header: () =>
        onToggleAll ? (
          <div className="flex items-center gap-sm">
            <Checkbox
              data-test="sar-objects-select-all"
              stopPropagation
              aria-label={t('sar:inputs.table.select_all')}
              checked={allDeclared || (undeclared.length < selectable.length ? 'indeterminate' : false)}
              disabled={disabled || selectable.length === 0}
              onCheckedChange={() => onToggleAll(allDeclared ? selectable : undeclared)}
            />
            {t('sar:inputs.table.object')}
          </div>
        ) : (
          t('sar:inputs.table.object')
        ),
      accessorFn: (row) => row.number,
      enableSorting: true,
      size: 220,
      cell: ({ row: { original } }) => (
        <div className="flex items-center gap-sm">
          <Checkbox
            data-test="sar-object-select"
            data-sar-object={original.id}
            aria-label={t('sar:inputs.table.declare_id', { object: original.label })}
            checked={isDeclared(original)}
            disabled={disabled}
            onCheckedChange={() => onToggle(original)}
          />
          <Button
            data-test="sar-object-open"
            data-sar-object={original.id}
            size="small"
            appearance="link"
            onClick={() => onOpen(original.id)}
          >
            {original.pivot ? t('sar:inputs.table.pivot', { object: original.label }) : original.label}
          </Button>
          <CopyObjectId objectId={original.id} label={original.label} />
        </div>
      ),
    },
    {
      id: 'sar-status',
      header: t('sar:inputs.table.in_sar'),
      accessorFn: (row) => (row.entry ? (row.entry.autoAdded ? 2 : 3) : row.suggestion?.state === 'suggested' ? 1 : 0),
      enableSorting: true,
      size: 180,
      cell: ({
        row: {
          original: { id, label, entry, suggestion },
        },
      }) =>
        entry ? (
          <Tag size="small" color={entry.autoAdded ? 'grey' : 'green'}>
            {t(entry.autoAdded ? 'sar:inputs.table.context' : 'sar:inputs.table.declared')}
          </Tag>
        ) : suggestion && suggestion.state !== 'included' ? (
          <div className="flex min-w-0 items-center gap-xs">
            <Tag size="small" color={suggestion.state === 'suggested' ? 'purple' : 'grey'} title={suggestion.reason}>
              {t(suggestion.state === 'suggested' ? 'sar:inputs.table.suggested' : 'sar:inputs.table.excluded')}
            </Tag>
            {!disabled && onSuggestionChange ? (
              <Button
                size="small"
                variant="secondary"
                appearance="link"
                aria-label={t(
                  suggestion.state === 'suggested' ? 'sar:inputs.table.exclude_id' : 'sar:inputs.table.restore_id',
                  { object: label },
                )}
                onClick={() => onSuggestionChange(id, suggestion.state === 'suggested' ? 'excluded' : 'suggested')}
              >
                {t(suggestion.state === 'suggested' ? 'sar:inputs.table.exclude' : 'sar:inputs.table.restore')}
              </Button>
            ) : null}
          </div>
        ) : (
          '—'
        ),
    },
    ...fields.map(
      (field): ColumnDef<MarbleTableFeatures, ObjectRow> => ({
        id: field.id,
        header: field.name,
        accessorFn: (row) => sortableFieldValue(row.data[field.name]),
        enableSorting: true,
        sortUndefined: 'last',
        size: 160,
        cell: ({
          row: {
            original: { data },
          },
        }) => (
          <DataFieldValue
            field={field}
            value={toDataFieldValue(data[field.name])}
            currency={currencyOf(table, field, data)}
          />
        ),
      }),
    ),
  ];
  const objectTable = useTable({
    data: rows,
    columns,
    getRowId: (row) => row.id,
    manualSorting: false,
  });
  return <Table.Default {...objectTable} />;
}

function CopyObjectId({ objectId, label }: { objectId: string; label: string }) {
  const { t } = useTranslation(['sar']);
  const getCopyToClipboardProps = useGetCopyToClipboard();
  return (
    <Tooltip.Default content={t('sar:inputs.table.copy_object_id')}>
      <Button
        variant="secondary"
        appearance="link"
        mode="icon"
        size="small"
        {...getCopyToClipboardProps(objectId)}
        aria-label={t('sar:inputs.table.copy_object_id_of', { object: label })}
      >
        <Icon icon="copy" className="size-4" />
      </Button>
    </Tooltip.Default>
  );
}

type ActiveObjectProps = {
  autoAdded: boolean;
  onDeclare: () => void;
  table: TableModel;
  objectId: string;
  label: string;
  knownData: SarObjectData | undefined;
  selected: boolean;
  candidate: boolean;
  disabled: boolean;
  findReachedFrom: (data: SarObjectData | undefined) => SarReachedFrom | undefined;
  onToggle: (reachedFrom?: SarReachedFrom) => void;
  onGoTo: (object: SarObjectRef) => void;
  suggestion: SarSuggestion | null;
  onSuggestionChange?: (state: 'suggested' | 'excluded') => void;
};

/** Ingested values remain read-only, including those used as context. */
function ActiveObject({
  autoAdded,
  onDeclare,
  table,
  objectId,
  label,
  knownData,
  selected,
  candidate,
  disabled,
  findReachedFrom,
  onToggle,
  onGoTo,
  suggestion,
  onSuggestionChange,
}: ActiveObjectProps) {
  const { t } = useTranslation(['sar', 'common']);
  const [preview, setPreview] = useState<SarObjectRef | null>(null);
  const detailsQuery = useObjectDetailsQuery(table.name, objectId, knownData === undefined);
  const data = knownData ?? detailsQuery.data?.data;
  const reachedFrom = selected || candidate ? undefined : findReachedFrom(data);
  const canToggle = selected || candidate || reachedFrom !== undefined;
  const unreachable = !canToggle && !(data === undefined && detailsQuery.isPending);

  return (
    <div className="flex flex-col gap-sm">
      {suggestion ? (
        <Callout color={suggestion.state === 'excluded' ? 'grey' : 'purple'} icon="ai-stars" bordered>
          <div className="flex flex-1 flex-col gap-xs">
            <span>
              {t(
                suggestion.state === 'excluded'
                  ? 'sar:inputs.table.excluded_reason'
                  : suggestion.state === 'included'
                    ? 'sar:inputs.table.included_reason'
                    : 'sar:inputs.table.suggested_reason',
                { reason: suggestion.reason },
              )}
            </span>
            {suggestion.sources.length > 0 ? (
              <SarCitations citations={suggestion.sources} onJumpToObject={onGoTo} />
            ) : null}
            {!disabled && !selected && suggestion.state !== 'included' && onSuggestionChange ? (
              <div className="flex flex-wrap gap-xs">
                {suggestion.state === 'suggested' ? (
                  <>
                    <Button size="small" variant="primary" onClick={() => onToggle()}>
                      {t('sar:inputs.table.include')}
                    </Button>
                    <Button size="small" variant="secondary" onClick={() => onSuggestionChange('excluded')}>
                      {t('sar:inputs.table.exclude')}
                    </Button>
                  </>
                ) : (
                  <Button size="small" variant="secondary" onClick={() => onSuggestionChange('suggested')}>
                    {t('sar:inputs.table.restore')}
                  </Button>
                )}
              </div>
            ) : null}
          </div>
        </Callout>
      ) : null}
      {autoAdded ? <p className="text-xs text-grey-secondary">{t('sar:inputs.table.context_hint')}</p> : null}
      {selected && disabled ? null : (
        <div className="flex items-center justify-between gap-sm">
          {autoAdded ? (
            <Button data-test="sar-object-declare" size="small" variant="primary" onClick={onDeclare}>
              {t('sar:inputs.table.declare')}
            </Button>
          ) : selected ? (
            <span />
          ) : (
            <p className="text-s text-grey-secondary">
              {t(unreachable && !disabled ? 'sar:inputs.table.not_reachable' : 'sar:inputs.table.not_selected')}
            </p>
          )}
          {disabled || !canToggle ? null : (
            <Button
              data-test="sar-object-toggle"
              variant="secondary"
              size="small"
              onClick={() => onToggle(reachedFrom)}
            >
              <Icon icon={selected ? 'cross' : 'plus'} className="size-4" />
              {selected ? t('sar:inputs.table.remove_object') : t('sar:inputs.table.add_object')}
            </Button>
          )}
        </div>
      )}
      {data === undefined ? (
        detailsQuery.isPending ? (
          <Spinner className="size-5" />
        ) : (
          <p className="text-grey-secondary">{t('common:global_error')}</p>
        )
      ) : (
        <dl
          aria-label={t('sar:inputs.table.fields', { object: label })}
          className="flex flex-col rounded-lg border border-grey-border py-xs"
        >
          {table.fields.map((field) => {
            const value = data[field.name];
            const reference = referenceOf(table, field, value);
            return (
              <div
                key={field.name}
                className="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)] items-center gap-md px-sm py-xs"
              >
                <dt className="flex min-w-0 flex-col">
                  <span className="text-s font-medium">{field.name}</span>
                  {field.description ? (
                    <span className="truncate text-xs text-grey-secondary">{field.description}</span>
                  ) : null}
                </dt>
                <dd className="flex min-w-0 items-center gap-xs">
                  <div className="min-w-0 flex-1 rounded-md bg-grey-background-light px-sm py-xs">
                    <DataFieldValue
                      field={field}
                      value={toDataFieldValue(value)}
                      currency={currencyOf(table, field, data)}
                    />
                  </div>
                  {reference ? (
                    <>
                      <Button
                        variant="secondary"
                        mode="icon"
                        size="small"
                        aria-label={t('sar:inputs.table.preview', { table: reference.table, id: reference.objectId })}
                        onClick={() => setPreview(reference)}
                      >
                        <Icon icon="eye" className="size-4" />
                      </Button>
                      <Button
                        data-test="sar-object-go-to"
                        data-sar-object={reference.objectId}
                        variant="secondary"
                        mode="icon"
                        size="small"
                        aria-label={t('sar:inputs.table.go_to', { table: reference.table, id: reference.objectId })}
                        onClick={() => onGoTo(reference)}
                      >
                        <Icon icon="arrow-right" className="size-4" />
                      </Button>
                    </>
                  ) : null}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      {preview ? (
        <IngestedObjectDetailModal
          tableName={preview.table}
          objectId={preview.objectId}
          onClose={() => setPreview(null)}
        />
      ) : null}
    </div>
  );
}

function nonEmptyData(data: SarObjectData | undefined): SarObjectData | undefined {
  return data && Object.keys(data).length > 0 ? data : undefined;
}

/** A primitive DataField can format. Objects stay readable as JSON. */
function toDataFieldValue(value: DataModelObjectValue | undefined): string | number | boolean | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  if (typeof value === 'object') return JSON.stringify(value);
  return value;
}

function currencyOf(table: TableModel, field: DataModelField, data: SarObjectData): string | undefined {
  const linked = resolveFieldCurrency(field, table.fields, data);
  if (linked) return linked;
  const currencyField = table.fields.find((candidate) => candidate.semanticType === 'currency_code');
  const raw = currencyField ? data[currencyField.name] : undefined;
  return typeof raw === 'string' && raw.length > 0 ? raw : undefined;
}

/** A field holding the `object_id` of another table's row, through a link of the data model. */
function referenceOf(
  table: TableModel,
  field: DataModelField,
  value: DataModelObjectValue | undefined,
): SarObjectRef | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const link = table.linksToSingle.find((l) => l.childFieldName === field.name && l.parentFieldName === 'object_id');
  return link && value !== '' ? { table: link.parentTableName, objectId: String(value) } : null;
}
