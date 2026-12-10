import { Callout } from '@app-builder/components/Callout';
import { Spinner } from '@app-builder/components/Spinner';
import { isSarJobRunning, isSarJobStuck, type Sar, type SarGeneration } from '@app-builder/models/sar';
import { sarQuestionsQueryKey } from '@app-builder/queries/sar/draft';
import { useResumeSarJobMutation } from '@app-builder/queries/sar/generate';
import { useSarJobQuery } from '@app-builder/queries/sar/job';
import { sarQueryKey } from '@app-builder/queries/sar/sar';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button } from 'ui-design-system';

export function SarGenerationStatus({ sar, jobId }: { sar: Sar; jobId?: string | null }) {
  const { t } = useTranslation(['sar']);
  const trackedJobId = jobId ?? sar.activeJobId ?? sar.generation?.jobId ?? null;
  if (!trackedJobId) return <p className="text-grey-secondary">{t('sar:generation.none')}</p>;
  const generation = sar.generation?.jobId === trackedJobId ? sar.generation : null;
  return <TrackedJob sar={sar} jobId={trackedJobId} generation={generation} />;
}

function TrackedJob({ sar, jobId, generation }: { sar: Sar; jobId: string; generation: SarGeneration | null }) {
  const { t } = useTranslation(['sar', 'common']);
  const queryClient = useQueryClient();
  const jobQuery = useSarJobQuery(jobId);
  const resume = useResumeSarJobMutation(sar);
  const job = jobQuery.data;
  const status = job?.status ?? generation?.status ?? 'running';
  const isReview = job?.kind === 'review' || (job === undefined && generation === null);
  const ended = job !== undefined && !isSarJobRunning(job.status);
  const settledRef = useRef<string | null>(null);

  useEffect(() => {
    // Refetch the SAR and its Questions once a polled generation or review job finishes.
    const sarStillTracksRunning =
      sar.activeJobId === jobId || (generation !== null && isSarJobRunning(generation.status));
    if (ended && (sarStillTracksRunning || (isReview && settledRef.current !== jobId))) {
      settledRef.current = jobId;
      void queryClient.invalidateQueries({ queryKey: sarQueryKey(sar.id) });
      void queryClient.invalidateQueries({ queryKey: sarQuestionsQueryKey(sar.id) });
    }
  }, [ended, generation, isReview, jobId, queryClient, sar.activeJobId, sar.id]);

  const resumeButton = (
    <Button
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
    return (
      <Callout color="purple" icon="tick" bordered>
        {t(isReview ? 'sar:recheck.done' : 'sar:generation.done')}
      </Callout>
    );
  }
  if (job && isSarJobStuck(job, Date.now())) {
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
