import { isSarLocked, type Sar, type SarJob, type SarRefusal } from '@app-builder/models/sar';
import {
  cancelSarJobFn,
  generateSarAnalysisFn,
  generateSarFn,
  resumeSarJobFn,
  startSarPrefillFn,
  startSarReviewCheckFn,
} from '@app-builder/server-fns/sar';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useTranslation } from 'react-i18next';
import { sarJobQueryKey } from './job';
import { sarQueryKey } from './sar';
import { flushSarWritesOrToast, isSarRefusal, useSettleSarWrite } from './sar-write';
import { sarInputsQueryKey } from './selection';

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
    if (!(await flushSarWritesOrToast(queryClient, sar.id, t))) return false;
    return !isSarLocked(queryClient.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sar);
  };
}

/** Starts a job once pending writes are flushed and the SAR is not locked, then settles the job write. */
function useStartSarJobMutation<TVariables = void>(
  sar: Sar,
  action: string,
  start: (variables: TVariables) => Promise<{ job: SarJob } | SarRefusal | undefined>,
) {
  const guard = useGuardSarPendingWrites(sar);
  const settle = useSettleSarJobWrite(sar);
  return useMutation({
    mutationKey: ['sar', action, sar.id],
    mutationFn: async (variables: TVariables) => {
      if (!(await guard())) return null;
      return settle(await start(variables));
    },
  });
}

export function useGenerateSarMutation(sar: Sar) {
  const generateSar = useServerFn(generateSarFn);
  return useStartSarJobMutation(sar, 'generate', () => generateSar({ data: { sarId: sar.id } }));
}

export function useGenerateSarAnalysisMutation(sar: Sar) {
  const generateSarAnalysis = useServerFn(generateSarAnalysisFn);
  return useStartSarJobMutation(sar, 'generate-analysis', ({ overwrite }: { overwrite: boolean }) =>
    generateSarAnalysis({ data: { sarId: sar.id, overwrite } }),
  );
}

export function useResumeSarJobMutation(sar: Sar) {
  const resumeSarJob = useServerFn(resumeSarJobFn);
  return useStartSarJobMutation(sar, 'resume-job', (jobId: string) => resumeSarJob({ data: { jobId } }));
}

export function useStartSarReviewCheckMutation(sar: Sar) {
  const startSarReviewCheck = useServerFn(startSarReviewCheckFn);
  return useStartSarJobMutation(sar, 'review-check', () => startSarReviewCheck({ data: { sarId: sar.id } }));
}

/** The standalone pre-fill suggests Inputs and raises early Questions; the Inputs stay browsable while it runs. */
export function useStartSarPrefillMutation(sar: Sar) {
  const startSarPrefill = useServerFn(startSarPrefillFn);
  return useStartSarJobMutation(sar, 'prefill', () => startSarPrefill({ data: { sarId: sar.id } }));
}

/** Stopping keeps what the job already wrote; the SAR and its Inputs are refetched to show it. */
export function useCancelSarJobMutation(sar: Sar) {
  const cancelSarJob = useServerFn(cancelSarJobFn);
  const queryClient = useQueryClient();
  const settle = useSettleSarJobWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'cancel-job', sar.id],
    mutationFn: async (jobId: string) => {
      const job = await settle(await cancelSarJob({ data: { jobId } }));
      if (job) await queryClient.invalidateQueries({ queryKey: sarInputsQueryKey(sar.id) });
      return job;
    },
  });
}
