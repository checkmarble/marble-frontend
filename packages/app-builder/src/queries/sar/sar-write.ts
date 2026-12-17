import { type Sar, type SarRefusal, type SarRefusalCode, sarFormatFamily } from '@app-builder/models/sar';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { isRedirect } from '@tanstack/react-router';
import { type ParseKeys, type TFunction } from 'i18next';
import { createContext, useCallback, useContext } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { caseSarsQueryKey } from './case-sars';
import { sarFormatParametersQueryKey } from './format-parameters';
import { sarQueryKey, useApplySar } from './sar';
import { flushPendingSarWrites } from './save-state';

export const SarCaseChangeContext = createContext<((transitioned?: Sar) => void) | undefined>(undefined);
export const sarExportsQueryKey = (sarId: string) => ['sar', 'exports', sarId] as const;
export const sarTransitionsQueryKey = (sarId: string) => ['sar', 'transitions', sarId] as const;
export const sarDocumentsQueryKey = (sarId: string) => ['sar', 'documents', sarId] as const;

export function useRefreshSarCase({ id, caseId }: Pick<Sar, 'id' | 'caseId'>) {
  const queryClient = useQueryClient();
  const onCaseChanged = useContext(SarCaseChangeContext);
  return useCallback(
    async (transitioned?: Sar) => {
      onCaseChanged?.(transitioned);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: sarQueryKey(id) }),
        queryClient.invalidateQueries({ queryKey: caseSarsQueryKey(caseId) }),
        queryClient.invalidateQueries({ queryKey: sarTransitionsQueryKey(id) }),
        queryClient.invalidateQueries({ queryKey: sarExportsQueryKey(id) }),
        queryClient.invalidateQueries({ queryKey: sarDocumentsQueryKey(id) }),
        queryClient.invalidateQueries({ queryKey: ['cases'] }),
      ]);
    },
    [caseId, id, onCaseChanged, queryClient],
  );
}

export const sarRefusalMessageKey = {
  sar_version_conflict: 'sar:refusal.sar_version_conflict',
  sar_already_generated: 'sar:refusal.sar_already_generated',
  sar_selection_frozen: 'sar:refusal.sar_selection_frozen',
  sar_generation_preconditions: 'sar:refusal.sar_generation_preconditions',
  sar_generation_in_progress: 'sar:refusal.sar_generation_in_progress',
  sar_invalid_settings: 'sar:refusal.sar_invalid_settings',
  sar_invalid_field: 'sar:refusal.sar_invalid_field',
  sar_invalid_request: 'sar:refusal.sar_invalid_request',
  sar_export_blocked: 'sar:refusal.sar_export_blocked',
  sar_question_blocking: 'sar:refusal.sar_question_blocking',
  sar_ai_unavailable: 'sar:refusal.sar_ai_unavailable',
  sar_ai_not_configured: 'sar:refusal.sar_ai_not_configured',
  sar_transition_not_allowed: 'sar:refusal.sar_transition_not_allowed',
  sar_locked: 'sar:refusal.sar_locked',
  sar_export_outdated: 'sar:refusal.sar_export_outdated',
  sar_export_invalid: 'sar:refusal.sar_export_invalid',
  sar_current_exists: 'sar:refusal.sar_current_exists',
  sar_ratings_incomplete: 'sar:refusal.sar_ratings_incomplete',
  sar_documents_invalid: 'sar:refusal.sar_documents_invalid',
  sar_analysis_human_written: 'sar:refusal.sar_analysis_human_written',
  sar_analysis_overwrite_unconfirmed: 'sar:refusal.sar_analysis_overwrite_unconfirmed',
} as const satisfies Record<SarRefusalCode, ParseKeys<['sar']>>;

export function isSarRefusal(result: object): result is SarRefusal {
  return 'error' in result;
}

export function toastSarRefusal(t: TFunction<['sar']>, refusal: SarRefusal): void {
  const details =
    refusal.issues.length > 0 ? refusal.issues.map((i) => i.message) : refusal.message ? [refusal.message] : [];
  toast.error([t(sarRefusalMessageKey[refusal.error]), ...details].join('\n'));
}

export async function flushSarWritesOrToast(
  queryClient: QueryClient,
  sarId: string,
  t: TFunction<['sar']>,
): Promise<boolean> {
  const flushed = await flushPendingSarWrites(queryClient, sarId);
  if (flushed.ok) return true;
  toast.error(t(flushed.reason === 'save_failed' ? 'sar:save.blocked_by_error' : 'sar:save.blocked_by_unsaved'), {
    id: `sar-save-blocked-${sarId}`,
  });
  return false;
}

export function useSarAction() {
  const { t } = useTranslation(['common']);
  return useCallback(
    async <T>(run: () => Promise<T>, message?: string): Promise<T | undefined> => {
      try {
        return await run();
      } catch (error) {
        if (isRedirect(error)) throw error;
        toast.error(message ?? t('common:errors.unknown'));
        return undefined;
      }
    },
    [t],
  );
}

/** A refusal means the SAR changed on the backend (another writer, a generation that started): refetch it. */
export function useSettleSarWrite(sar: Pick<Sar, 'id' | 'caseId' | 'formatKey'>) {
  const { t } = useTranslation(['sar']);
  const queryClient = useQueryClient();
  const applySar = useApplySar();
  const refresh = useRefreshSarCase(sar);

  return useCallback(
    async (result: { sar: Sar } | SarRefusal | undefined): Promise<Sar | null> => {
      if (!result) return null;
      if (!isSarRefusal(result)) {
        applySar(result.sar);
        return result.sar;
      }
      toastSarRefusal(t, result);
      if (result.error === 'sar_generation_preconditions') {
        void queryClient.invalidateQueries({ queryKey: sarFormatParametersQueryKey(sarFormatFamily(sar.formatKey)) });
      }
      if (result.error === 'sar_version_conflict' || result.error === 'sar_locked') {
        await refresh();
      } else {
        await queryClient.invalidateQueries({ queryKey: sarQueryKey(sar.id) });
      }
      return null;
    },
    [applySar, queryClient, refresh, sar.formatKey, sar.id, t],
  );
}
