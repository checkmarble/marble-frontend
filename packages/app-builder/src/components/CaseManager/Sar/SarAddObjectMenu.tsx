import { Spinner } from '@app-builder/components/Spinner';
import {
  type SarCandidate,
  type SarCandidateReason,
  type SarLinkSource,
  type SarObjectData,
  type SarObjectRef,
  type SarReachedFrom,
  type SarSelectedObject,
  sarLinksTo,
  sarObjectKey,
} from '@app-builder/models/sar';
import { useSarNavigateQuery } from '@app-builder/queries/sar/navigate';
import { type ParseKeys } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Popover, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';

const PREVIEW_FIELDS = 3;

const candidateReasonKey = {
  trigger_object: 'sar:inputs.add.reason.trigger_object',
  pivot: 'sar:inputs.add.reason.pivot',
  case_entity: 'sar:inputs.add.reason.case_entity',
  linked: 'sar:inputs.add.reason.linked',
} as const satisfies Record<SarCandidateReason, ParseKeys<['sar']>>;

type SarAddObjectMenuProps = {
  sarId: string;
  table: string;
  candidates: SarCandidate[];
  selection: SarSelectedObject[];
  onAdd: (object: SarObjectRef, reachedFrom?: SarReachedFrom, data?: SarObjectData) => void;
};

/** Adds an object of `table`: from the backend's candidates, or by following a link of a candidate. */
export function SarAddObjectMenu({ sarId, table, candidates, selection, onAdd }: SarAddObjectMenuProps) {
  const { t } = useTranslation(['sar']);
  const [open, setOpen] = useState(false);
  const selectedByKey = new Map(selection.map((entry) => [sarObjectKey(entry), entry]));
  const suggested = candidates.filter((c) => c.table === table && !selectedByKey.has(sarObjectKey(c)));
  const links = sarLinksTo(candidates, table);
  const add = (object: SarObjectRef, reachedFrom?: SarReachedFrom, data?: SarObjectData) => {
    onAdd({ table: object.table, objectId: object.objectId }, reachedFrom, data);
    setOpen(false);
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button appearance="link">
          <Icon icon="plus" className="size-4" />
          {t('sar:inputs.table.add', { table })}
        </Button>
      </Popover.Trigger>
      <Popover.Content
        align="end"
        sideOffset={8}
        className="flex max-h-[420px] w-[420px] flex-col gap-md overflow-y-auto p-md"
      >
        {suggested.length === 0 && links.length === 0 ? (
          <p className="text-s text-grey-secondary">{t('sar:inputs.add.nothing')}</p>
        ) : null}
        {suggested.length > 0 ? (
          <section className="flex flex-col gap-xs">
            <Typo variant="subtitle1">{t('sar:inputs.add.suggested')}</Typo>
            <ul className="flex flex-col gap-xs">
              {suggested.map((candidate) => (
                <ObjectRow
                  key={sarObjectKey(candidate)}
                  object={candidate}
                  data={candidate.data}
                  tag={t(candidateReasonKey[candidate.reason])}
                  onAdd={() => add(candidate, candidate.reachedFrom ?? undefined, candidate.data)}
                />
              ))}
            </ul>
          </section>
        ) : null}
        {links.length > 0 ? (
          <section className="flex flex-col gap-xs">
            <Typo variant="subtitle1">{t('sar:inputs.add.linked')}</Typo>
            <ul className="flex flex-col gap-xs">
              {links.map((source) => (
                <LinkSource
                  key={`${sarObjectKey(source.from)}/${source.link}`}
                  sarId={sarId}
                  source={source}
                  selectedByKey={selectedByKey}
                  onAdd={add}
                />
              ))}
            </ul>
          </section>
        ) : null}
      </Popover.Content>
    </Popover.Root>
  );
}

function dataPreview(data: SarObjectData): string {
  return Object.entries(data)
    .filter(([key, value]) => key !== 'object_id' && (typeof value === 'string' || typeof value === 'number'))
    .slice(0, PREVIEW_FIELDS)
    .map(([key, value]) => `${key}: ${value}`)
    .join(' · ');
}

function ObjectRow({
  object,
  data,
  tag,
  onAdd,
}: {
  object: SarObjectRef;
  data: SarObjectData;
  tag?: string;
  onAdd: (() => void) | null;
}) {
  const { t } = useTranslation(['sar']);
  return (
    <li className="flex items-center gap-sm">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-s font-medium">
          {object.objectId}
          {tag ? <span className="text-xs font-normal text-grey-secondary"> · {tag}</span> : null}
        </span>
        <span className="truncate text-xs text-grey-secondary">{dataPreview(data)}</span>
      </div>
      {onAdd ? (
        <Button
          variant="secondary"
          size="small"
          aria-label={t('sar:inputs.add.add_object', { table: object.table, id: object.objectId })}
          onClick={onAdd}
        >
          {t('sar:inputs.add.add')}
        </Button>
      ) : (
        <span className="text-xs text-grey-secondary">{t('sar:inputs.add.added')}</span>
      )}
    </li>
  );
}

function LinkSource({
  sarId,
  source,
  selectedByKey,
  onAdd,
}: {
  sarId: string;
  source: SarLinkSource;
  selectedByKey: ReadonlyMap<string, SarSelectedObject>;
  onAdd: (object: SarObjectRef, reachedFrom: SarReachedFrom, data?: SarObjectData) => void;
}) {
  const { t } = useTranslation(['sar']);
  const [expanded, setExpanded] = useState(false);
  return (
    <li className="flex flex-col gap-xs">
      <Button
        variant="secondary"
        size="small"
        className="self-start"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <Icon icon="arrow-right" className="size-3" />
        {t('sar:inputs.add.follow_link', { link: source.link, table: source.from.table, id: source.from.objectId })}
      </Button>
      {expanded ? <LinkedObjects sarId={sarId} source={source} selectedByKey={selectedByKey} onAdd={onAdd} /> : null}
    </li>
  );
}

function LinkedObjects({
  sarId,
  source,
  selectedByKey,
  onAdd,
}: {
  sarId: string;
  source: SarLinkSource;
  selectedByKey: ReadonlyMap<string, SarSelectedObject>;
  onAdd: (object: SarObjectRef, reachedFrom: SarReachedFrom, data?: SarObjectData) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const navigateQuery = useSarNavigateQuery(sarId, source.from, source.link);
  const objects = navigateQuery.data?.pages.flatMap((page) => page?.objects ?? []) ?? [];
  const reachedFrom = { ...source.from, link: source.link };

  if (navigateQuery.isPending) return <Spinner className="size-4" />;
  if (navigateQuery.isError) return <p className="text-grey-secondary ps-md">{t('common:global_error')}</p>;
  return (
    <div className="flex flex-col gap-xs ps-md">
      {objects.length === 0 ? (
        <p className="text-xs text-grey-secondary">{t('sar:inputs.add.no_linked')}</p>
      ) : (
        <ul className="flex flex-col gap-xs">
          {objects.map((object) => {
            const existing = selectedByKey.get(sarObjectKey(object));
            const alreadyDeclared = existing !== undefined && !existing.contextOnly;
            return (
              <ObjectRow
                key={sarObjectKey(object)}
                object={object}
                data={object.data}
                tag={existing?.contextOnly ? t('sar:inputs.table.context') : undefined}
                onAdd={alreadyDeclared ? null : () => onAdd(object, reachedFrom, object.data)}
              />
            );
          })}
        </ul>
      )}
      {navigateQuery.hasNextPage ? (
        <Button variant="secondary" size="small" className="self-start" onClick={() => navigateQuery.fetchNextPage()}>
          {t('common:load_more_results')}
        </Button>
      ) : null}
    </div>
  );
}
