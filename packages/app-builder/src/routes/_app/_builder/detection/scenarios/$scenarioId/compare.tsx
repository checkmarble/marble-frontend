import { ErrorComponent, Page, scenarioI18n } from '@app-builder/components';
import { BreadCrumbLink, type BreadCrumbProps, BreadCrumbs } from '@app-builder/components/Breadcrumbs';
import { IterationTags } from '@app-builder/components/Scenario/Iteration/DiffTags';
import { IterationDiffView } from '@app-builder/components/Scenario/Iteration/IterationDiffView';
import { ScenarioSubpageEmptyState, ScenarioSubpageHeading } from '@app-builder/components/Scenario/ScenarioSubpage';
import { useDetectionScenarioData } from '@app-builder/hooks/routes-layout-data';
import { type ScenarioIterationSummaryWithType } from '@app-builder/models/scenario/iteration';
import {
  comparableIterations,
  defaultComparisonBase,
  defaultComparisonTarget,
  type IterationDiff,
  versionsNewestFirst,
} from '@app-builder/models/scenario/iteration-diff';
import { getIterationDiffFn } from '@app-builder/server-fns/scenarios';
import { fromSUUIDtoUUID, fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import * as Sentry from '@sentry/react';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, MenuCommand } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { z } from 'zod/v4';

const searchSchema = z.object({
  base: z.string().optional(),
  target: z.string().optional(),
});

function findIteration(iterations: ScenarioIterationSummaryWithType[], shortId: string) {
  try {
    const id = fromSUUIDtoUUID(shortId);
    return iterations.find((iteration) => iteration.id === id);
  } catch {
    return undefined;
  }
}

type Comparison =
  | { status: 'not_found'; base?: ScenarioIterationSummaryWithType; target?: ScenarioIterationSummaryWithType }
  | { status: 'nothing_to_compare'; target?: ScenarioIterationSummaryWithType }
  | { status: 'same'; base: ScenarioIterationSummaryWithType; target: ScenarioIterationSummaryWithType }
  | {
      status: 'ready';
      base: ScenarioIterationSummaryWithType;
      target: ScenarioIterationSummaryWithType;
      diff: IterationDiff;
    };

function resolveComparison(iterations: ScenarioIterationSummaryWithType[], search: z.infer<typeof searchSchema>) {
  const target = search.target ? findIteration(iterations, search.target) : defaultComparisonTarget(iterations);
  const base = search.base
    ? findIteration(iterations, search.base)
    : target && defaultComparisonBase(iterations, target);
  if ((search.target && !target) || (search.base && !base)) return { status: 'not_found' as const, base, target };
  if (!target || !base) return { status: 'nothing_to_compare' as const, target };
  if (base.id === target.id) return { status: 'same' as const, base, target };
  return { status: 'pending' as const, base, target };
}

export const Route = createFileRoute('/_app/_builder/detection/scenarios/$scenarioId/compare')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }): Promise<Comparison> => {
    const comparison = resolveComparison(comparableIterations(context.scenarioIterations), deps);
    if (comparison.status !== 'pending') return comparison;

    const result = await getIterationDiffFn({
      data: {
        scenarioId: context.currentScenario.id,
        baseIterationId: comparison.base.id,
        targetIterationId: comparison.target.id,
      },
    });
    return result.status === 'ok'
      ? { ...comparison, status: 'ready', diff: result.diff }
      : { ...comparison, status: 'not_found' };
  },
  staticData: {
    BreadCrumbs: [
      ({ isLast }: BreadCrumbProps) => {
        const { t } = useTranslation(scenarioI18n);
        const { currentScenario } = useDetectionScenarioData();

        return (
          <BreadCrumbLink
            to="/detection/scenarios/$scenarioId/compare"
            params={{ scenarioId: fromUUIDtoSUUID(currentScenario.id) }}
            isLast={isLast}
          >
            {t('scenarios:compare.title')}
          </BreadCrumbLink>
        );
      },
    ],
  },
  errorComponent: ({ error }) => {
    Sentry.captureException(error);
    return <ErrorComponent error={error} />;
  },
  component: ComparePage,
});

function ComparePage() {
  const { t } = useTranslation(['scenarios']);
  const { scenarioIterations } = useDetectionScenarioData();
  const comparison = Route.useLoaderData();
  const navigate = Route.useNavigate();
  const iterations = comparableIterations(scenarioIterations);

  const select = (side: 'base' | 'target') => (iterationId: string) => {
    void navigate({
      search: (previous) => ({ ...previous, [side]: fromUUIDtoSUUID(iterationId) }),
      resetScroll: false,
    });
  };

  const base = comparison.status === 'nothing_to_compare' ? undefined : comparison.base;
  const target = comparison.target;
  const noOtherIteration = iterations.every(({ id }) => id === target?.id);
  const targetCandidates = iterations.filter(({ id }) => id !== base?.id);

  return (
    <Page.Main>
      <Page.Header>
        <BreadCrumbs />
      </Page.Header>
      <Page.Content width="readable" className="gap-2xl">
        <section className="flex flex-col gap-lg">
          <ScenarioSubpageHeading title={t('scenarios:compare.page_title')} />
          <div className="flex flex-wrap items-end gap-sm">
            <IterationPicker
              id="compare-base"
              label={t('scenarios:compare.base')}
              iterations={iterations}
              value={base}
              onSelect={select('base')}
              placeholder={
                noOtherIteration ? t('scenarios:compare.no_earlier_iteration') : t('scenarios:compare.select_iteration')
              }
              disabled={noOtherIteration}
            />
            <Icon icon="arrow-right" aria-hidden className="text-grey-secondary mb-sm size-4 shrink-0 rtl:rotate-180" />
            <IterationPicker
              id="compare-target"
              label={t('scenarios:compare.target')}
              iterations={targetCandidates}
              value={target}
              onSelect={select('target')}
              placeholder={t('scenarios:compare.select_iteration')}
              disabled={!base}
            />
          </div>
        </section>

        <ComparisonContent comparison={comparison} iterations={iterations} />
      </Page.Content>
    </Page.Main>
  );
}

function ComparisonContent({
  comparison,
  iterations,
}: {
  comparison: Comparison;
  iterations: ScenarioIterationSummaryWithType[];
}) {
  const { t } = useTranslation(['scenarios']);
  const navigate = Route.useNavigate();

  switch (comparison.status) {
    case 'not_found':
      return (
        <ScenarioSubpageEmptyState
          icon="search"
          title={t('scenarios:compare.not_found.title')}
          description={t('scenarios:compare.not_found.description')}
          action={
            <Button variant="secondary" onClick={() => void navigate({ search: {} })}>
              {t('scenarios:compare.not_found.action')}
            </Button>
          }
        />
      );
    case 'nothing_to_compare':
      return (
        <ScenarioSubpageEmptyState
          icon="empty-flag"
          title={t('scenarios:compare.nothing_to_compare.title')}
          description={
            comparison.target?.version
              ? t('scenarios:compare.nothing_to_compare.first_version', { version: comparison.target.version })
              : t('scenarios:compare.nothing_to_compare.no_version')
          }
        />
      );
    case 'same': {
      const previous = defaultComparisonBase(iterations, comparison.target);
      return (
        <ScenarioSubpageEmptyState
          icon="filters"
          title={t('scenarios:change_summary.no_changes')}
          description={t('scenarios:compare.same.description')}
          action={
            previous && previous.id !== comparison.target.id ? (
              <Button
                variant="secondary"
                onClick={() => void navigate({ search: { target: fromUUIDtoSUUID(comparison.target.id) } })}
              >
                {t('scenarios:compare.same.action')}
              </Button>
            ) : null
          }
        />
      );
    }
    case 'ready':
      return <IterationDiffView diff={comparison.diff} base={comparison.base} target={comparison.target} />;
  }
}

type IterationPickerProps = {
  id: string;
  label: string;
  iterations: ScenarioIterationSummaryWithType[];
  value: ScenarioIterationSummaryWithType | undefined;
  onSelect: (iterationId: string) => void;
  placeholder: string;
  disabled?: boolean;
};

function IterationPicker({ id, label, iterations, value, onSelect, placeholder, disabled }: IterationPickerProps) {
  const [open, setOpen] = useState(false);
  const drafts = iterations.filter(({ version }) => version === null);
  const versions = versionsNewestFirst(iterations);

  const button = (
    <button
      type="button"
      aria-labelledby={`${id}-label`}
      disabled={disabled}
      className="bg-surface-card border-grey-border focus-visible:border-purple-primary radix-state-open:border-purple-primary disabled:bg-grey-background-light flex h-8 w-full items-center justify-between gap-sm rounded-md border px-sm text-start disabled:cursor-not-allowed"
    >
      {value ? <IterationTags iteration={value} /> : <span className="text-s text-grey-disabled">{placeholder}</span>}
      <Icon icon="caret-down" aria-hidden className="text-grey-secondary size-4 shrink-0" />
    </button>
  );

  const item = (iteration: ScenarioIterationSummaryWithType) => (
    <MenuCommand.Item
      key={iteration.id}
      value={iteration.id}
      onSelect={() => {
        onSelect(iteration.id);
        setOpen(false);
      }}
      className="h-[34px]"
    >
      <IterationTags iteration={iteration} />
      {iteration.id === value?.id ? <Icon icon="tick" aria-hidden className="text-purple-primary size-4" /> : null}
    </MenuCommand.Item>
  );

  return (
    <div className="flex min-w-0 max-w-[300px] flex-[1_1_220px] flex-col gap-xs">
      <span id={`${id}-label`} className="text-grey-secondary text-xs font-medium">
        {label}
      </span>
      {disabled ? (
        button
      ) : (
        <MenuCommand.Menu open={open} onOpenChange={setOpen}>
          <MenuCommand.Trigger>{button}</MenuCommand.Trigger>
          <MenuCommand.Content align="start" sideOffset={6} className="min-w-[260px]">
            <MenuCommand.List>
              {drafts.map(item)}
              {drafts.length > 0 && versions.length > 0 ? <MenuCommand.Separator /> : null}
              {versions.map(item)}
            </MenuCommand.List>
          </MenuCommand.Content>
        </MenuCommand.Menu>
      )}
    </div>
  );
}
