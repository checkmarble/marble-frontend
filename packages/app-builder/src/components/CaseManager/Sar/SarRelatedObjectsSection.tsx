import { Spinner } from '@app-builder/components/Spinner';
import {
  groupSarObjectsByTable,
  type Sar,
  type SarCandidate,
  type SarCandidateReason,
  type SarObjectData,
  type SarObjectRef,
  type SarReachedFrom,
  type SarSelectedObject,
  sarObjectKey,
} from '@app-builder/models/sar';
import { useSarCandidatesQuery } from '@app-builder/queries/sar/candidates';
import { useSarNavigateQuery } from '@app-builder/queries/sar/navigate';
import { type ParseKeys } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Checkbox, Tabs, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';

type SarRelatedObjectsSectionProps = {
  sar: Sar;
  selection: SarSelectedObject[];
  disabled: boolean;
  table: string | undefined;
  onTableChange: (table: string) => void;
  onToggle: (object: SarObjectRef, reachedFrom?: SarReachedFrom) => void;
};

type ObjectRow = SarObjectRef & {
  data: SarObjectData;
  reason: SarCandidate['reason'] | null;
  links: SarCandidate['links'];
};

const PREVIEW_FIELDS = 3;

const candidateReasonKey = {
  trigger_object: 'sar:inputs.related.reason.trigger_object',
  pivot: 'sar:inputs.related.reason.pivot',
  case_entity: 'sar:inputs.related.reason.case_entity',
  linked: 'sar:inputs.related.reason.linked',
} as const satisfies Record<SarCandidateReason, ParseKeys<['sar']>>;

/** The candidates, then the selected objects the candidates do not list (reached through a link). */
function objectRows(candidates: SarCandidate[], selection: SarSelectedObject[]): ObjectRow[] {
  const listed = new Set(candidates.map(sarObjectKey));
  return [
    ...candidates,
    ...selection
      .filter((s) => !listed.has(sarObjectKey(s)))
      .map((s) => ({ table: s.table, objectId: s.objectId, data: s.snapshot, reason: null, links: [] })),
  ];
}

export function SarRelatedObjectsSection({
  sar,
  selection,
  disabled,
  table,
  onTableChange,
  onToggle,
}: SarRelatedObjectsSectionProps) {
  const { t } = useTranslation(['sar', 'common']);
  const candidatesQuery = useSarCandidatesQuery(sar.id);
  const selected = new Set(selection.map(sarObjectKey));
  const groups = groupSarObjectsByTable(objectRows(candidatesQuery.data ?? [], selection));
  const activeGroup = groups.find((g) => g.table === table) ?? groups[0];

  return (
    <section className="flex flex-col gap-sm">
      <h3 className="text-m font-semibold">{t('sar:inputs.related.title')}</h3>
      {candidatesQuery.isPending ? (
        <Spinner className="size-5" />
      ) : candidatesQuery.isError ? (
        <p className="text-grey-secondary">{t('common:global_error')}</p>
      ) : !activeGroup ? (
        <p className="text-grey-secondary">{t('sar:inputs.related.empty')}</p>
      ) : (
        <>
          <Tabs value={activeGroup.table} onValueChange={onTableChange} variant="pills">
            {groups.map((group) => (
              <Tabs.Button key={group.table} value={group.table}>
                {group.table}
                <Tabs.Count>{selection.filter((s) => s.table === group.table).length}</Tabs.Count>
              </Tabs.Button>
            ))}
          </Tabs>
          <ul className="flex flex-col gap-xs">
            {activeGroup.objects.map((object) => (
              <ObjectItem
                key={sarObjectKey(object)}
                sarId={sar.id}
                object={object}
                selected={selected}
                disabled={disabled}
                onToggle={onToggle}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function dataPreview(data: SarObjectData): string {
  return Object.entries(data)
    .filter(([key, value]) => key !== 'object_id' && (typeof value === 'string' || typeof value === 'number'))
    .slice(0, PREVIEW_FIELDS)
    .map(([key, value]) => `${key}: ${value}`)
    .join(' · ');
}

type ObjectItemProps = {
  sarId: string;
  object: ObjectRow;
  selected: Set<string>;
  disabled: boolean;
  onToggle: (object: SarObjectRef, reachedFrom?: SarReachedFrom) => void;
};

function ObjectItem({ sarId, object, selected, disabled, onToggle }: ObjectItemProps) {
  const { t } = useTranslation(['sar']);
  const [openLink, setOpenLink] = useState<string | null>(null);

  return (
    <li className="border-grey-border flex flex-col gap-xs rounded-md border p-sm">
      <div className="flex items-center gap-sm">
        <Checkbox
          aria-label={t('sar:inputs.related.select', { table: object.table, id: object.objectId })}
          checked={selected.has(sarObjectKey(object))}
          disabled={disabled}
          onCheckedChange={() => onToggle(object)}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-s font-medium">{object.objectId}</span>
          <span className="truncate text-xs text-grey-secondary">{dataPreview(object.data)}</span>
        </div>
        {object.reason ? <Tag color="grey">{t(candidateReasonKey[object.reason])}</Tag> : null}
      </div>
      {object.links.length > 0 ? (
        <div className="flex flex-wrap gap-xs ps-lg">
          {object.links.map((link) => (
            <Button
              key={link.name}
              variant="secondary"
              size="small"
              aria-expanded={openLink === link.name}
              onClick={() => setOpenLink(openLink === link.name ? null : link.name)}
            >
              <Icon icon="arrow-right" className="size-3" />
              {t('sar:inputs.related.follow_link', { link: link.name, table: link.targetTable })}
            </Button>
          ))}
        </div>
      ) : null}
      {openLink ? (
        <LinkedObjects
          sarId={sarId}
          from={object}
          link={openLink}
          selected={selected}
          disabled={disabled}
          onToggle={onToggle}
        />
      ) : null}
    </li>
  );
}

type LinkedObjectsProps = Omit<ObjectItemProps, 'object'> & { from: SarObjectRef; link: string };

function LinkedObjects({ sarId, from, link, selected, disabled, onToggle }: LinkedObjectsProps) {
  const { t } = useTranslation(['sar', 'common']);
  const navigateQuery = useSarNavigateQuery(sarId, from, link);
  const objects = navigateQuery.data?.pages.flatMap((page) => page?.objects ?? []) ?? [];
  const reachedFrom = { table: from.table, objectId: from.objectId, link };

  if (navigateQuery.isPending) return <Spinner className="size-4" />;
  if (navigateQuery.isError) return <p className="text-grey-secondary ps-lg">{t('common:global_error')}</p>;
  return (
    <div className="flex flex-col gap-xs ps-lg">
      {objects.length === 0 ? (
        <p className="text-xs text-grey-secondary">{t('sar:inputs.related.no_linked')}</p>
      ) : (
        <ul className="flex flex-col gap-xs">
          {objects.map((object) => (
            <li key={sarObjectKey(object)} className="flex items-center gap-sm">
              <Checkbox
                aria-label={t('sar:inputs.related.select', { table: object.table, id: object.objectId })}
                checked={selected.has(sarObjectKey(object))}
                disabled={disabled}
                onCheckedChange={() => onToggle(object, reachedFrom)}
              />
              <span className="text-s">{object.objectId}</span>
              <span className="truncate text-xs text-grey-secondary">{dataPreview(object.data)}</span>
            </li>
          ))}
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
