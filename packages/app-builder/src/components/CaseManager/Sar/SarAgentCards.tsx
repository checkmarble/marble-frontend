import { Spinner } from '@app-builder/components/Spinner';
import {
  generateDraftBlockers,
  isSarJobRunning,
  type Sar,
  type SarObjectRef,
  type SarValue,
  sarFormatFamily,
} from '@app-builder/models/sar';
import { isSarDraftReadOnly, sarConfidenceSummary, sarPathLabel } from '@app-builder/models/sar-draft';
import { type SarSchema } from '@app-builder/models/sar-schema';
import { useMarkSarReviewedMutation, useUpdateSarFieldsMutation } from '@app-builder/queries/sar/draft';
import { useSarFormatParametersQuery } from '@app-builder/queries/sar/format-parameters';
import { useGenerateSarMutation } from '@app-builder/queries/sar/generate';
import { useSarJobQuery } from '@app-builder/queries/sar/job';
import { useSarSelectionQuery } from '@app-builder/queries/sar/selection';
import { type SarFieldWrite } from '@app-builder/server/sar';
import { type ParseKeys } from 'i18next';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, cn, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarGenerateBlockers } from './SarGenerateBlockers';

const confidenceLabelKey = {
  high: 'sar:draft.confidence.high',
  medium: 'sar:draft.confidence.medium',
  low: 'sar:draft.confidence.low',
} as const satisfies Record<NonNullable<SarValue['confidence']>, ParseKeys<['sar']>>;

export type SarLastAnswerUndo = {
  label: string;
  value: string;
  previousWrites: SarFieldWrite[];
};

/** Figma A6 · Inputs ready card shown in Step 1 before the draft is generated. */
export function InputsReadyCard({
  sar,
  canEditFormatParameters,
  onGenerated,
}: {
  sar: Sar;
  canEditFormatParameters: boolean;
  onGenerated: () => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const selectionQuery = useSarSelectionQuery(sar.id);
  const settingsQuery = useSarFormatParametersQuery(sarFormatFamily(sar.formatKey));
  const generate = useGenerateSarMutation(sar);
  const selection = selectionQuery.data ?? [];
  const blockers = generateDraftBlockers({
    selectionCount: selection.length,
    formatParameters: settingsQuery.data ?? null,
  });
  const ready = blockers.length === 0 && !selectionQuery.isPending && !settingsQuery.isPending;

  const handleGenerate = async () => {
    try {
      if (await generate.mutateAsync()) onGenerated();
    } catch {
      toast.error(t('common:errors.unknown'));
    }
  };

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
        disabled={!ready || generate.isPending || selectionQuery.isError}
        onClick={() => void handleGenerate()}
      >
        {t('sar:inputs.generate')}
      </Button>
      <p className="border-purple-border text-2xs text-grey-secondary rounded border border-dashed px-2 py-1.5">
        {t('sar:panel.agent.inputs.prefill_placeholder')}
      </p>
    </Card>
  );
}

/** Figma A7 · Live task checklist card shown in the side panel while a draft or re-check job runs. */
export function WorkingJobCard({ sar, schema, jobId }: { sar: Sar; schema: SarSchema | undefined; jobId: string }) {
  const { t } = useTranslation(['sar']);
  const jobQuery = useSarJobQuery(jobId);
  const job = jobQuery.data;
  const isReview = job?.kind === 'review' || (job === undefined && sar.generation?.jobId !== jobId);
  const { humanCount } = sarConfidenceSummary(sar);
  const progress = job && job.total > 0 ? Math.min(100, Math.round((job.done / job.total) * 100)) : 0;

  if (job && !isSarJobRunning(job.status)) return null;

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
      {job && job.tasks.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {job.tasks.map((task) => {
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

/** Figma A4 · Post-answer confirmation card with Undo to restore the previous field value. */
export function AnswerUndoBanner({ sar, undo, onDone }: { sar: Sar; undo: SarLastAnswerUndo; onDone: () => void }) {
  const { t } = useTranslation(['sar', 'common']);
  const updateFields = useUpdateSarFieldsMutation(sar);
  const readOnly = isSarDraftReadOnly(sar);

  const handleUndo = async () => {
    try {
      const updated = await updateFields.mutateAsync(undo.previousWrites);
      if (updated) onDone();
    } catch {
      toast.error(t('common:errors.unknown'));
    }
  };

  return (
    <Card className="flex items-center justify-between gap-sm p-2.5 text-xs">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-xs">
        <Tag color="grey" size="xs">
          {t('sar:draft.status.human')}
        </Tag>
        <span className="text-grey-primary break-words">
          {t('sar:panel.agent.undo.saved', { label: undo.label, value: undo.value })}
        </span>
      </div>
      {undo.previousWrites.length > 0 ? (
        <Button
          variant="primary"
          appearance="link"
          size="small"
          disabled={readOnly || updateFields.isPending}
          onClick={() => void handleUndo()}
        >
          {t('sar:draft.value.undo')}
        </Button>
      ) : null}
    </Card>
  );
}

/** Figma A8 · Confidence briefing card with bulk-accept high confidence and low-confidence stepper. */
export function DraftBriefingCard({
  sar,
  schema,
  onJumpToField,
}: {
  sar: Sar;
  schema: SarSchema | undefined;
  onJumpToField: (path: string) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const markReviewed = useMarkSarReviewedMutation(sar);
  const readOnly = isSarDraftReadOnly(sar);
  const { low, medium, high } = sarConfidenceSummary(sar);
  const [reviewingLow, setReviewingLow] = useState(false);
  const [lowIndex, setLowIndex] = useState(0);

  if (low.length === 0 && medium.length === 0 && high.length === 0) return null;

  const activeLowPath = reviewingLow && low.length > 0 ? low[lowIndex % low.length] : null;
  const activeLowValue = activeLowPath ? sar.values[activeLowPath] : undefined;
  const activeLowLabel = activeLowPath ? (schema ? sarPathLabel(schema, sar, activeLowPath) : activeLowPath) : null;

  const handleAcceptHigh = async () => {
    if (high.length === 0) return;
    try {
      await markReviewed.mutateAsync(high);
    } catch {
      toast.error(t('common:errors.unknown'));
    }
  };

  return (
    <Card color="purple" className="flex flex-col gap-sm p-2.5 text-xs">
      <span className="text-2xs text-purple-primary font-semibold uppercase">
        {t('sar:panel.agent.briefing.title')}
      </span>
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
              {t('sar:panel.agent.briefing.next_up', { current: (lowIndex % low.length) + 1, total: low.length })}
            </span>
            <Tag color="orange" size="xs">
              {t('sar:draft.confidence.low')}
            </Tag>
          </div>
          <span className="font-medium text-grey-primary">{activeLowLabel}</span>
          {activeLowValue?.justification ? (
            <p className="text-grey-secondary leading-snug">{activeLowValue.justification}</p>
          ) : null}
          <div className="flex items-center gap-xs">
            <Button variant="primary" appearance="stroked" size="small" onClick={() => onJumpToField(activeLowPath)}>
              {t('sar:panel.agent.briefing.open_in_facts')}
            </Button>
            {low.length > 1 ? (
              <Button
                variant="secondary"
                appearance="link"
                size="small"
                onClick={() => setLowIndex((index) => (index + 1) % low.length)}
              >
                {t('sar:panel.agent.briefing.skip')}
              </Button>
            ) : null}
          </div>
        </div>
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
  const value = sar.values[path];
  if (!value) return null;
  const label = schema ? sarPathLabel(schema, sar, path) : path;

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
      {value.justification ? <p className="text-grey-secondary leading-snug">{value.justification}</p> : null}
      {value.sources.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-2xs text-grey-secondary">{t('sar:draft.details.sources')}</span>
          {value.sources.map((source) => (
            <button
              key={`${source.table}/${source.objectId}/${source.field}`}
              type="button"
              className="bg-purple-background-light text-purple-primary rounded px-1.5 py-0.5 text-2xs font-medium hover:underline"
              onClick={() => onPreviewObject({ table: source.table, objectId: source.objectId })}
            >
              {source.table} · {source.objectId} · {source.field}
            </button>
          ))}
        </div>
      ) : null}
      {value.origin === 'llm' ? (
        <div className="border-grey-border flex flex-col gap-0.5 border-t pt-1.5">
          <span className="text-2xs text-grey-secondary font-medium uppercase">
            {t('sar:panel.agent.focus.alternatives_title')}
          </span>
          <p className="text-2xs text-grey-secondary">{t('sar:panel.agent.focus.alternatives_placeholder')}</p>
        </div>
      ) : null}
    </Card>
  );
}

type IssueFilter = 'all' | 'blocking' | 'warning';

/** Figma A10 / A10b · Filterable validation issues & warnings triage inside the side panel. */
export function IssuesTriageCard({
  sar,
  schema,
  onJumpToField,
}: {
  sar: Sar;
  schema: SarSchema | undefined;
  onJumpToField: (path: string) => void;
}) {
  const { t } = useTranslation(['sar']);
  const [filter, setFilter] = useState<IssueFilter>('all');

  if (sar.issues.length === 0) return null;

  const blocking = sar.issues.filter((issue) => issue.severity === 'blocking');
  const warnings = sar.issues.filter((issue) => issue.severity === 'warning');
  const visible = filter === 'blocking' ? blocking : filter === 'warning' ? warnings : sar.issues;

  return (
    <Card className="flex flex-col gap-sm p-2.5 text-xs">
      <span className="text-2xs text-grey-secondary font-semibold uppercase">{t('sar:panel.agent.issues.title')}</span>
      <div className="flex flex-wrap gap-1" role="group" aria-label={t('sar:panel.agent.issues.title')}>
        {(
          [
            ['all', t('sar:panel.agent.issues.all', { count: sar.issues.length })],
            ['blocking', t('sar:panel.agent.issues.blocking', { count: blocking.length })],
            ['warning', t('sar:panel.agent.issues.warnings', { count: warnings.length })],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              'h-6 rounded-md px-2 text-2xs font-medium transition-colors',
              filter === value
                ? 'bg-purple-primary text-grey-white'
                : 'bg-purple-background-light text-purple-primary hover:bg-purple-background',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <ul className="flex flex-col gap-1.5">
        {visible.slice(0, 6).map((issue) => {
          const label = schema ? sarPathLabel(schema, sar, issue.path) : issue.path;
          return (
            <li
              key={`${issue.path}/${issue.code}`}
              className="border-grey-border flex items-start justify-between gap-xs border-t pt-1.5 first:border-t-0 first:pt-0"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-1">
                  <Tag color={issue.severity === 'blocking' ? 'red' : 'orange'} size="xs">
                    {t(issue.severity === 'blocking' ? 'sar:draft.issue.blocking' : 'sar:draft.issue.warning')}
                  </Tag>
                  <span className="truncate font-medium text-grey-primary">{label}</span>
                </div>
                <p className="text-grey-secondary break-words">{issue.message}</p>
              </div>
              <Button
                variant="primary"
                appearance="link"
                size="small"
                className="shrink-0"
                onClick={() => onJumpToField(issue.path)}
              >
                {t('sar:export.blocked.fix')}
              </Button>
            </li>
          );
        })}
      </ul>
      {blocking.length > 0 ? (
        <Button
          variant="primary"
          size="small"
          className="self-start"
          onClick={() => {
            const first = blocking[0];
            if (first) onJumpToField(first.path);
          }}
        >
          {t('sar:panel.agent.issues.fix_blocking', { count: blocking.length })}
        </Button>
      ) : null}
      <p className="border-grey-border text-2xs text-grey-secondary rounded border border-dashed px-2 py-1.5">
        {t('sar:panel.agent.issues.placeholder')}
      </p>
    </Card>
  );
}

/** Figma A11 · Pre-send summary shown in Step 3 (Review & file), with placeholders for Block 2 workflow items. */
export function BeforeSendCard({ sar }: { sar: Sar }) {
  const { t } = useTranslation(['sar']);
  const blockingCount = sar.issues.filter((issue) => issue.severity === 'blocking').length;
  const { humanCount } = sarConfidenceSummary(sar);

  return (
    <Card color="purple" className="flex flex-col gap-sm p-2.5 text-xs">
      <span className="text-2xs text-purple-primary font-semibold uppercase">
        {t('sar:panel.agent.before_send.title')}
      </span>
      <ul className="flex flex-col gap-1.5">
        <li className="flex items-center gap-xs">
          <Icon
            icon={blockingCount === 0 ? 'tick' : 'error'}
            className={cn('size-3.5 shrink-0', blockingCount === 0 ? 'text-green-primary' : 'text-red-primary')}
            aria-hidden
          />
          <span className="text-grey-primary">
            {blockingCount === 0
              ? t('sar:panel.agent.before_send.valid')
              : t('sar:panel.agent.before_send.errors', { count: blockingCount })}
          </span>
        </li>
        <li className="flex items-center gap-xs">
          <Icon icon="tick" className="size-3.5 shrink-0 text-green-primary" aria-hidden />
          <span className="text-grey-primary">
            {t('sar:panel.agent.before_send.human_kept', { count: humanCount })}
          </span>
        </li>
        <li className="flex items-center justify-between gap-xs text-grey-secondary">
          <span>{t('sar:panel.agent.before_send.documents')}</span>
          <Tag color="grey" size="xs">
            {t('sar:panel.agent.before_send.coming_soon')}
          </Tag>
        </li>
      </ul>
      <div className="flex items-center gap-xs">
        <Button variant="primary" size="small" disabled>
          {t('sar:panel.agent.before_send.send_review')}
        </Button>
        <Tag color="grey" size="xs">
          {t('sar:panel.agent.before_send.coming_soon')}
        </Tag>
      </div>
    </Card>
  );
}
