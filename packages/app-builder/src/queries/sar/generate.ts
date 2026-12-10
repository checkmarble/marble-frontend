import { type Sar, type SarJob, type SarRefusal } from '@app-builder/models/sar';
import { generateSarFn, resumeSarJobFn, startSarReviewCheckFn } from '@app-builder/server-fns/sar';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { sarJobQueryKey } from './job';
import { sarQueryKey } from './sar';
import { isSarRefusal, useSettleSarWrite } from './sar-write';

/** Settles a job write: the job goes to the cache and the SAR is refetched to carry its new generation. */
function useSettleSarJobWrite(sar: Sar) {
  const queryClient = useQueryClient();
  const settle = useSettleSarWrite(sar);
  return async (result: { job: SarJob } | SarRefusal | undefined): Promise<SarJob | null> => {
    if (!result) return null;
    if (isSarRefusal(result)) {
      await settle(result);
      return null;
    }
    queryClient.setQueryData(sarJobQueryKey(result.job.id), result.job);
    await queryClient.invalidateQueries({ queryKey: sarQueryKey(sar.id) });
    return result.job;
  };
}

export function useGenerateSarMutation(sar: Sar) {
  const generateSar = useServerFn(generateSarFn);
  const settle = useSettleSarJobWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'generate', sar.id],
    mutationFn: async () => settle(await generateSar({ data: { sarId: sar.id } })),
  });
}

export function useResumeSarJobMutation(sar: Sar) {
  const resumeSarJob = useServerFn(resumeSarJobFn);
  const settle = useSettleSarJobWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'resume-job', sar.id],
    mutationFn: async (jobId: string) => settle(await resumeSarJob({ data: { jobId } })),
  });
}

export function useStartSarReviewCheckMutation(sar: Sar) {
  const startSarReviewCheck = useServerFn(startSarReviewCheckFn);
  const settle = useSettleSarJobWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'review-check', sar.id],
    mutationFn: async () => settle(await startSarReviewCheck({ data: { sarId: sar.id } })),
  });
}
