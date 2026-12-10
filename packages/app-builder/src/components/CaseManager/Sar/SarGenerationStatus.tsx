import { Callout } from '@app-builder/components/Callout';
import { Spinner } from '@app-builder/components/Spinner';
import { isSarJobRunning, isSarJobStuck, type Sar, type SarGeneration } from '@app-builder/models/sar';
import { useResumeSarJobMutation } from '@app-builder/queries/sar/generate';
import { useSarJobQuery } from '@app-builder/queries/sar/job';
import { sarQueryKey } from '@app-builder/queries/sar/sar';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button } from 'ui-design-system';

export function SarGenerationStatus({ sar }: { sar: Sar }) {
  const { t } = useTranslation(['sar']);
  if (!sar.generation) return <p className="text-grey-secondary">{t('sar:generation.none')}</p>;
  return <GenerationJob sar={sar} generation={sar.generation} />;
}

function GenerationJob({ sar, generation }: { sar: Sar; generation: SarGeneration }) {
  const { t } = useTranslation(['sar', 'common']);
  const queryClient = useQueryClient();
  const jobQuery = useSarJobQuery(generation.jobId);
  const resume = useResumeSarJobMutation(sar);
  const job = jobQuery.data;
  const status = job?.status ?? generation.status;
  const ended = job !== undefined && !isSarJobRunning(job.status);

  useEffect(() => {
    // The SAR carries the generation's state: refetch it once the polled job ends.
    if (ended && isSarJobRunning(generation.status)) {
      void queryClient.invalidateQueries({ queryKey: sarQueryKey(sar.id) });
    }
  }, [ended, generation.status, queryClient, sar.id]);

  const resumeButton = (
    <Button
      variant="secondary"
      disabled={resume.isPending}
      onClick={() => resume.mutateAsync(generation.jobId).catch(() => toast.error(t('common:errors.unknown')))}
    >
      {t('sar:generation.resume')}
    </Button>
  );

  if (status === 'failed') {
    return (
      <Callout color="red" icon="error" bordered>
        <div className="flex flex-1 items-center justify-between gap-md">
          <div className="flex flex-col">
            <span className="font-medium">{t('sar:generation.failed')}</span>
            <span>{job?.lastError ?? generation.error ?? t('common:global_error')}</span>
          </div>
          {resumeButton}
        </div>
      </Callout>
    );
  }
  if (status === 'done') {
    return (
      <Callout color="purple" icon="tick" bordered>
        {t('sar:generation.done')}
      </Callout>
    );
  }
  if (job && isSarJobStuck(job, Date.now())) {
    return (
      <Callout color="orange" icon="warning" bordered>
        <div className="flex flex-1 items-center justify-between gap-md">
          <div className="flex flex-col">
            <span>{t('sar:generation.stuck')}</span>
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
        <span>{t('sar:generation.running')}</span>
      </div>
      <p className="text-s text-grey-secondary">{t('sar:generation.running_hint')}</p>
      {job && job.total > 0 ? (
        <>
          <progress
            className="w-full"
            value={job.done}
            max={job.total}
            aria-label={t('sar:generation.progress_label')}
          />
          <span className="text-xs text-grey-secondary">
            {t('sar:generation.progress', { done: job.done, total: job.total })}
          </span>
        </>
      ) : null}
    </div>
  );
}
