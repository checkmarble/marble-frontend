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
  type SarCandidate,
  type SarObjectData,
  type SarObjectRef,
  type SarReachedFrom,
  type SarSelectedObject,
} from '@app-builder/models/sar';
import { useObjectDetailsQuery } from '@app-builder/queries/data/get-object-details';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Tabs } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarAddObjectMenu } from './SarAddObjectMenu';

type SarTableTabProps = {
  sarId: string;
  dataModel: DataModel;
  table: TableModel;
  candidates: SarCandidate[];
  selection: SarSelectedObject[];
  disabled: boolean;
  activeObjectId: string | undefined;
  onActiveObjectChange: (objectId: string) => void;
  onGoTo: (object: SarObjectRef) => void;
  onToggle: (object: SarObjectRef, reachedFrom?: SarReachedFrom) => void;
};

/** One data-model table of the Inputs: its selected objects as chips, then the fields of the active one. */
export function SarTableTab({
  sarId,
  dataModel,
  table,
  candidates,
  selection,
  disabled,
  activeObjectId,
  onActiveObjectChange,
  onGoTo,
  onToggle,
}: SarTableTabProps) {
  const { t } = useTranslation(['sar']);
  const selected = selection.filter((s) => s.table === table.name);
  const pivotIds = new Set(
    candidates.filter((c) => c.table === table.name && c.reason === 'pivot').map((c) => c.objectId),
  );
  const activeId = activeObjectId ?? selected[0]?.objectId;
  const activeSelected = selected.find((s) => s.objectId === activeId);
  const chipLabel = (objectId: string) =>
    pivotIds.has(objectId) ? t('sar:inputs.table.pivot', { id: objectId }) : objectId;

  return (
    <section className="flex flex-col gap-md">
      <Callout color="purple" icon="lightbulb">
        {t('sar:inputs.table.help')}
      </Callout>
      <div className="flex flex-wrap items-center gap-sm">
        <span className="text-s text-grey-secondary">{t('sar:inputs.table.object')}</span>
        {selected.length > 0 || activeId ? (
          <Tabs color="grey" variant="fluid" value={activeId} onValueChange={onActiveObjectChange}>
            {selected.map((s) => (
              <Tabs.Button key={s.objectId} value={s.objectId}>
                {chipLabel(s.objectId)}
              </Tabs.Button>
            ))}
            {activeId && !activeSelected ? (
              <Tabs.Button value={activeId} className="border-dashed">
                {chipLabel(activeId)}
              </Tabs.Button>
            ) : null}
          </Tabs>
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
              onAdd={(object, reachedFrom) => {
                onToggle(object, reachedFrom);
                onActiveObjectChange(object.objectId);
              }}
            />
          </div>
        )}
      </div>
      {activeId ? (
        <ActiveObject
          dataModel={dataModel}
          table={table}
          objectId={activeId}
          knownData={
            nonEmptyData(activeSelected?.snapshot) ??
            nonEmptyData(candidates.find((c) => c.table === table.name && c.objectId === activeId)?.data)
          }
          selected={activeSelected !== undefined}
          disabled={disabled}
          onToggle={() => onToggle({ table: table.name, objectId: activeId })}
          onGoTo={onGoTo}
        />
      ) : null}
    </section>
  );
}

type ActiveObjectProps = {
  dataModel: DataModel;
  table: TableModel;
  objectId: string;
  knownData: SarObjectData | undefined;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
  onGoTo: (object: SarObjectRef) => void;
};

/** The fields of one object, read-only and in the data model's order, so every object of a table reads the same. */
function ActiveObject({
  dataModel,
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
          {selected ? <span /> : <p className="text-s text-grey-secondary">{t('sar:inputs.table.not_selected')}</p>}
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
        <dl
          aria-label={t('sar:inputs.table.fields', { table: table.name, id: objectId })}
          className="border-grey-border flex flex-col rounded-lg border"
        >
          {table.fields.map((field) => {
            const value = data[field.name];
            const reference = referenceOf(table, field, value);
            return (
              <div
                key={field.name}
                className="border-grey-border grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-center gap-md border-b px-md py-sm last:border-b-0"
              >
                <dt className="flex min-w-0 flex-col">
                  <span className="text-s font-medium">{field.name}</span>
                  {field.description ? (
                    <span className="truncate text-xs text-grey-secondary">{field.description}</span>
                  ) : null}
                </dt>
                <dd className="flex min-w-0 items-center gap-xs">
                  <DataFieldValue
                    field={field}
                    value={toDataFieldValue(value)}
                    currency={currencyOf(table, field, data)}
                  />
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
