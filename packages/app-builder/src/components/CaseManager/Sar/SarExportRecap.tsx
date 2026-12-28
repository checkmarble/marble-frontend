import { Spinner } from '@app-builder/components/Spinner';
import { type Sar, type SarExport } from '@app-builder/models/sar';
import { type SarValueStatus } from '@app-builder/models/sar-draft';
import { buildSarRecap, type SarRecapField, type SarRecapSection } from '@app-builder/models/sar-recap';
import { type SarExportResult } from '@app-builder/queries/sar/exports';
import { useSarExportSnapshotQuery } from '@app-builder/queries/sar/lifecycle';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { type ParseKeys } from 'i18next';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Tag, type TagProps, Typo } from 'ui-design-system';
import { SarCollapsible } from './SarCollapsible';
import { SarRegenerateExportCallout } from './SarShared';

const provenanceKey = {
  case_agent: 'sar:draft.status.case_agent',
  accepted: 'sar:draft.status.accepted',
  human: 'sar:draft.status.human',
  from_settings: 'sar:draft.status.from_settings',
  computed: 'sar:draft.status.computed',
  cleared: 'sar:draft.status.cleared',
  empty: 'sar:recap.empty',
} as const satisfies Record<SarValueStatus, ParseKeys<['sar']>>;

const provenanceColor = {
  case_agent: 'purple',
  accepted: 'green',
  human: 'green',
  from_settings: 'grey',
  computed: 'grey',
  cleared: 'grey',
  empty: 'grey',
} as const satisfies Record<SarValueStatus, TagProps['color']>;

export function SarExportRecap({
  sar,
  selected,
  onExportResult,
}: {
  sar: Sar;
  selected: SarExport;
  onExportResult: (result: SarExportResult) => void;
}) {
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
        <SarRegenerateExportCallout
          sar={sar}
          message={t('sar:recap.later_edits', { exported: recap.version, current: sar.version })}
          onResult={onExportResult}
        />
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-x-sm gap-y-md">
        {recap.sections.map((section) => (
          <RecapSection key={section.path} section={section} />
        ))}
      </div>
      {recap.persons.length > 0 ? (
        <section aria-label={t('sar:recap.persons')} className="flex flex-col gap-sm">
          <Typo variant="subtitle2" as="h3">
            {t('sar:recap.persons_count', { count: recap.persons.length })}
          </Typo>
          <table className="border-grey-border w-full border-collapse rounded-md border text-s">
            <thead className="bg-grey-background-light text-grey-secondary text-xs">
              <tr>
                <th className="px-sm py-xs text-start font-normal">{t('common:name')}</th>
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
        <Tag color="grey" size="small">
          {t('sar:recap.unknown', { count: unknown })}
        </Tag>
      ) : null}
    </span>
  );
}

function RecapSection({ section }: { section: SarRecapSection }) {
  const { t } = useTranslation(['sar']);
  const [open, setOpen] = useState(false);
  return (
    <SarCollapsible
      variant="default"
      sticky
      subgrid
      as="section"
      ariaLabel={section.label}
      contentSize="null"
      open={open}
      onOpenChange={setOpen}
      title={section.label}
      titleAs="h3"
      headerMeta={
        <span className="text-grey-secondary text-xs">{t('sar:recap.fields', { count: section.fields.length })}</span>
      }
      headerActions={<Completeness missing={section.missing} unknown={section.unknown} />}
    >
      <ul className="divide-grey-border col-span-full grid grid-cols-subgrid divide-y">
        {section.fields.map((field) => (
          <RecapField key={field.path} field={field} />
        ))}
      </ul>
    </SarCollapsible>
  );
}

function RecapField({ field }: { field: SarRecapField }) {
  const { t } = useTranslation(['sar', 'common']);
  return (
    <li className="col-span-full grid grid-cols-subgrid items-start px-md py-xs text-s">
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
          <Tag color="grey" size="small">
            {t('common:unknown')}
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
