import { isSarJobRunning } from '@app-builder/models/sar';
import { getSarJobFn } from '@app-builder/server-fns/sar';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

export const SAR_JOB_POLL_INTERVAL_MS = 2000;

export const sarJobQueryKey = (jobId: string) => ['sar', 'job', jobId] as const;

export function useSarJobQuery(jobId: string) {
  const getSarJob = useServerFn(getSarJobFn);
  return useQuery({
    queryKey: sarJobQueryKey(jobId),
    queryFn: () => getSarJob({ data: { jobId } }),
    refetchInterval: (query) =>
      !query.state.data || isSarJobRunning(query.state.data.status) ? SAR_JOB_POLL_INTERVAL_MS : false,
  });
}
