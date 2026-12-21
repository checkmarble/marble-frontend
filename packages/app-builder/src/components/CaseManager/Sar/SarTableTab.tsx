import { Callout } from '@app-builder/components/Callout';
import { DataFieldValue } from '@app-builder/components/Data/DataVisualisation/DataField';
import { resolveFieldCurrency } from '@app-builder/components/Data/DataVisualisation/DataFields';
import { IngestedObjectDetailModal } from '@app-builder/components/Data/IngestedObjectDetailModal';
import { Spinner } from '@app-builder/components/Spinner';
import { type DataModelField, type DataModelObjectValue, type TableModel } from '@app-builder/models/data-model';
import {
  type SarCandidate,
  type SarFieldTarget,
  type SarObjectData,
  type SarObjectRef,
  type SarReachedFrom,
  type SarSelectedObject,
  type SarSuggestion,
} from '@app-builder/models/sar';
import { useObjectDetailsQuery } from '@app-builder/queries/data/get-object-details';
import { useSarInputMappingsQuery } from '@app-builder/queries/sar/input-mappings';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import type { ColumnDef } from '@tanstack/react-table';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MarbleTableFeatures } from 'ui-design-system';
import { Button, Checkbox, Input, Table, Tabs, Tag, useTable } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarAddObjectMenu } from './SarAddObjectMenu';
import { SarCitations } from './SarCaseAgentChat';
import { SarColumnPicker, type SarFieldGroup } from './SarColumnPicker';

type SarTableTabProps = {
  sarId: string;
  formatKey: string;
  table: TableModel;
  candidates: SarCandidate[];
  selection: SarSelectedObject[];
  disabled: boolean;
  activeObjectId: string | undefined;
  onActiveObjectChange: (objectId?: string) => void;
  onGoTo: (object: SarObjectRef) => void;
  onToggle: (object: SarObjectRef, reachedFrom?: SarReachedFrom, promote?: boolean, snapshot?: SarObjectData) => void;
  onSuggestionChange?: (object: SarObjectRef, state: 'suggested' | 'excluded') => void;
};

type SarTableFilter = 'all' | 'suggested' | 'declared' | 'context';

/** Show a single object in SAR order or select several objects from a table. */
export function SarTableTab({
  sarId,
  formatKey,
  table,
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
  const declared = selected.filter((s) => !s.contextOnly);
  const context = selected.filter((s) => s.contextOnly);
  const mappings = useSarInputMappingsQuery(formatKey);
  const [filter, setFilter] = useState<SarTableFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [columnOverrides, setColumnOverrides] = useState<Record<string, boolean>>({});
  const available = candidates.filter((candidate) => candidate.table === table.name);
  const currentIds = [...new Set([...selected.map((s) => s.objectId), ...available.map((c) => c.objectId)])];
  // Rows keep the order of their first appearance: a toggle reorders the selection and
  // refetches the candidates, which must not move rows under the analyst's cursor.
  const [rowOrder, setRowOrder] = useState(currentIds);
  const knownIds = new Set(rowOrder);
  const newIds = currentIds.filter((id) => !knownIds.has(id));
  if (newIds.length > 0) setRowOrder([...rowOrder, ...newIds]);
  const currentIdSet = new Set(currentIds);
  const ids = [...rowOrder.filter((id) => currentIdSet.has(id)), ...newIds];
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
  const fieldMappings = mappings.data?.[table.name] ?? {};
  const groups: ReadonlyArray<SarFieldGroup> = [
    { key: 'required', fields: table.fields.filter((f) => fieldMappings[f.name]?.required) },
    { key: 'optional', fields: table.fields.filter((f) => fieldMappings[f.name]?.required === false) },
    { key: 'context', fields: table.fields.filter((f) => !fieldMappings[f.name]) },
  ];
  for (const group of groups)
    group.fields.sort((a, b) => (fieldMappings[a.name]?.order ?? 0) - (fieldMappings[b.name]?.order ?? 0));

  const hasMappedFields = groups.some(
    (group) => group.key !== 'context' && group.fields.some((field) => field.name !== 'object_id'),
  );
  const defaultVisible = (groupKey: SarFieldGroup['key']) => groupKey !== 'context' || !hasMappedFields;

  const visibleFieldNames = new Set<string>();
  let totalPickableColumns = 0;
  for (const group of groups) {
    for (const field of group.fields) {
      if (field.name === 'object_id') continue;
      totalPickableColumns++;
      const isVisible = columnOverrides[field.name] ?? defaultVisible(group.key);
      if (isVisible) visibleFieldNames.add(field.name);
    }
  }
  const columns = groups.flatMap((group) => group.fields).filter((field) => visibleFieldNames.has(field.name));
  const hiddenColumnCount = totalPickableColumns - columns.length;
  const hasCustomVisibility = Object.keys(columnOverrides).length > 0;

  const toggleColumn = (fieldName: string) => {
    setColumnOverrides((prev) => {
      const next = !visibleFieldNames.has(fieldName);
      return { ...prev, [fieldName]: next };
    });
  };

  const toggleContextGroup = (show: boolean) => {
    const contextFields = groups.find((group) => group.key === 'context')?.fields ?? [];
    setColumnOverrides((prev) => {
      const next = { ...prev };
      for (const field of contextFields) {
        if (field.name !== 'object_id') next[field.name] = show;
      }
      return next;
    });
  };

  const toggle = (objectId: string, promote?: boolean) => {
    const entry = selectedById.get(objectId);
    const candidate = candidateById.get(objectId);
    const reachedFrom = entry?.reachedFrom ?? candidate?.reachedFrom;
    const snapshot = nonEmptyData(entry?.snapshot) ?? nonEmptyData(candidate?.data);
    onToggle({ table: table.name, objectId }, reachedFrom ?? undefined, promote, snapshot);
  };

  if (mappings.isPending) return <Spinner className="size-5" />;
  if (mappings.isError) return <p className="text-red-primary">{t('common:global_error')}</p>;

  const filterIds =
    filter === 'declared'
      ? declared.map((s) => s.objectId)
      : filter === 'context'
        ? context.map((s) => s.objectId)
        : filter === 'suggested'
          ? suggestedIds
          : ids;

  const baseRows: ObjectRow[] = filterIds.map((id) => {
    const entry = selectedById.get(id);
    const candidate = candidateById.get(id);
    return {
      id,
      entry,
      pivot: candidate?.reason === 'pivot',
      data: nonEmptyData(entry?.snapshot) ?? candidate?.data ?? {},
      suggestion: suggestionOf(id),
    };
  });

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const visibleRows = trimmedQuery ? baseRows.filter((row) => matchesRowSearch(row, trimmedQuery)) : baseRows;

  return (
    <section className="flex min-w-0 flex-col gap-md">
      <Callout color="purple" icon="lightbulb">
        {t(many ? 'sar:inputs.table.many_help' : 'sar:inputs.table.help')}
      </Callout>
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
              groups={groups}
              mappings={fieldMappings}
              visibleFieldNames={visibleFieldNames}
              hasCustomVisibility={hasCustomVisibility}
              onToggleField={toggleColumn}
              onToggleContextGroup={toggleContextGroup}
              onReset={() => setColumnOverrides({})}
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
                ? t('sar:inputs.table.pivot', { id: activeId })
                : activeId}
            </Tag>
            {activeSelected ? (
              <Tag color={activeSelected.contextOnly ? 'grey' : 'green'}>
                {t(activeSelected.contextOnly ? 'sar:inputs.table.context' : 'sar:inputs.table.declared')}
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
              table={table.name}
              candidates={candidates}
              selection={selection}
              onAdd={(object, reachedFrom, data) => {
                onToggle(object, reachedFrom, true, data);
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
            <ObjectTable
              table={table}
              fields={columns}
              disabled={disabled}
              rows={visibleRows}
              onToggle={(row) => toggle(row.id, row.entry?.contextOnly)}
              onOpen={onActiveObjectChange}
              onSuggestionChange={changeSuggestion}
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-sm text-xs text-grey-secondary">
            <span>
              {t('sar:inputs.table.showing', { shown: visibleRows.length, total: baseRows.length })}
              {hiddenColumnCount > 0 ? (
                <> · {t('sar:inputs.table.hidden_columns', { count: hiddenColumnCount })}</>
              ) : null}
            </span>
          </div>
        </>
      ) : activeId ? (
        <ActiveObject
          groups={groups}
          mappings={fieldMappings}
          contextOnly={activeSelected?.contextOnly === true}
          onDeclare={() => toggle(activeId, true)}
          table={table}
          objectId={activeId}
          knownData={nonEmptyData(activeSelected?.snapshot) ?? nonEmptyData(candidateById.get(activeId)?.data)}
          selected={activeSelected !== undefined}
          disabled={disabled}
          onToggle={() => toggle(activeId)}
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
  entry?: SarSelectedObject;
  pivot: boolean;
  data: SarObjectData;
  suggestion: SarSuggestion | null;
};

function matchesRowSearch(row: ObjectRow, query: string): boolean {
  if (row.id.toLowerCase().includes(query)) return true;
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
  onOpen,
  onSuggestionChange,
}: {
  table: TableModel;
  fields: DataModelField[];
  rows: ObjectRow[];
  disabled: boolean;
  onToggle: (row: ObjectRow) => void;
  onOpen: (id: string) => void;
  onSuggestionChange?: (id: string, state: 'suggested' | 'excluded') => void;
}) {
  const { t } = useTranslation(['sar']);
  const columns: ColumnDef<MarbleTableFeatures, ObjectRow>[] = [
    {
      id: 'object_id',
      header: t('sar:inputs.table.object'),
      accessorFn: (row) => row.id,
      enableSorting: true,
      size: 180,
      cell: ({ row: { original } }) => (
        <div className="flex items-center gap-sm">
          <Checkbox
            aria-label={t('sar:inputs.table.declare_id', { id: original.id })}
            checked={!!original.entry && !original.entry.contextOnly}
            disabled={disabled}
            onCheckedChange={() => onToggle(original)}
          />
          <Button size="small" appearance="link" onClick={() => onOpen(original.id)}>
            {original.pivot ? t('sar:inputs.table.pivot', { id: original.id }) : original.id}
          </Button>
        </div>
      ),
    },
    {
      id: 'sar-status',
      header: t('sar:inputs.table.in_sar'),
      accessorFn: (row) =>
        row.entry ? (row.entry.contextOnly ? 2 : 3) : row.suggestion?.state === 'suggested' ? 1 : 0,
      enableSorting: true,
      size: 180,
      cell: ({
        row: {
          original: { id, entry, suggestion },
        },
      }) =>
        entry ? (
          <Tag size="small" color={entry.contextOnly ? 'grey' : 'green'}>
            {t(entry.contextOnly ? 'sar:inputs.table.context' : 'sar:inputs.table.declared')}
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
                  { id },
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

const fieldLabels = {
  required: 'sar:inputs.table.required_label',
  optional: 'sar:inputs.table.optional_label',
  context: 'sar:inputs.table.context',
} as const;

const groupLabels = {
  required: 'sar:inputs.table.required',
  optional: 'sar:inputs.table.optional',
  context: 'sar:inputs.table.context',
} as const;

type ActiveObjectProps = {
  groups: ReadonlyArray<SarFieldGroup>;
  mappings: Record<string, SarFieldTarget>;
  contextOnly: boolean;
  onDeclare: () => void;
  table: TableModel;
  objectId: string;
  knownData: SarObjectData | undefined;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
  onGoTo: (object: SarObjectRef) => void;
  suggestion: SarSuggestion | null;
  onSuggestionChange?: (state: 'suggested' | 'excluded') => void;
};

/** Ingested values remain read-only, including those used as context. */
function ActiveObject({
  groups,
  mappings,
  contextOnly,
  onDeclare,
  table,
  objectId,
  knownData,
  selected,
  disabled,
  onToggle,
  onGoTo,
  suggestion,
  onSuggestionChange,
}: ActiveObjectProps) {
  const { t } = useTranslation(['sar', 'common']);
  const [preview, setPreview] = useState<SarObjectRef | null>(null);
  const detailsQuery = useObjectDetailsQuery(table.name, objectId, knownData === undefined);
  const data = knownData ?? detailsQuery.data?.data;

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
                    <Button size="small" variant="primary" onClick={onToggle}>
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
      {selected && disabled ? null : (
        <div className="flex items-center justify-between gap-sm">
          {contextOnly ? (
            <Button size="small" variant="primary" onClick={onDeclare}>
              {t('sar:inputs.table.declare')}
            </Button>
          ) : selected ? (
            <span />
          ) : (
            <p className="text-s text-grey-secondary">{t('sar:inputs.table.not_selected')}</p>
          )}
          {disabled ? null : (
            <Button variant="secondary" size="small" onClick={onToggle}>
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
        groups
          .filter((group) => group.fields.length > 0)
          .map((group) => (
            <details open key={group.key} className="rounded-lg border border-grey-border">
              <summary className="cursor-pointer p-sm font-medium">
                {t(groupLabels[group.key])} · {group.fields.length}
              </summary>
              <dl
                aria-label={t('sar:inputs.table.fields', { table: table.name, id: objectId })}
                className="flex flex-col"
              >
                {group.fields.map((field) => {
                  const value = data[field.name];
                  const reference = referenceOf(table, field, value);
                  return (
                    <div
                      key={field.name}
                      className="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)] items-center gap-md px-sm py-xs"
                    >
                      <dt className="flex min-w-0 flex-col">
                        <span className="text-s font-medium">{field.name}</span>
                        {mappings[field.name] || field.description ? (
                          <span className="truncate text-xs text-grey-secondary">
                            {mappings[field.name]?.template ?? field.description}
                          </span>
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
                              aria-label={t('sar:inputs.table.preview', {
                                table: reference.table,
                                id: reference.objectId,
                              })}
                              onClick={() => setPreview(reference)}
                            >
                              <Icon icon="eye" className="size-4" />
                            </Button>
                            <Button
                              variant="secondary"
                              mode="icon"
                              size="small"
                              aria-label={t('sar:inputs.table.go_to', {
                                table: reference.table,
                                id: reference.objectId,
                              })}
                              onClick={() => onGoTo(reference)}
                            >
                              <Icon icon="arrow-right" className="size-4" />
                            </Button>
                          </>
                        ) : null}
                        <Tag size="small" color={group.key === 'required' ? 'red' : 'grey'}>
                          {t(fieldLabels[group.key])}
                        </Tag>
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </details>
          ))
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
