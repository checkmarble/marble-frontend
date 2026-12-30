import { Callout } from '@app-builder/components/Callout';
import { Spinner } from '@app-builder/components/Spinner';
import { isSarJobStuck, isSarLocked, type Sar, type SarGeneration } from '@app-builder/models/sar';
import { useSarQuestionsQuery } from '@app-builder/queries/sar/draft';
import { useResumeSarJobMutation } from '@app-builder/queries/sar/generate';
import { useSarJobQuery } from '@app-builder/queries/sar/job';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button } from 'ui-design-system';
import { Icon } from 'ui-icons';

type SarGenerationStatusProps = {
  sar: Sar;
  jobId?: string | null;
  reviewResultReady?: boolean;
  onShowQuestion?: (questionId: string) => void;
  onDismiss?: () => void;
};

export function SarGenerationStatus({ sar, jobId, ...reviewProps }: SarGenerationStatusProps) {
  const { t } = useTranslation(['sar']);
  const trackedJobId = jobId ?? sar.activeJobId ?? sar.generation?.jobId ?? null;
  if (!trackedJobId) return <p className="text-grey-secondary">{t('sar:generation.none')}</p>;
  const generation = sar.generation?.jobId === trackedJobId ? sar.generation : null;
  return <TrackedJob sar={sar} jobId={trackedJobId} generation={generation} {...reviewProps} />;
}

function TrackedJob({
  sar,
  jobId,
  generation,
  reviewResultReady,
  onShowQuestion,
  onDismiss,
}: Omit<SarGenerationStatusProps, 'jobId'> & { jobId: string; generation: SarGeneration | null }) {
  const { t } = useTranslation(['sar', 'common']);
  const jobQuery = useSarJobQuery(jobId);
  const resume = useResumeSarJobMutation(sar);
  const job = jobQuery.data;
  const status = job?.status ?? generation?.status ?? 'running';
  const isReview = job?.kind === 'review' || (job === undefined && generation === null);
  const resumeButton = isSarLocked(sar) ? null : (
    <Button
      data-test="sar-generation-resume"
      variant="secondary"
      disabled={resume.isPending}
      onClick={() => resume.mutateAsync(jobId).catch(() => toast.error(t('common:errors.unknown')))}
    >
      {t('sar:generation.resume')}
    </Button>
  );

  if (status === 'failed') {
    return (
      <Callout color="red" icon="error" bordered>
        <div className="flex flex-1 items-center justify-between gap-md">
          <div className="flex flex-col">
            <span className="font-medium">{t(isReview ? 'sar:recheck.failed' : 'sar:generation.failed')}</span>
            <span>{job?.lastError ?? generation?.error ?? t('common:global_error')}</span>
          </div>
          {resumeButton}
        </div>
      </Callout>
    );
  }
  if (status === 'done') {
    if (isReview && reviewResultReady && onShowQuestion && onDismiss) {
      return <ReviewResult key={jobId} sar={sar} onShowQuestion={onShowQuestion} onDismiss={onDismiss} />;
    }
    return (
      <Callout color="purple" icon="tick" bordered>
        {t(isReview ? 'sar:recheck.done' : 'sar:generation.done')}
      </Callout>
    );
  }
  // Subscribe to every successful poll, even when the job payload has stopped changing.
  if (job && isSarJobStuck(job, Math.max(jobQuery.dataUpdatedAt, Date.now()))) {
    return (
      <Callout color="orange" icon="warning" bordered>
        <div className="flex flex-1 items-center justify-between gap-md">
          <div className="flex flex-col">
            <span>{t(isReview ? 'sar:recheck.stuck' : 'sar:generation.stuck')}</span>
            {job.lastError ? <span className="text-grey-secondary">{job.lastError}</span> : null}
          </div>
          {resumeButton}
        </div>
      </Callout>
    );
  }
  return (
    <div role="status" className="flex flex-col gap-sm">
      <div className="flex items-center gap-sm">
        <Spinner className="size-4" />
        <span>{t(isReview ? 'sar:recheck.running' : 'sar:generation.running')}</span>
      </div>
      <p className="text-s text-grey-secondary">
        {t(isReview ? 'sar:recheck.running_hint' : 'sar:generation.running_hint')}
      </p>
      {job && job.total > 0 ? (
        <>
          <progress
            className="w-full"
            value={job.done}
            max={job.total}
            aria-label={t(isReview ? 'sar:recheck.progress_label' : 'sar:generation.progress_label')}
          />
          <span className="text-xs text-grey-secondary">
            {t('sar:generation.progress', { done: job.done, total: job.total })}
          </span>
        </>
      ) : null}
    </div>
  );
}

function ReviewResult({
  sar,
  onShowQuestion,
  onDismiss,
}: {
  sar: Sar;
  onShowQuestion: (questionId: string) => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation(['sar']);
  const questionsQuery = useSarQuestionsQuery(sar);
  const open = (questionsQuery.data ?? []).filter(
    (question) => question.kind === 'review_finding' && question.status === 'open',
  );
  const [foundAny] = useState(open.length > 0);
  const [first] = open;
  if (foundAny && !first) return null;
  return (
    <Callout role="status" color="purple" icon="tick" bordered>
      <div className="flex flex-1 items-center justify-between gap-md">
        <span>
          {questionsQuery.isError
            ? t('sar:recheck.done')
            : first
              ? t('sar:recheck.found', { count: open.length })
              : t('sar:recheck.none_found')}
        </span>
        <div className="flex items-center gap-xs">
          {first ? (
            <Button variant="secondary" size="small" onClick={() => onShowQuestion(first.id)}>
              {t('sar:recheck.show')}
            </Button>
          ) : null}
          <Button
            variant="secondary"
            appearance="link"
            mode="icon"
            size="small"
            aria-label={t('sar:recheck.dismiss')}
            onClick={onDismiss}
          >
            <Icon icon="cross" className="size-4" aria-hidden />
          </Button>
        </div>
      </div>
    </Callout>
  );
}
