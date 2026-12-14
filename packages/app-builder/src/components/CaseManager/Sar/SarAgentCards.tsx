import { Spinner } from '@app-builder/components/Spinner';
import { isSarJobRunning, type Sar, type SarObjectRef, type SarValue } from '@app-builder/models/sar';
import { isSarDraftReadOnly, sarConfidenceSummary, sarPathLabel } from '@app-builder/models/sar-draft';
import { type SarSchema } from '@app-builder/models/sar-schema';
import { useMarkSarReviewedMutation, useUpdateSarFieldsMutation } from '@app-builder/queries/sar/draft';
import { useSarJobQuery } from '@app-builder/queries/sar/job';
import { sarQueryKey } from '@app-builder/queries/sar/sar';
import { hasUnsavedSarChanges, useSarSaveState } from '@app-builder/queries/sar/save-state';
import { useQueryClient } from '@tanstack/react-query';
import { isRedirect } from '@tanstack/react-router';
import { type ParseKeys } from 'i18next';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, cn, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { ExpandableText } from './SarExpandableText';
import { SarGenerateBlockers } from './SarGenerateBlockers';
import { canExecuteUndo, isUndoStale, type SarLastAnswerUndo } from './sarAgentUndo';
import { useSarInputs } from './useSarInputs';

export { IssuesTriageCard } from './SarIssuesTriageCard';
export type { SarLastAnswerUndo } from './sarAgentUndo';

const confidenceLabelKey = {
  high: 'sar:draft.confidence.high',
  medium: 'sar:draft.confidence.medium',
  low: 'sar:draft.confidence.low',
} as const satisfies Record<NonNullable<SarValue['confidence']>, ParseKeys<['sar']>>;

const COMPACT_TASK_LIMIT = 6;
const TASK_STATUS_ORDER = ['running', 'failed', 'pending'];
const COMPACT_SOURCES_LIMIT = 3;

/** Figma A6 · Inputs ready card shown in Step 1 before the draft is generated, sharing state with the Inputs footer. */
export function InputsReadyCard({ canEditFormatParameters }: { canEditFormatParameters: boolean }) {
  const { t } = useTranslation(['sar']);
  const { canGenerate, startGeneration, blockers, selection, generating } = useSarInputs();
  const ready = canGenerate;

  return (
    <Card color="purple" className="flex flex-col gap-sm p-2.5 text-xs">
      <div className="flex items-center justify-between gap-xs">
        <span className="text-2xs text-purple-primary font-semibold uppercase">
          {t(ready ? 'sar:panel.agent.inputs.ready' : 'sar:panel.agent.inputs.title')}
        </span>
        <span className="text-2xs text-grey-secondary">
          {t('sar:steps.selection', {
            tables: new Set(selection.map((obj) => obj.table)).size,
            objects: selection.length,
          })}
        </span>
      </div>
      {blockers.length > 0 ? (
        <SarGenerateBlockers blockers={blockers} canEditFormatParameters={canEditFormatParameters} />
      ) : null}
      <Button
        variant="primary"
        size="small"
        className="self-start"
        disabled={!canGenerate || generating}
        onClick={() => void startGeneration()}
      >
        {t('sar:inputs.generate')}
      </Button>
    </Card>
  );
}

/** Figma A7 · Live task checklist card shown in the side panel while a draft or re-check job runs. */
export function WorkingJobCard({ sar, schema, jobId }: { sar: Sar; schema: SarSchema | undefined; jobId: string }) {
  const { t } = useTranslation(['sar']);
  const jobQuery = useSarJobQuery(jobId);
  const [showAllTasks, setShowAllTasks] = useState(false);
  const job = jobQuery.data;
  const isReview = job?.kind === 'review' || (job === undefined && sar.generation?.jobId !== jobId);
  const { humanCount } = sarConfidenceSummary(sar);
  const progress = job && job.total > 0 ? Math.min(100, Math.round((job.done / job.total) * 100)) : 0;

  if (job && !isSarJobRunning(job.status)) return null;

  const tasks = job?.tasks ?? [];
  const openTasks = tasks
    .filter((task) => task.status !== 'done')
    .sort((a, b) => TASK_STATUS_ORDER.indexOf(a.status) - TASK_STATUS_ORDER.indexOf(b.status));
  const doneTasks = tasks.filter((task) => task.status === 'done');
  const hasMoreTasks = openTasks.length > COMPACT_TASK_LIMIT || doneTasks.length > 0;
  const visibleTasks = showAllTasks ? [...openTasks, ...doneTasks] : openTasks.slice(0, COMPACT_TASK_LIMIT);

  return (
    <Card color="purple" role="status" className="flex flex-col gap-sm p-2.5 text-xs">
      <div className="flex items-center justify-between gap-xs">
        <span className="text-2xs text-purple-primary flex items-center gap-xs font-semibold uppercase">
          <Spinner className="size-3.5" />
          {t(isReview ? 'sar:panel.agent.working.recheck_title' : 'sar:panel.agent.working.title')}
        </span>
        {job && job.total > 0 ? (
          <span className="text-2xs text-grey-secondary">
            {job.done}/{job.total}
          </span>
        ) : null}
      </div>
      {visibleTasks.length > 0 || doneTasks.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {!showAllTasks && doneTasks.length > 0 ? (
            <li className="flex items-center gap-xs text-grey-secondary">
              <Icon icon="tick" className="size-3.5 shrink-0 text-green-primary" aria-hidden />
              {t('sar:panel.agent.working.completed_count', { count: doneTasks.length })}
            </li>
          ) : null}
          {visibleTasks.map((task) => {
            const label =
              task.targetPath && schema ? sarPathLabel(schema, sar, task.targetPath) : task.targetPath || task.kind;
            return (
              <li key={`${task.kind}/${task.targetPath}`} className="flex items-center gap-xs">
                {task.status === 'done' ? (
                  <Icon icon="tick" className="size-3.5 shrink-0 text-green-primary" aria-hidden />
                ) : task.status === 'running' ? (
                  <Spinner className="size-3.5 shrink-0" />
                ) : task.status === 'failed' ? (
                  <Icon icon="cross" className="size-3.5 shrink-0 text-red-primary" aria-hidden />
                ) : (
                  <span className="border-grey-border size-3 shrink-0 rounded-full border" aria-hidden />
                )}
                <span className="min-w-0 truncate text-grey-primary">{label}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
      {hasMoreTasks ? (
        <Button
          variant="primary"
          appearance="link"
          size="small"
          aria-expanded={showAllTasks}
          className="self-start"
          onClick={() => setShowAllTasks((open) => !open)}
        >
          {showAllTasks
            ? t('sar:export.blocked.show_less')
            : t('sar:panel.agent.working.show_all_tasks', { count: tasks.length })}
        </Button>
      ) : null}
      {job && job.total > 0 ? (
        <div className="bg-purple-background h-1.5 w-full overflow-hidden rounded-full">
          <div className="bg-purple-primary h-full rounded-full transition-all" style={{ width: `${progress}%` }} />
        </div>
      ) : null}
      {humanCount > 0 ? (
        <span className="text-2xs text-grey-secondary">
          {t('sar:panel.agent.working.human_kept', { count: humanCount })}
        </span>
      ) : null}
    </Card>
  );
}

/** Figma A4 · Post-answer confirmation card with version- and path-guarded Undo. */
export function AnswerUndoBanner({ sar, undo, onDone }: { sar: Sar; undo: SarLastAnswerUndo; onDone: () => void }) {
  const { t } = useTranslation(['sar', 'common']);
  const queryClient = useQueryClient();
  const updateFields = useUpdateSarFieldsMutation(sar);
  const readOnly = isSarDraftReadOnly(sar);

  const { hasUnsavedChanges } = useSarSaveState(sar.id);
  if (isUndoStale(sar, undo)) return null;

  const canUndo = canExecuteUndo(sar, undo);

  const handleUndo = async () => {
    if (hasUnsavedSarChanges(queryClient, sar.id)) return;
    const latestSar = queryClient.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sar;
    if (!canExecuteUndo(latestSar, undo)) {
      onDone();
      return;
    }
    try {
      const updated = await updateFields.mutateAsync(undo.previousWrites);
      if (updated) onDone();
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  };

  const message =
    undo.kind === 'removed'
      ? t('sar:panel.agent.undo.removed', { label: undo.label })
      : undo.kind === 'cleared'
        ? t('sar:panel.agent.undo.cleared', { value: undo.value })
        : undo.kind === 'applied'
          ? t('sar:panel.agent.undo.applied', { value: undo.value })
          : undo.previousWrites.length > 1
            ? t('sar:panel.agent.undo.saved_many', { value: undo.value, count: undo.previousWrites.length })
            : t('sar:panel.agent.undo.saved', { label: undo.label, value: undo.value });

  return (
    <Card className="flex items-center justify-between gap-sm p-2.5 text-xs">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-xs">
        <Tag color="grey" size="xs">
          {t('sar:draft.status.human')}
        </Tag>
        <span className="text-grey-primary break-words">{message}</span>
      </div>
      <div className="flex shrink-0 items-center gap-xs">
        {undo.previousWrites.length > 0 ? (
          <Button
            variant="primary"
            appearance="link"
            size="small"
            disabled={readOnly || hasUnsavedChanges || updateFields.isPending || !canUndo}
            onClick={() => void handleUndo()}
          >
            {t('sar:draft.value.undo')}
          </Button>
        ) : null}
        <Button
          variant="secondary"
          appearance="link"
          mode="icon"
          size="small"
          aria-label={t('sar:panel.agent.undo.dismiss')}
          onClick={onDone}
        >
          <Icon icon="cross" className="size-3.5" />
        </Button>
      </div>
    </Card>
  );
}

/** Figma A8 · Collapsible confidence briefing card with bulk-accept high confidence and low-confidence stepper. */
export function DraftBriefingCard({
  sar,
  schema,
  defaultOpen = true,
  onJumpToField,
}: {
  sar: Sar;
  schema: SarSchema | undefined;
  defaultOpen?: boolean;
  onJumpToField: (path: string) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const markReviewed = useMarkSarReviewedMutation(sar);
  const readOnly = isSarDraftReadOnly(sar);
  const { low, medium, high } = sarConfidenceSummary(sar, schema);
  const [manualOpen, setManualOpen] = useState<boolean | null>(null);
  const [reviewingLow, setReviewingLow] = useState(false);
  const [lowIndex, setLowIndex] = useState(0);

  if (!schema || (low.length === 0 && medium.length === 0 && high.length === 0)) return null;

  const open = manualOpen ?? defaultOpen;
  const activeLowPos = low.length > 0 ? lowIndex % low.length : 0;
  const activeLowPath = reviewingLow && low.length > 0 ? low[activeLowPos] : null;
  const activeLowValue = activeLowPath ? sar.values[activeLowPath] : undefined;
  const activeLowLabel = activeLowPath ? (schema ? sarPathLabel(schema, sar, activeLowPath) : activeLowPath) : null;

  const handleAcceptHigh = async () => {
    if (high.length === 0) return;
    try {
      await markReviewed.mutateAsync(high);
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  };

  return (
    <Card color="purple" className="flex flex-col gap-sm p-2.5 text-xs">
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-xs text-start"
        onClick={() => setManualOpen(!open)}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-xs">
          <Icon
            icon="caret-down"
            className={cn('size-3.5 shrink-0 text-purple-primary transition-transform', !open && '-rotate-90')}
            aria-hidden
          />
          <span className="text-2xs text-purple-primary font-semibold uppercase">
            {t('sar:panel.agent.briefing.title')}
          </span>
          {!open ? (
            <>
              {low.length > 0 ? (
                <Tag color="orange" size="xs">
                  {low.length}
                </Tag>
              ) : null}
              {medium.length > 0 ? (
                <Tag color="purple" size="xs">
                  {medium.length}
                </Tag>
              ) : null}
              {high.length > 0 ? (
                <Tag color="green" size="xs">
                  {high.length}
                </Tag>
              ) : null}
            </>
          ) : null}
        </div>
        <span className="text-2xs text-purple-primary shrink-0 font-medium">
          {t(open ? 'sar:panel.agent.collapse' : 'sar:panel.agent.expand')}
        </span>
      </button>

      {open ? (
        <>
          <ul className="flex flex-col gap-1 text-grey-primary">
            {low.length > 0 ? (
              <li className="flex items-center gap-xs">
                <Tag color="orange" size="xs">
                  {low.length}
                </Tag>
                <span>{t('sar:panel.agent.briefing.low', { count: low.length })}</span>
              </li>
            ) : null}
            {medium.length > 0 ? (
              <li className="flex items-center gap-xs">
                <Tag color="purple" size="xs">
                  {medium.length}
                </Tag>
                <span>{t('sar:panel.agent.briefing.medium', { count: medium.length })}</span>
              </li>
            ) : null}
            {high.length > 0 ? (
              <li className="flex items-center gap-xs">
                <Tag color="green" size="xs">
                  {high.length}
                </Tag>
                <span>{t('sar:panel.agent.briefing.high', { count: high.length })}</span>
              </li>
            ) : null}
          </ul>
          <div className="flex flex-wrap gap-1.5">
            {low.length > 0 ? (
              <Button
                variant="primary"
                size="small"
                onClick={() => {
                  setReviewingLow(true);
                  setLowIndex(0);
                  const first = low[0];
                  if (first) onJumpToField(first);
                }}
              >
                {t('sar:panel.agent.briefing.review_low', { count: low.length })}
              </Button>
            ) : null}
            {high.length > 0 ? (
              <Button
                variant="secondary"
                size="small"
                disabled={readOnly || markReviewed.isPending}
                onClick={() => void handleAcceptHigh()}
              >
                {t('sar:panel.agent.briefing.accept_high', { count: high.length })}
              </Button>
            ) : null}
          </div>
          {activeLowPath && activeLowLabel ? (
            <div className="border-grey-border bg-surface-card flex flex-col gap-1.5 rounded-md border px-2.5 py-2">
              <div className="flex items-center justify-between gap-xs">
                <span className="text-2xs text-purple-primary font-semibold uppercase">
                  {t('sar:panel.agent.briefing.next_up', { current: activeLowPos + 1, total: low.length })}
                </span>
                <Tag color="orange" size="xs">
                  {t('sar:draft.confidence.low')}
                </Tag>
              </div>
              <span className="font-medium text-grey-primary">{activeLowLabel}</span>
              {activeLowValue?.justification ? (
                <ExpandableText text={activeLowValue.justification} className="text-grey-secondary leading-snug" />
              ) : null}
              <div className="flex items-center gap-xs">
                <Button
                  variant="primary"
                  appearance="stroked"
                  size="small"
                  onClick={() => onJumpToField(activeLowPath)}
                >
                  {t('sar:panel.agent.briefing.open_in_facts')}
                </Button>
                {low.length > 1 ? (
                  <Button
                    variant="secondary"
                    appearance="link"
                    size="small"
                    onClick={() => {
                      const nextIndex = (activeLowPos + 1) % low.length;
                      setLowIndex(nextIndex);
                      const nextPath = low[nextIndex];
                      if (nextPath) onJumpToField(nextPath);
                    }}
                  >
                    {t('sar:panel.agent.briefing.skip')}
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

/** Figma A9 · Follows the currently focused field in Draft & edit, showing reasoning and sources. */
export function FieldFocusCard({
  sar,
  schema,
  path,
  onClose,
  onPreviewObject,
}: {
  sar: Sar;
  schema: SarSchema | undefined;
  path: string;
  onClose: () => void;
  onPreviewObject: (ref: SarObjectRef) => void;
}) {
  const { t } = useTranslation(['sar']);
  const [showAllSources, setShowAllSources] = useState(false);
  const value = sar.values[path];
  if (!value) return null;
  const label = schema ? sarPathLabel(schema, sar, path) : path;
  const hasMoreSources = value.sources.length > COMPACT_SOURCES_LIMIT;
  const visibleSources =
    hasMoreSources && !showAllSources ? value.sources.slice(0, COMPACT_SOURCES_LIMIT) : value.sources;

  return (
    <Card className="flex flex-col gap-1.5 p-2.5 text-xs">
      <div className="flex items-center justify-between gap-xs">
        <span className="text-2xs text-purple-primary truncate font-semibold uppercase">
          {t('sar:panel.agent.focus.title', { label })}
        </span>
        <Button
          variant="secondary"
          appearance="link"
          mode="icon"
          size="small"
          aria-label={t('sar:panel.agent.focus.close')}
          onClick={onClose}
        >
          <Icon icon="cross" className="size-3.5" />
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-xs">
        <span className="font-medium text-grey-primary">{value.value || '—'}</span>
        {value.confidence ? (
          <Tag
            color={value.confidence === 'low' ? 'orange' : value.confidence === 'high' ? 'green' : 'purple'}
            size="xs"
          >
            {t(confidenceLabelKey[value.confidence])}
          </Tag>
        ) : null}
      </div>
      {value.justification ? (
        <ExpandableText text={value.justification} className="text-grey-secondary leading-snug" />
      ) : null}
      {visibleSources.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-2xs text-grey-secondary">{t('sar:draft.details.sources')}</span>
          {visibleSources.map((source) => (
            <button
              key={`${source.table}/${source.objectId}/${source.field}`}
              type="button"
              className="bg-purple-background-light text-purple-primary cursor-pointer rounded px-1.5 py-0.5 text-2xs font-medium hover:underline"
              onClick={() => onPreviewObject({ table: source.table, objectId: source.objectId })}
            >
              {source.table} · {source.objectId} · {source.field}
            </button>
          ))}
          {hasMoreSources ? (
            <Button
              variant="primary"
              appearance="link"
              size="small"
              aria-expanded={showAllSources}
              onClick={() => setShowAllSources((open) => !open)}
            >
              {t(showAllSources ? 'sar:export.blocked.show_less' : 'sar:export.blocked.show_more')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
