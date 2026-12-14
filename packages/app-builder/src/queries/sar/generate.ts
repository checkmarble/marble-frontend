import { isSarLocked, type Sar, type SarJob, type SarRefusal } from '@app-builder/models/sar';
import { generateSarFn, resumeSarJobFn, startSarReviewCheckFn } from '@app-builder/server-fns/sar';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { sarJobQueryKey } from './job';
import { sarQueryKey } from './sar';
import { isSarRefusal, useSettleSarWrite } from './sar-write';
import { flushPendingSarWrites } from './save-state';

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

function useGuardSarPendingWrites(sar: Sar) {
  const { t } = useTranslation(['sar']);
  const queryClient = useQueryClient();
  return async (): Promise<boolean> => {
    if (isSarLocked(queryClient.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sar)) return false;
    const flushed = await flushPendingSarWrites(queryClient, sar.id);
    if (flushed.ok) return !isSarLocked(queryClient.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sar);
    toast.error(t(flushed.reason === 'save_failed' ? 'sar:save.blocked_by_error' : 'sar:save.blocked_by_unsaved'), {
      id: `sar-save-blocked-${sar.id}`,
    });
    return false;
  };
}

export function useGenerateSarMutation(sar: Sar) {
  const generateSar = useServerFn(generateSarFn);
  const guard = useGuardSarPendingWrites(sar);
  const settle = useSettleSarJobWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'generate', sar.id],
    mutationFn: async () => {
      if (!(await guard())) return null;
      return settle(await generateSar({ data: { sarId: sar.id } }));
    },
  });
}

export function useResumeSarJobMutation(sar: Sar) {
  const resumeSarJob = useServerFn(resumeSarJobFn);
  const guard = useGuardSarPendingWrites(sar);
  const settle = useSettleSarJobWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'resume-job', sar.id],
    mutationFn: async (jobId: string) => {
      if (!(await guard())) return null;
      return settle(await resumeSarJob({ data: { jobId } }));
    },
  });
}

export function useStartSarReviewCheckMutation(sar: Sar) {
  const startSarReviewCheck = useServerFn(startSarReviewCheckFn);
  const guard = useGuardSarPendingWrites(sar);
  const settle = useSettleSarJobWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'review-check', sar.id],
    mutationFn: async () => {
      if (!(await guard())) return null;
      return settle(await startSarReviewCheck({ data: { sarId: sar.id } }));
    },
  });
}
