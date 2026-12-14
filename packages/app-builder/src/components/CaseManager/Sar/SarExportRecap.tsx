import { Callout } from '@app-builder/components/Callout';
import { Spinner } from '@app-builder/components/Spinner';
import { type Sar, type SarExport } from '@app-builder/models/sar';
import { type SarValueStatus } from '@app-builder/models/sar-draft';
import { buildSarRecap, type SarRecapField, type SarRecapSection } from '@app-builder/models/sar-recap';
import { useSarExportSnapshotQuery } from '@app-builder/queries/sar/lifecycle';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { type ParseKeys } from 'i18next';
import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn, Tag, type TagProps, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';

const provenanceKey = {
  case_agent: 'sar:draft.status.case_agent',
  mapped: 'sar:draft.status.mapped',
  accepted: 'sar:draft.status.accepted',
  human: 'sar:draft.status.human',
  from_settings: 'sar:draft.status.from_settings',
  computed: 'sar:draft.status.computed',
  cleared: 'sar:draft.status.cleared',
  empty: 'sar:recap.empty',
} as const satisfies Record<SarValueStatus, ParseKeys<['sar']>>;

const provenanceColor = {
  case_agent: 'purple',
  mapped: 'blue',
  accepted: 'green',
  human: 'green',
  from_settings: 'grey',
  computed: 'grey',
  cleared: 'grey',
  empty: 'grey',
} as const satisfies Record<SarValueStatus, TagProps['color']>;

export function SarExportRecap({ sar, selected }: { sar: Sar; selected: SarExport }) {
  const { t } = useTranslation(['sar', 'common']);
  const schemaQuery = useSarSchemaQuery(sar.formatKey);
  const snapshotQuery = useSarExportSnapshotQuery(sar.id, selected.id, { enabled: true });
  const recap = useMemo(
    () => (schemaQuery.data && snapshotQuery.data ? buildSarRecap(schemaQuery.data, sar, snapshotQuery.data) : null),
    [sar, schemaQuery.data, snapshotQuery.data],
  );

  if (schemaQuery.isPending || snapshotQuery.isPending) return <Spinner className="size-6" />;
  if (!recap) return <p className="text-s text-red-primary">{t('common:global_error')}</p>;
  return (
    <div className="flex flex-col gap-md">
      <p className="text-grey-secondary text-s">{t('sar:recap.source', { version: recap.version })}</p>
      {recap.version < sar.version ? (
        <Callout color="orange" icon="warning" iconColor="orange" bordered role="status">
          {t('sar:recap.later_edits', { exported: recap.version, current: sar.version })}
        </Callout>
      ) : null}
      {recap.sections.map((section) => (
        <RecapSection key={section.path} section={section} />
      ))}
      {recap.persons.length > 0 ? (
        <section aria-label={t('sar:recap.persons')} className="flex flex-col gap-sm">
          <Typo variant="subtitle2" as="h3">
            {t('sar:recap.persons_count', { count: recap.persons.length })}
          </Typo>
          <table className="border-grey-border w-full border-collapse rounded-md border text-s">
            <thead className="bg-grey-background-light text-grey-secondary text-xs">
              <tr>
                <th className="px-sm py-xs text-start font-normal">{t('sar:recap.name')}</th>
                <th className="px-sm py-xs text-start font-normal">{t('sar:recap.role')}</th>
                <th className="px-sm py-xs text-start font-normal">{t('sar:recap.born')}</th>
                <th className="px-sm py-xs text-start font-normal">{t('sar:recap.completeness')}</th>
              </tr>
            </thead>
            <tbody>
              {recap.persons.map((person) => (
                <tr key={person.path} className="border-grey-border border-t">
                  <td className="px-sm py-xs" dir="auto">
                    {person.name}
                  </td>
                  <td className="px-sm py-xs">{person.role ?? '—'}</td>
                  <td className="px-sm py-xs">{person.born ?? '—'}</td>
                  <td className="px-sm py-xs">
                    <Completeness missing={person.missing} unknown={person.unknown} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </div>
  );
}

function Completeness({ missing, unknown }: { missing: number; unknown: number }) {
  const { t } = useTranslation(['sar']);
  if (missing === 0 && unknown === 0) {
    return (
      <Tag color="green" size="small">
        {t('sar:recap.complete')}
      </Tag>
    );
  }
  return (
    <span className="flex flex-wrap gap-xs">
      {missing > 0 ? (
        <Tag color="red" size="small">
          {t('sar:recap.missing', { count: missing })}
        </Tag>
      ) : null}
      {unknown > 0 ? (
        <Tag color="orange" size="small">
          {t('sar:recap.unknown', { count: unknown })}
        </Tag>
      ) : null}
    </span>
  );
}

function RecapSection({ section }: { section: SarRecapSection }) {
  const { t } = useTranslation(['sar']);
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <section className="border-grey-border rounded-md border">
      <Typo variant="subtitle2" as="h3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((value) => !value)}
          className="flex w-full flex-wrap items-center gap-sm px-md py-sm text-start text-s"
        >
          <Icon
            icon="caret-down"
            className={cn('size-4 shrink-0 transition-transform', !open && '-rotate-90 rtl:rotate-90')}
            aria-hidden
          />
          <span className="font-medium">{section.label}</span>
          <span className="text-grey-secondary text-xs">{t('sar:recap.fields', { count: section.fields.length })}</span>
          <span className="flex-1" />
          <Completeness missing={section.missing} unknown={section.unknown} />
        </button>
      </Typo>
      {open ? (
        <ul id={bodyId} className="border-grey-border divide-grey-border divide-y border-t">
          {section.fields.map((field) => (
            <RecapField key={field.path} field={field} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function RecapField({ field }: { field: SarRecapField }) {
  const { t } = useTranslation(['sar']);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-sm px-md py-xs text-s">
      <span className="flex min-w-0 flex-col">
        <span>{field.field.label}</span>
        <span className="text-grey-secondary truncate font-mono text-2xs">{field.path}</span>
      </span>
      <span dir="auto" className="min-w-0 break-words">
        {field.display ?? <span className="text-grey-secondary">—</span>}
      </span>
      <span className="flex flex-wrap justify-end gap-xs">
        {field.missing ? (
          <Tag color="red" size="small">
            {t('sar:recap.missing_value')}
          </Tag>
        ) : null}
        {field.unknown ? (
          <Tag color="orange" size="small">
            {t('sar:recap.unknown_value')}
          </Tag>
        ) : null}
        {field.display !== null ? (
          <Tag color={provenanceColor[field.provenance]} size="small">
            {t(provenanceKey[field.provenance])}
          </Tag>
        ) : null}
      </span>
    </li>
  );
}
