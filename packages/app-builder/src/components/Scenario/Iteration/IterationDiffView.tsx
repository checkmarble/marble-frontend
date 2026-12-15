import { AstBuilder } from '@app-builder/components/AstBuilder';
import { useDetectionScenarioData } from '@app-builder/hooks/routes-layout-data';
import { type AstNode } from '@app-builder/models/astNode/ast-node';
import { type ScenarioIterationSummaryWithType } from '@app-builder/models/scenario/iteration';
import {
  type ComparedRuleField,
  type ComparedScreeningConfigField,
  type IterationDiff,
  type RuleModification,
  type ScreeningConfigModification,
} from '@app-builder/models/scenario/iteration-diff';
import { type ScenarioIterationRule } from '@app-builder/models/scenario/iteration-rule';
import { type ScreeningConfig } from '@app-builder/models/screening-config';
import { formatNumber, formatSchedule, useFormatLanguage } from '@app-builder/utils/format';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import * as R from 'remeda';
import { cn, HeadlessCollapsible } from 'ui-design-system';
import { Icon } from 'ui-icons';

import { scenarioI18n } from '../scenario-i18n';
import { ChangeSummaryTable, ChangeSummaryTableRows, diffAreas, unchangedAreasLine } from './ChangeSummaryTable';
import { DiffTag, IterationTags } from './DiffTags';
import { ruleFieldLabel, screeningConfigFieldLabel, thresholdLabel } from './diff-labels';

type Side = Pick<ScenarioIterationSummaryWithType, 'version' | 'type'>;
type Sides = { base: Side; target: Side };

type IterationDiffViewProps = Sides & { diff: IterationDiff };

export function IterationDiffView({ diff, base, target }: IterationDiffViewProps) {
  const { t } = useTranslation(scenarioI18n);
  const sides = { base, target };
  const settingsAreas = diffAreas(t, diff).filter(({ key }) => key !== 'rules');
  const unchangedSettings = settingsAreas.filter(({ tags }) => tags.length === 0);
  const ruleCount = diff.rules.added.length + diff.rules.modified.length + diff.rules.removed.length;

  return (
    <div className="flex flex-col gap-2xl">
      <ChangeSummaryTable header={t('scenarios:compare.change_summary')}>
        <ChangeSummaryTableRows diff={diff} />
      </ChangeSummaryTable>

      {unchangedSettings.length < settingsAreas.length ? (
        <section className="flex flex-col gap-sm">
          <h2 className="text-m font-semibold">{t('scenarios:compare.scenario_settings')}</h2>
          {diff.trigger.status === 'modified' ? (
            <DiffCard>
              <div className="flex items-center gap-sm">
                <span className="text-s font-semibold">{t('scenarios:change_table.trigger')}</span>
                <DiffTag tone="modified">{t('scenarios:change_table.status_modified')}</DiffTag>
              </div>
              <FormulaComparison before={diff.trigger.before} after={diff.trigger.after} {...sides} />
            </DiffCard>
          ) : null}
          {diff.thresholds.length > 0 || diff.schedule ? (
            <DiffCard>
              <FieldTable {...sides}>
                {diff.thresholds.map(({ kind, before, after }) => (
                  <FieldRow key={kind} label={thresholdLabel(t, kind)} before={before} after={after} />
                ))}
                {diff.schedule ? <ScheduleRow {...diff.schedule} /> : null}
              </FieldTable>
            </DiffCard>
          ) : null}
          {diff.screeningConfigs.added.map((config) => (
            <ScreeningCard key={config.stableScreeningConfigId ?? config.id} config={config} status="added" />
          ))}
          {diff.screeningConfigs.modified.map((modification) => (
            <ModifiedScreeningCard key={modification.stableScreeningConfigId} modification={modification} {...sides} />
          ))}
          {diff.screeningConfigs.removed.map((config) => (
            <ScreeningCard key={config.stableScreeningConfigId ?? config.id} config={config} status="removed" />
          ))}
          {unchangedSettings.length > 0 ? (
            <p className="text-grey-secondary text-xs">{unchangedAreasLine(t, unchangedSettings)}</p>
          ) : null}
        </section>
      ) : null}

      {ruleCount > 0 ? (
        <section className="flex flex-col gap-md">
          <div className="flex items-center gap-sm">
            <h2 className="text-m font-semibold">{t('scenarios:compare.rules')}</h2>
            <DiffTag tone="neutral" size="xs">
              {t('scenarios:compare.changed_count', { count: ruleCount })}
            </DiffTag>
          </div>
          <RuleGroup title={t('scenarios:compare.added')} count={diff.rules.added.length}>
            {diff.rules.added.map((rule) => (
              <AddedOrRemovedRule key={rule.stableRuleId} rule={rule} status="added" />
            ))}
          </RuleGroup>
          <RuleGroup title={t('scenarios:compare.modified')} count={diff.rules.modified.length}>
            {diff.rules.modified.map((modification) => (
              <ModifiedRule key={modification.stableRuleId} modification={modification} {...sides} />
            ))}
          </RuleGroup>
          <RuleGroup title={t('scenarios:compare.removed')} count={diff.rules.removed.length}>
            {diff.rules.removed.map((rule) => (
              <AddedOrRemovedRule key={rule.stableRuleId} rule={rule} status="removed" />
            ))}
          </RuleGroup>
          <p className="text-grey-secondary text-xs">{t('scenarios:compare.unchanged_rules_hidden')}</p>
        </section>
      ) : null}
    </div>
  );
}

function DiffCard({ children }: { children: ReactNode }) {
  return (
    <div className="bg-surface-card border-grey-border flex flex-col gap-sm rounded-lg border p-md">{children}</div>
  );
}

function RuleGroup({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (count === 0) return null;
  return (
    <section className="flex flex-col gap-sm">
      <div className="flex items-center gap-xs">
        <h3 className="text-s font-semibold">{title}</h3>
        <DiffTag tone="neutral" size="xs">
          {count}
        </DiffTag>
      </div>
      {children}
    </section>
  );
}

const headerCellClassName =
  'border-grey-border text-grey-secondary border-b px-sm py-[10px] text-start text-xs font-medium';

function FieldTable({ base, target, children }: Sides & { children: ReactNode }) {
  const { t } = useTranslation(scenarioI18n);
  return (
    <div className="border-grey-border overflow-x-auto rounded-lg border">
      <table className="w-full border-collapse">
        <thead className="bg-grey-background-light">
          <tr>
            <th className={cn(headerCellClassName, 'w-[30%]')}>{t('scenarios:compare.field')}</th>
            <th className={headerCellClassName}>
              <IterationTags iteration={base} />
            </th>
            <th className={headerCellClassName}>
              <IterationTags iteration={target} />
            </th>
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function FieldRow({ label, before, after }: { label: string; before: ReactNode; after: ReactNode }) {
  const display = (value: ReactNode) => (value === null || value === undefined || value === '' ? '–' : value);
  return (
    <tr className="border-grey-border text-s border-t first:border-t-0">
      <td className="px-sm py-[10px] align-top font-medium first-letter:uppercase">{label}</td>
      <td className="text-grey-secondary px-sm py-[10px] align-top line-through">{display(before)}</td>
      <td className="px-sm py-[10px] align-top">{display(after)}</td>
    </tr>
  );
}

function ScheduleRow({ before, after }: { before: string; after: string }) {
  const { t } = useTranslation(scenarioI18n);
  const language = useFormatLanguage();
  const format = (schedule: string) =>
    schedule ? formatSchedule(schedule, { language }) : t('scenarios:compare.no_schedule');
  return <FieldRow label={t('scenarios:change_table.schedule')} before={format(before)} after={format(after)} />;
}

function FormulaComparison({ before, after, base, target }: Sides & { before: AstNode | null; after: AstNode | null }) {
  return (
    <div className="flex flex-wrap gap-lg">
      <FormulaSide side={base} node={before} />
      <FormulaSide side={target} node={after} />
    </div>
  );
}

function FormulaSide({ side, node }: { side?: Side; node: AstNode | null | undefined }) {
  const { t } = useTranslation(scenarioI18n);
  const { currentScenario } = useDetectionScenarioData();
  return (
    <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-sm">
      {side ? (
        <span className="flex">
          <IterationTags iteration={side} />
        </span>
      ) : null}
      <div className="overflow-x-auto">
        {node ? (
          // Mounted per formula so that the builder options only load when a formula shows.
          <AstBuilder.Provider scenarioId={currentScenario.id} mode="view">
            <AstBuilder.Root node={node} />
          </AstBuilder.Provider>
        ) : (
          <span className="text-s text-grey-secondary">{t('scenarios:compare.empty_formula')}</span>
        )}
      </div>
    </div>
  );
}

function formatScore(score: number, language: string) {
  return formatNumber(score, { language, signDisplay: 'exceptZero' });
}

type Status = 'added' | 'modified' | 'removed';

function RuleHeader({ rule, status }: { rule: ScenarioIterationRule; status: Status }) {
  const { t } = useTranslation(scenarioI18n);
  const language = useFormatLanguage();
  return (
    <div className="flex flex-wrap items-start gap-sm">
      <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-xs">
        <span className={cn('text-s font-semibold', status === 'removed' && 'text-grey-secondary')}>{rule.name}</span>
        {rule.description && status !== 'modified' ? (
          <p className="text-grey-secondary text-s">{rule.description}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-xs">
        {rule.ruleGroup ? <DiffTag tone="group">{rule.ruleGroup}</DiffTag> : null}
        <DiffTag tone="neutral">
          {t('scenarios:compare.score', { score: formatScore(rule.scoreModifier, language) })}
        </DiffTag>
        <DiffTag tone={status}>{t(`scenarios:compare.status_${status}`)}</DiffTag>
      </div>
    </div>
  );
}

function AddedOrRemovedRule({ rule, status }: { rule: ScenarioIterationRule; status: 'added' | 'removed' }) {
  const { t } = useTranslation(scenarioI18n);
  return (
    <DiffCard>
      <RuleHeader rule={rule} status={status} />
      <HeadlessCollapsible.Root defaultOpen={false} className="flex flex-col gap-sm">
        <HeadlessCollapsible.Trigger asChild>
          <button
            type="button"
            className="group text-purple-primary hover:text-purple-hover text-s inline-flex w-fit items-center gap-xs font-medium"
          >
            <span className="group-radix-state-open:hidden">{t('scenarios:compare.show_formula')}</span>
            <span className="hidden group-radix-state-open:inline">{t('scenarios:compare.hide_formula')}</span>
            <Icon
              icon="caret-down"
              aria-hidden
              className="size-4 transition-transform duration-200 group-radix-state-open:rotate-180"
            />
          </button>
        </HeadlessCollapsible.Trigger>
        <HeadlessCollapsible.Content>
          <FormulaSide node={rule.formula} />
        </HeadlessCollapsible.Content>
      </HeadlessCollapsible.Root>
    </DiffCard>
  );
}

const scalarRuleFields = ['name', 'description', 'ruleGroup', 'scoreModifier'] as const satisfies ComparedRuleField[];

function ModifiedRule({
  modification: { before, after, changedFields },
  ...sides
}: Sides & { modification: RuleModification }) {
  const { t } = useTranslation(scenarioI18n);
  const language = useFormatLanguage();
  const scalarFields = scalarRuleFields.filter((field) => changedFields.includes(field));
  const format = (rule: ScenarioIterationRule, field: (typeof scalarRuleFields)[number]) =>
    field === 'scoreModifier' ? formatScore(rule.scoreModifier, language) : rule[field];

  return (
    <DiffCard>
      <RuleHeader rule={after} status="modified" />
      {scalarFields.length > 0 ? (
        <FieldTable {...sides}>
          {scalarFields.map((field) => (
            <FieldRow
              key={field}
              label={ruleFieldLabel(t, field)}
              before={format(before, field)}
              after={format(after, field)}
            />
          ))}
        </FieldTable>
      ) : null}
      {changedFields.includes('formula') ? (
        <FormulaComparison before={before.formula ?? null} after={after.formula ?? null} {...sides} />
      ) : null}
    </DiffCard>
  );
}

function ScreeningHeader({ name, status, children }: { name?: string; status: Status; children?: ReactNode }) {
  const { t } = useTranslation(scenarioI18n);
  return (
    <div className="flex flex-wrap items-center gap-sm">
      <div className="flex flex-col gap-2xs">
        <span className={cn('text-s font-semibold', status === 'removed' && 'text-grey-secondary')}>{name || '–'}</span>
        <span className="text-grey-secondary text-s">{t('scenarios:compare.screening_config')}</span>
      </div>
      <DiffTag tone={status}>{t(`scenarios:compare.status_${status}`)}</DiffTag>
      {children}
    </div>
  );
}

function ScreeningCard({ config, status }: { config: ScreeningConfig; status: 'added' | 'removed' }) {
  return (
    <DiffCard>
      <ScreeningHeader name={config.name} status={status} />
    </DiffCard>
  );
}

const scalarScreeningFields = [
  'name',
  'description',
  'ruleGroup',
  'threshold',
  'forcedOutcome',
  'entityType',
] as const satisfies ComparedScreeningConfigField[];

function ModifiedScreeningCard({
  modification: { before, after, changedFields },
  ...sides
}: Sides & { modification: ScreeningConfigModification }) {
  const { t } = useTranslation(scenarioI18n);
  const [scalarFields, otherFields] = R.partition(changedFields, R.isIncludedIn(scalarScreeningFields));

  return (
    <DiffCard>
      <ScreeningHeader name={after.name} status="modified" />
      {scalarFields.length > 0 ? (
        <FieldTable {...sides}>
          {scalarFields.map((field) => (
            <FieldRow
              key={field}
              label={screeningConfigFieldLabel(t, field)}
              before={before[field]}
              after={after[field]}
            />
          ))}
        </FieldTable>
      ) : null}
      {otherFields.length > 0 ? (
        <p className="text-grey-secondary text-s">
          {t('scenarios:compare.also_changed', {
            fields: otherFields.map((field) => screeningConfigFieldLabel(t, field)).join(', '),
          })}
        </p>
      ) : null}
    </DiffCard>
  );
}
