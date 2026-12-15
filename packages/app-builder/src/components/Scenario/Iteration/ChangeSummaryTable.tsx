import { type IterationDiff, isEmptyIterationDiff } from '@app-builder/models/scenario/iteration-diff';
import { type TFunction } from 'i18next';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import * as R from 'remeda';
import { cn } from 'ui-design-system';

import { scenarioI18n } from '../scenario-i18n';
import { type ChangeTone, DiffTag } from './DiffTags';

const rowClassName = 'border-grey-border flex items-center justify-between gap-sm border-t px-sm py-[10px]';

/** The change summary as a table: a header, then one row per changed area of the scenario. */
export function ChangeSummaryTable({ header, children }: { header: ReactNode; children: ReactNode }) {
  return (
    <div className="border-grey-border bg-surface-card overflow-hidden rounded-lg border">
      <div className="bg-grey-background-light text-grey-secondary flex flex-wrap items-center justify-between gap-sm px-sm py-[10px] text-xs font-medium">
        {header}
      </div>
      {children}
    </div>
  );
}

export function ChangeSummaryTableMessage({ error = false, children }: { error?: boolean; children: ReactNode }) {
  return <p className={cn(rowClassName, 'text-s', error ? 'text-red-primary' : 'text-grey-secondary')}>{children}</p>;
}

type ScenariosT = TFunction<typeof scenarioI18n>;
type AreaTag = { tone: ChangeTone; label: string };

function itemTags(t: ScenariosT, items: { added: unknown[]; modified: unknown[]; removed: unknown[] }): AreaTag[] {
  return (['added', 'modified', 'removed'] as const).flatMap((tone) => {
    const count = items[tone].length;
    return count > 0 ? [{ tone, label: t(`scenarios:change_table.${tone}`, { count }) }] : [];
  });
}

/** The changed areas of an iteration diff, in a fixed order, then the unchanged ones on one line. */
export function diffAreas(t: ScenariosT, diff: IterationDiff) {
  const modified: AreaTag[] = [{ tone: 'modified', label: t('scenarios:change_table.status_modified') }];
  return [
    {
      key: 'trigger',
      label: t('scenarios:change_table.trigger'),
      tags: diff.trigger.status === 'modified' ? modified : [],
    },
    { key: 'rules', label: t('scenarios:change_table.rules'), tags: itemTags(t, diff.rules) },
    { key: 'screenings', label: t('scenarios:change_table.screenings'), tags: itemTags(t, diff.screeningConfigs) },
    {
      key: 'thresholds',
      label: t('scenarios:change_table.thresholds'),
      tags: diff.thresholds.length > 0 ? modified : [],
    },
    { key: 'schedule', label: t('scenarios:change_table.schedule'), tags: diff.schedule ? modified : [] },
  ] as const satisfies Array<{ key: string; label: string; tags: AreaTag[] }>;
}

export function unchangedAreasLine(t: ScenariosT, areas: Array<{ label: string }>) {
  return t('scenarios:change_table.no_change', {
    areas: areas.map(({ label }) => label.toLocaleLowerCase()).join(', '),
  });
}

export function ChangeSummaryTableRows({ diff }: { diff: IterationDiff }) {
  const { t } = useTranslation(scenarioI18n);
  if (isEmptyIterationDiff(diff)) {
    return <ChangeSummaryTableMessage>{t('scenarios:change_summary.no_changes')}</ChangeSummaryTableMessage>;
  }
  const [changed, unchanged] = R.partition(diffAreas(t, diff), ({ tags }) => tags.length > 0);

  return (
    <>
      {changed.map(({ key, label, tags }) => (
        <div key={key} className={rowClassName}>
          <span className="text-s font-medium">{label}</span>
          <span className="flex flex-wrap justify-end gap-xs">
            {tags.map((tag) => (
              <DiffTag key={tag.label} tone={tag.tone}>
                {tag.label}
              </DiffTag>
            ))}
          </span>
        </div>
      ))}
      {unchanged.length > 0 ? (
        <p className={cn(rowClassName, 'text-grey-secondary justify-start text-xs')}>
          {unchangedAreasLine(t, unchanged)}
        </p>
      ) : null}
    </>
  );
}
