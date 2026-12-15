import { Spinner } from '@app-builder/components/Spinner';
import { SAR_STEPS, type Sar, type SarStep } from '@app-builder/models/sar';
import {
  filterSarAuditEvents,
  SAR_AUDIT_FILTER_ALL,
  type SarAuditActor,
  type SarAuditFilter,
  type SarAuditKind,
  sarAuditStepSummaries,
} from '@app-builder/models/sar-agent';
import { sarPathLabel } from '@app-builder/models/sar-draft';
import { type SarSchema } from '@app-builder/models/sar-schema';
import { useSarAuditTrailQuery } from '@app-builder/queries/sar/agent';
import { useFormatDateTime } from '@app-builder/utils/format';
import { exhaustiveUnionList } from '@app-builder/utils/types';
import { type ParseKeys } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Input, Tag } from 'ui-design-system';

const SAR_AUDIT_KINDS = exhaustiveUnionList<SarAuditKind>()([
  'question',
  'answer',
  'edit',
  'decision',
  'message',
  'transition',
  'job',
]);
const SAR_AUDIT_ACTORS = exhaustiveUnionList<SarAuditActor>()(['agent', 'analyst', 'system']);

const stepLabelKey = {
  inputs: 'sar:steps.inputs',
  draft: 'sar:steps.draft',
  review: 'sar:steps.review',
} as const satisfies Record<SarStep, ParseKeys<['sar']>>;

const kindLabelKey = {
  question: 'sar:audit.kind.question',
  answer: 'sar:audit.kind.answer',
  edit: 'sar:audit.kind.edit',
  decision: 'sar:audit.kind.decision',
  message: 'sar:audit.kind.message',
  transition: 'sar:audit.kind.transition',
  job: 'sar:audit.kind.job',
} as const satisfies Record<SarAuditKind, ParseKeys<['sar']>>;

const kindCountKey = {
  question: 'sar:audit.count.question',
  answer: 'sar:audit.count.answer',
  edit: 'sar:audit.count.edit',
  decision: 'sar:audit.count.decision',
  message: 'sar:audit.count.message',
  transition: 'sar:audit.count.transition',
  job: 'sar:audit.count.job',
} as const satisfies Record<SarAuditKind, ParseKeys<['sar']>>;

const actorLabelKey = {
  agent: 'sar:audit.actor.agent',
  analyst: 'sar:audit.actor.analyst',
  system: 'sar:audit.actor.system',
} as const satisfies Record<SarAuditActor, ParseKeys<['sar']>>;

const SELECT_CLASS =
  'border-grey-border bg-surface-card text-grey-primary h-7 min-w-0 flex-1 rounded-md border px-2 text-xs outline-none focus:border-purple-primary';

/** Figma A3–A12 · Earlier steps folded to their counts; Show opens them in the Audit trail. */
export function SarFoldedSteps({ sar, step, onShow }: { sar: Sar; step: SarStep; onShow: (step: SarStep) => void }) {
  const { t } = useTranslation(['sar']);
  const auditQuery = useSarAuditTrailQuery(sar, { enabled: true });
  const earlier = SAR_STEPS.slice(0, SAR_STEPS.indexOf(step));
  const summaries = sarAuditStepSummaries(auditQuery.data ?? [], earlier);
  if (summaries.length === 0) return null;

  return (
    <ul aria-label={t('sar:audit.folded_label')} className="flex flex-col gap-1">
      {summaries.map((summary) => (
        <li
          key={summary.step}
          className="border-grey-border bg-grey-background-light flex items-center justify-between gap-xs rounded-md border px-2 py-1 text-2xs"
        >
          <span className="min-w-0 truncate text-grey-secondary">
            {[
              t('sar:audit.step_heading', {
                index: SAR_STEPS.indexOf(summary.step) + 1,
                step: t(stepLabelKey[summary.step]),
              }),
              ...SAR_AUDIT_KINDS.flatMap((kind) => {
                const count = summary.counts[kind] ?? 0;
                return count > 0 ? [t(kindCountKey[kind], { count })] : [];
              }),
            ].join(' · ')}
          </span>
          <Button
            variant="primary"
            appearance="link"
            size="small"
            aria-label={t('sar:audit.show_step', { step: t(stepLabelKey[summary.step]) })}
            onClick={() => onShow(summary.step)}
          >
            {t('sar:audit.show')}
          </Button>
        </li>
      ))}
    </ul>
  );
}

/**
 * Figma A13 · The detailed Audit trail: every recorded event, oldest first, grouped by step, with actor and time,
 * searchable and filterable. The case timeline keeps only the SAR's transitions.
 */
export function SarAuditTrailTab({
  sar,
  schema,
  initialStep,
  onJumpToField,
}: {
  sar: Sar;
  schema: SarSchema | undefined;
  initialStep: SarStep | null;
  onJumpToField: (path: string) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const formatDateTime = useFormatDateTime();
  const auditQuery = useSarAuditTrailQuery(sar, { enabled: true });
  const [filter, setFilter] = useState<SarAuditFilter>({ ...SAR_AUDIT_FILTER_ALL, step: initialStep ?? 'all' });

  if (auditQuery.isPending) return <Spinner className="size-5" />;
  if (auditQuery.isError) return <p className="text-xs text-red-primary">{t('common:global_error')}</p>;

  const events = filterSarAuditEvents(auditQuery.data, filter);
  const filtered =
    filter.query.trim() !== '' || filter.actor !== 'all' || filter.kind !== 'all' || filter.step !== 'all';

  return (
    <section aria-label={t('sar:audit.title')} className="flex flex-col gap-sm text-xs">
      <Input
        size="medium"
        startAdornment="search"
        aria-label={t('sar:audit.search')}
        placeholder={t('sar:audit.search')}
        value={filter.query}
        onChange={(event) => setFilter({ ...filter, query: event.target.value })}
      />
      <div className="flex gap-xs">
        <select
          aria-label={t('sar:audit.filter.step')}
          className={SELECT_CLASS}
          value={filter.step}
          onChange={(event) => {
            const next = SAR_STEPS.find((step) => step === event.target.value);
            setFilter({ ...filter, step: next ?? 'all' });
          }}
        >
          <option value="all">{t('sar:audit.filter.all_steps')}</option>
          {SAR_STEPS.map((step) => (
            <option key={step} value={step}>
              {t(stepLabelKey[step])}
            </option>
          ))}
        </select>
        <select
          aria-label={t('sar:audit.filter.actor')}
          className={SELECT_CLASS}
          value={filter.actor}
          onChange={(event) => {
            const next = SAR_AUDIT_ACTORS.find((actor) => actor === event.target.value);
            setFilter({ ...filter, actor: next ?? 'all' });
          }}
        >
          <option value="all">{t('sar:audit.filter.all_actors')}</option>
          {SAR_AUDIT_ACTORS.map((actor) => (
            <option key={actor} value={actor}>
              {t(actorLabelKey[actor])}
            </option>
          ))}
        </select>
        <select
          aria-label={t('sar:audit.filter.kind')}
          className={SELECT_CLASS}
          value={filter.kind}
          onChange={(event) => {
            const next = SAR_AUDIT_KINDS.find((kind) => kind === event.target.value);
            setFilter({ ...filter, kind: next ?? 'all' });
          }}
        >
          <option value="all">{t('sar:audit.filter.all_kinds')}</option>
          {SAR_AUDIT_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {t(kindLabelKey[kind])}
            </option>
          ))}
        </select>
      </div>

      {events.length === 0 ? (
        <div className="flex items-center justify-between gap-xs text-grey-secondary">
          <span>{t(filtered ? 'sar:audit.no_match' : 'sar:audit.empty')}</span>
          {filtered ? (
            <Button variant="primary" appearance="link" size="small" onClick={() => setFilter(SAR_AUDIT_FILTER_ALL)}>
              {t('sar:audit.clear_filters')}
            </Button>
          ) : null}
        </div>
      ) : (
        SAR_STEPS.map((step) => {
          const inStep = events.filter((event) => event.step === step);
          if (inStep.length === 0) return null;
          return (
            <section key={step} aria-label={t(stepLabelKey[step])} className="flex flex-col gap-1">
              <h3 className="text-2xs text-grey-secondary font-semibold uppercase">
                {t('sar:audit.step_heading', { index: SAR_STEPS.indexOf(step) + 1, step: t(stepLabelKey[step]) })}
              </h3>
              <ol className="flex flex-col gap-1">
                {inStep.map((event) => (
                  <Card as="li" key={event.id} className="flex flex-col gap-0.5 px-2 py-1.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <Tag
                        color={event.actor === 'agent' ? 'purple' : event.actor === 'analyst' ? 'green' : 'grey'}
                        size="xs"
                      >
                        {t(actorLabelKey[event.actor])}
                      </Tag>
                      <Tag color="grey" size="xs">
                        {t(kindLabelKey[event.kind])}
                      </Tag>
                      <time dateTime={event.createdAt} className="text-2xs text-grey-secondary ms-auto">
                        {formatDateTime(event.createdAt, { dateStyle: 'short', timeStyle: 'short' })}
                      </time>
                    </div>
                    <p className="text-grey-primary">{event.summary}</p>
                    {event.detail ? <p className="whitespace-pre-wrap text-grey-secondary">{event.detail}</p> : null}
                    {event.path ? (
                      <button
                        type="button"
                        className="text-2xs text-purple-primary cursor-pointer self-start hover:underline"
                        onClick={() => event.path && onJumpToField(event.path)}
                      >
                        {schema ? sarPathLabel(schema, sar, event.path) : event.path}
                      </button>
                    ) : null}
                  </Card>
                ))}
              </ol>
            </section>
          );
        })
      )}
    </section>
  );
}
