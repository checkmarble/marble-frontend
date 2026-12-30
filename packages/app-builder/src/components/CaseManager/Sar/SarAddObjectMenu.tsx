import { Spinner } from '@app-builder/components/Spinner';
import { type TableModel } from '@app-builder/models/data-model';
import {
  groupSarLinkedObjects,
  type SarCandidate,
  type SarCandidateReason,
  type SarLinkedObject,
  type SarLinkSource,
  type SarObjectData,
  type SarObjectRef,
  type SarReachedFrom,
  type SarSelectedObject,
  sarLinksTo,
  sarObjectKey,
} from '@app-builder/models/sar';
import { useSarLinkedObjectsQuery } from '@app-builder/queries/sar/navigate';
import { type ParseKeys } from 'i18next';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Popover, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { type SarObjectLabels } from './useSarObjectLabels';

const PREVIEW_FIELDS = 3;

const candidateReasonKey = {
  trigger_object: 'sar:inputs.add.reason.trigger_object',
  pivot: 'sar:inputs.add.reason.pivot',
  case_entity: 'sar:inputs.add.reason.case_entity',
  linked: 'sar:inputs.add.reason.linked',
} as const satisfies Record<SarCandidateReason, ParseKeys<['sar']>>;

/** A source holds a reference to the object (`to_single`), or the object refers to the source (`to_many`). */
const sourceKeys = {
  to_single: { one: 'sar:inputs.add.appears_in', many: 'sar:inputs.add.appears_in_many' },
  to_many: { one: 'sar:inputs.add.linked_to', many: 'sar:inputs.add.linked_to_many' },
} as const satisfies Record<SarLinkSource['kind'], Record<'one' | 'many', ParseKeys<['sar']>>>;

type AddObject = (object: SarObjectRef, reachedFrom?: SarReachedFrom, data?: SarObjectData) => void;

type SarAddObjectMenuProps = {
  sarId: string;
  table: TableModel;
  objectLabels: SarObjectLabels;
  candidates: SarCandidate[];
  selection: SarSelectedObject[];
  onAdd: AddObject;
};

/** Adds an object of `table`: from the backend's candidates, or from the objects their links lead to. */
export function SarAddObjectMenu({ sarId, table, objectLabels, candidates, selection, onAdd }: SarAddObjectMenuProps) {
  const { t } = useTranslation(['sar']);
  const [open, setOpen] = useState(false);
  const selectedByKey = new Map(selection.map((entry) => [sarObjectKey(entry), entry]));
  const suggested = candidates.filter((c) => c.table === table.name && !selectedByKey.has(sarObjectKey(c)));
  const sources = sarLinksTo(candidates, table.name);
  const add: AddObject = (object, reachedFrom, data) => {
    onAdd({ table: object.table, objectId: object.objectId }, reachedFrom, data);
    setOpen(false);
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button data-test="sar-add-object-menu" appearance="link">
          <Icon icon="plus" className="size-4" />
          {t('sar:inputs.table.add', { table: table.alias || table.name })}
        </Button>
      </Popover.Trigger>
      <Popover.Content
        align="end"
        sideOffset={8}
        className="flex max-h-[420px] w-[420px] flex-col gap-md overflow-y-auto p-md"
      >
        {suggested.length === 0 && sources.length === 0 ? (
          <p className="text-s text-grey-secondary">{t('sar:inputs.add.nothing')}</p>
        ) : null}
        {suggested.length > 0 ? (
          <section className="flex flex-col gap-xs">
            <Typo variant="subtitle1">{t('sar:inputs.add.suggested')}</Typo>
            <ul className="flex flex-col gap-xs">
              {suggested.map((candidate) => {
                const label = objectLabels.labelOf(candidate);
                return (
                  <li key={sarObjectKey(candidate)} className="flex items-center gap-sm">
                    <ObjectSummary
                      label={label}
                      preview={dataPreview(table, candidate.data)}
                      tag={t(candidateReasonKey[candidate.reason])}
                    />
                    <AddButton
                      label={t('sar:inputs.add.add_object', { object: label })}
                      objectId={candidate.objectId}
                      onClick={() => add(candidate, candidate.reachedFrom ?? undefined, candidate.data)}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
        {sources.length > 0 ? (
          <section className="flex flex-col gap-xs">
            <Typo variant="subtitle1">{t('sar:inputs.add.linked')}</Typo>
            <LinkedObjects
              sarId={sarId}
              table={table}
              sources={sources}
              selectedByKey={selectedByKey}
              objectLabels={objectLabels}
              onAdd={add}
            />
          </section>
        ) : null}
      </Popover.Content>
    </Popover.Root>
  );
}

function dataPreview(table: TableModel, data: SarObjectData): string {
  const references = new Set(table.linksToSingle.map((link) => link.childFieldName));
  const fieldLabels = new Map(table.fields.map((field) => [field.name, field.alias || field.name]));
  return Object.entries(data)
    .filter(
      ([key, value]) =>
        key !== 'object_id' && !references.has(key) && (typeof value === 'string' || typeof value === 'number'),
    )
    .slice(0, PREVIEW_FIELDS)
    .map(([key, value]) => `${fieldLabels.get(key) ?? key}: ${value}`)
    .join(' · ');
}

function ObjectSummary({
  label,
  preview,
  tag,
  children,
}: {
  label: string;
  preview: string;
  tag?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <span className="text-s font-medium">
        {label}
        {tag ? <span className="text-xs font-normal text-grey-secondary"> · {tag}</span> : null}
      </span>
      <span className="truncate text-xs text-grey-secondary">{preview}</span>
      {children}
    </div>
  );
}

function AddButton({
  label,
  objectId,
  sourceId,
  onClick,
}: {
  label: string;
  objectId: string;
  sourceId?: string;
  onClick: () => void;
}) {
  const { t } = useTranslation(['sar']);
  return (
    <Button
      data-test="sar-add-object"
      data-sar-object={objectId}
      data-sar-source={sourceId}
      variant="secondary"
      size="small"
      aria-label={label}
      onClick={onClick}
    >
      {t('sar:inputs.add.add')}
    </Button>
  );
}

function LinkedObjects({
  sarId,
  table,
  sources,
  selectedByKey,
  objectLabels,
  onAdd,
}: {
  sarId: string;
  table: TableModel;
  sources: SarLinkSource[];
  selectedByKey: ReadonlyMap<string, SarSelectedObject>;
  objectLabels: SarObjectLabels;
  onAdd: AddObject;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const { idsOf, labelOf, numberOf, keepNumbers } = objectLabels;
  const linkedQuery = useSarLinkedObjectsQuery(sarId, sources);
  const pages = linkedQuery.data?.pages ?? [];
  const objects = groupSarLinkedObjects(pages.flatMap((page) => page.results));
  const unlisted = objects.filter((object) => numberOf(object) === undefined);

  // A number shown here must not go to another object once the menu closes.
  useEffect(() => {
    if (unlisted.length > 0) keepNumbers(unlisted);
  });

  if (linkedQuery.isPending) return <Spinner className="size-4" />;
  if (linkedQuery.isError && !linkedQuery.data) {
    return <p className="text-xs text-grey-secondary">{t('common:global_error')}</p>;
  }
  const failed = linkedQuery.isError || pages.some((page) => page.incomplete);

  return (
    <>
      {objects.length > 0 ? (
        <ul className="flex flex-col gap-sm">
          {objects.map((object) => {
            const unlistedIndex = unlisted.indexOf(object);
            return (
              <LinkedObjectRow
                key={sarObjectKey(object)}
                object={object}
                label={
                  unlistedIndex === -1 ? labelOf(object) : labelOf(object, idsOf(table.name).length + unlistedIndex + 1)
                }
                preview={dataPreview(table, object.data)}
                existing={selectedByKey.get(sarObjectKey(object))}
                labelOf={labelOf}
                onAdd={onAdd}
              />
            );
          })}
        </ul>
      ) : failed || linkedQuery.hasNextPage ? null : (
        <p className="text-xs text-grey-secondary">{t('sar:inputs.add.no_linked')}</p>
      )}
      {failed ? <p className="text-xs text-grey-secondary">{t('common:global_error')}</p> : null}
      {linkedQuery.hasNextPage ? (
        <Button
          variant="secondary"
          size="small"
          className="self-start"
          disabled={linkedQuery.isFetching}
          onClick={() => linkedQuery.fetchNextPage()}
        >
          {t('common:load_more_results')}
        </Button>
      ) : null}
    </>
  );
}

function LinkedObjectRow({
  object,
  label,
  preview,
  existing,
  labelOf,
  onAdd,
}: {
  object: SarLinkedObject;
  label: string;
  preview: string;
  existing: SarSelectedObject | undefined;
  labelOf: (object: SarObjectRef) => string;
  onAdd: AddObject;
}) {
  const { t } = useTranslation(['sar']);
  const declared = existing !== undefined && !existing.autoAdded;
  const onlySource = object.sources.length === 1 ? object.sources[0] : undefined;
  const addButton = (source: SarLinkSource) => (
    <AddButton
      label={t('sar:inputs.add.add_object_from', { object: label, source: labelOf(source.from) })}
      objectId={object.objectId}
      sourceId={source.from.objectId}
      onClick={() => onAdd(object, { ...source.from, link: source.link }, object.data)}
    />
  );

  return (
    <li className="flex flex-col">
      <div className="flex items-center gap-sm">
        <ObjectSummary
          label={label}
          preview={preview}
          tag={existing?.autoAdded ? t('sar:inputs.table.context') : undefined}
        >
          {onlySource ? (
            <span className="text-xs text-grey-secondary">
              {t(sourceKeys[onlySource.kind].one, { object: labelOf(onlySource.from) })}
            </span>
          ) : null}
        </ObjectSummary>
        {declared ? (
          <span className="text-xs text-grey-secondary">{t('sar:inputs.add.added')}</span>
        ) : onlySource ? (
          addButton(onlySource)
        ) : null}
      </div>
      {onlySource
        ? null
        : (['to_single', 'to_many'] as const).map((kind) => {
            const ofKind = object.sources.filter((source) => source.kind === kind);
            if (ofKind.length === 0) return null;
            return (
              <div key={kind} className="flex flex-col gap-2xs text-xs text-grey-secondary">
                <span>{t(sourceKeys[kind].many)}</span>
                <ul className="flex flex-col gap-2xs ps-md">
                  {ofKind.map((source) => (
                    <li key={sarObjectKey(source.from)} className="flex items-center justify-between gap-sm">
                      <span className="min-w-0 truncate">{labelOf(source.from)}</span>
                      {declared ? null : addButton(source)}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
    </li>
  );
}
