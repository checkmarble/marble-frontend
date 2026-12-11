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
} from '@app-builder/models/sar';
import { useObjectDetailsQuery } from '@app-builder/queries/data/get-object-details';
import { useSarInputMappingsQuery } from '@app-builder/queries/sar/input-mappings';
import type { ColumnDef } from '@tanstack/react-table';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MarbleTableFeatures } from 'ui-design-system';
import { Button, Checkbox, Table, Tabs, Tag, useTable } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarAddObjectMenu } from './SarAddObjectMenu';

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
  onToggle: (object: SarObjectRef, reachedFrom?: SarReachedFrom, promote?: boolean) => void;
};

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
}: SarTableTabProps) {
  const { t } = useTranslation(['sar', 'common']);
  const selected = selection.filter((s) => s.table === table.name);
  const declared = selected.filter((s) => !s.contextOnly);
  const context = selected.filter((s) => s.contextOnly);
  const mappings = useSarInputMappingsQuery(formatKey);
  const [filter, setFilter] = useState<'all' | 'declared' | 'context'>('all');
  const [showContext, setShowContext] = useState(false);
  const available = candidates.filter((candidate) => candidate.table === table.name);
  const ids = [...new Set([...selected.map((s) => s.objectId), ...available.map((c) => c.objectId)])];
  const many = ids.length > 1 && !activeObjectId;
  const activeId = activeObjectId ?? ids[0];
  const selectedById = new Map(selected.map((s) => [s.objectId, s]));
  const candidateById = new Map(available.map((c) => [c.objectId, c]));
  const activeSelected = activeId ? selectedById.get(activeId) : undefined;
  const fieldMappings = mappings.data?.[table.name] ?? {};
  const groups = [
    { key: 'required', fields: table.fields.filter((f) => fieldMappings[f.name]?.required) },
    { key: 'optional', fields: table.fields.filter((f) => fieldMappings[f.name]?.required === false) },
    { key: 'context', fields: table.fields.filter((f) => !fieldMappings[f.name]) },
  ] as const;
  for (const group of groups)
    group.fields.sort((a, b) => (fieldMappings[a.name]?.order ?? 0) - (fieldMappings[b.name]?.order ?? 0));
  const columns = groups
    .filter((group) => group.key !== 'context' || showContext)
    .flatMap((group) => group.fields)
    .filter((f) => f.name !== 'object_id');
  const hasContextColumns = groups.some(
    (group) => group.key === 'context' && group.fields.some((field) => field.name !== 'object_id'),
  );
  const toggle = (objectId: string, promote?: boolean) => {
    const reachedFrom = selectedById.get(objectId)?.reachedFrom ?? candidateById.get(objectId)?.reachedFrom;
    onToggle({ table: table.name, objectId }, reachedFrom ?? undefined, promote);
  };

  if (mappings.isPending) return <Spinner className="size-5" />;
  if (mappings.isError) return <p className="text-red-primary">{t('common:global_error')}</p>;

  return (
    <section className="flex min-w-0 flex-col gap-md">
      <Callout color="purple" icon="lightbulb">
        {t(many ? 'sar:inputs.table.many_help' : 'sar:inputs.table.help')}
      </Callout>
      <div className="flex flex-wrap items-center gap-sm">
        {many ? (
          <Tabs
            variant="fluid"
            value={filter}
            onValueChange={(tab) => {
              if (tab === 'all' || tab === 'declared' || tab === 'context') setFilter(tab);
            }}
          >
            <Tabs.Button value="all">{t('sar:inputs.table.all', { count: ids.length })}</Tabs.Button>
            <Tabs.Button value="declared">{t('sar:inputs.table.declared_tab', { count: declared.length })}</Tabs.Button>
            <Tabs.Button value="context">{t('sar:inputs.table.context_tab', { count: context.length })}</Tabs.Button>
          </Tabs>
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
            {activeSelected?.contextOnly ? <Tag color="grey">{t('sar:inputs.table.auto_context')}</Tag> : null}
          </>
        ) : (
          <span className="text-s text-grey-secondary">{t('sar:inputs.table.empty', { table: table.name })}</span>
        )}
        {many && hasContextColumns ? (
          <Button
            size="small"
            appearance="link"
            aria-pressed={showContext}
            onClick={() => setShowContext(!showContext)}
          >
            {t('sar:inputs.table.context_columns')}
          </Button>
        ) : null}
        {disabled ? null : (
          <div className="ms-auto">
            <SarAddObjectMenu
              sarId={sarId}
              table={table.name}
              candidates={candidates}
              selection={selection}
              onAdd={(object, reachedFrom) => {
                onToggle(object, reachedFrom);
                onActiveObjectChange(object.objectId);
              }}
            />
          </div>
        )}
      </div>
      {many ? (
        <ObjectTable
          table={table}
          fields={columns}
          disabled={disabled}
          rows={(filter === 'declared'
            ? declared.map((s) => s.objectId)
            : filter === 'context'
              ? context.map((s) => s.objectId)
              : ids
          ).map((id) => {
            const entry = selectedById.get(id);
            const candidate = candidateById.get(id);
            return {
              id,
              entry,
              pivot: candidate?.reason === 'pivot',
              data: nonEmptyData(entry?.snapshot) ?? candidate?.data ?? {},
            };
          })}
          onToggle={(row) => toggle(row.id, row.entry?.contextOnly)}
          onOpen={onActiveObjectChange}
        />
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
};

function ObjectTable({
  table,
  fields,
  rows,
  disabled,
  onToggle,
  onOpen,
}: {
  table: TableModel;
  fields: DataModelField[];
  rows: ObjectRow[];
  disabled: boolean;
  onToggle: (row: ObjectRow) => void;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation(['sar']);
  const columns: ColumnDef<MarbleTableFeatures, ObjectRow>[] = [
    {
      id: 'object_id',
      header: t('sar:inputs.table.object'),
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
      size: 180,
      cell: ({
        row: {
          original: { entry },
        },
      }) =>
        entry ? (
          <Tag size="small" color={entry.contextOnly ? 'grey' : 'green'}>
            {t(entry.contextOnly ? 'sar:inputs.table.auto_context' : 'sar:inputs.table.declared')}
          </Tag>
        ) : (
          '—'
        ),
    },
    ...fields.map(
      (field): ColumnDef<MarbleTableFeatures, ObjectRow> => ({
        id: field.id,
        header: field.name,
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
  const objectTable = useTable({ data: rows, columns, getRowId: (row) => row.id });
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
  groups: ReadonlyArray<{ key: 'required' | 'optional' | 'context'; fields: DataModelField[] }>;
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
}: ActiveObjectProps) {
  const { t } = useTranslation(['sar', 'common']);
  const [preview, setPreview] = useState<SarObjectRef | null>(null);
  const detailsQuery = useObjectDetailsQuery(table.name, objectId, knownData === undefined);
  const data = knownData ?? detailsQuery.data?.data;

  return (
    <div className="flex flex-col gap-sm">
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
