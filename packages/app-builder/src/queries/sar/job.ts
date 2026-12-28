import { isSarJobRunning, type Sar } from '@app-builder/models/sar';
import { getSarJobFn } from '@app-builder/server-fns/sar';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useRef, useState } from 'react';
import { sarQuestionsQueryKey } from './draft';
import { sarQueryKey } from './sar';
import { sarInputsQueryKey } from './selection';

const SAR_JOB_POLL_INTERVAL_MS = 2000;

export const sarJobQueryKey = (jobId: string) => ['sar', 'job', jobId] as const;

export function useSarJobQuery(jobId: string | null, track = false) {
  const getSarJob = useServerFn(getSarJobFn);
  return useQuery({
    queryKey: jobId ? sarJobQueryKey(jobId) : ['sar', 'job', null],
    queryFn: jobId ? () => getSarJob({ data: { jobId } }) : skipToken,
    enabled: track && !!jobId,
    refetchInterval: !track
      ? false
      : (query) => (!query.state.data || isSarJobRunning(query.state.data.status) ? SAR_JOB_POLL_INTERVAL_MS : false),
  });
}

// Poll once per workspace, even while the analyst is looking at Inputs or has
// hidden the Case Agent panel. Both progress views subscribe to the same cache.
export function useTrackSarJob(sar: Sar | undefined) {
  const client = useQueryClient();
  const { prefill: prefillOn } = useSarCapabilities();
  const [reviewJobId, setReviewJobId] = useState<string | null>(null);
  // Set once the Questions are refetched: before that, a finished Re-check would look like it found nothing.
  const [reviewResultJobId, setReviewResultJobId] = useState<string | null>(null);
  const generation = sar?.generation;
  const prefill = prefillOn ? sar?.prefill : null;
  const jobId =
    sar?.activeJobId ??
    reviewJobId ??
    (generation && generation.status !== 'done' ? generation.jobId : null) ??
    (prefill && isSarJobRunning(prefill.status) ? prefill.jobId : null);
  const { data: job } = useSarJobQuery(jobId, true);
  const settled = useRef<string | null>(null);
  const sarId = sar?.id;
  useEffect(() => {
    if (!job || !sarId) return;
    if (isSarJobRunning(job.status)) {
      settled.current = null;
      return;
    }
    if (settled.current === job.id) return;
    settled.current = job.id;
    const refreshed = Promise.all([
      client.invalidateQueries({ queryKey: sarQueryKey(sarId) }),
      client.invalidateQueries({ queryKey: sarQuestionsQueryKey(sarId) }),
    ]);
    if (job.kind === 'review') {
      setReviewJobId(job.id);
      if (job.status === 'done') void refreshed.then(() => setReviewResultJobId(job.id));
    }
    if (job.kind === 'prefill') {
      void client.invalidateQueries({ queryKey: sarInputsQueryKey(sarId) });
    }
  }, [job, client, sarId]);

  // Before the job loads, a failed generation must not look running.
  const running = job
    ? isSarJobRunning(job.status)
    : sar?.activeJobId === jobId ||
      reviewJobId === jobId ||
      (generation?.jobId === jobId && isSarJobRunning(generation.status)) ||
      (prefill?.jobId === jobId && isSarJobRunning(prefill.status));
  return {
    jobId,
    activeJobId: jobId && running ? jobId : null,
    reviewResultReady: jobId !== null && jobId === reviewResultJobId,
    setReviewJobId,
  };
}
