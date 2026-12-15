import { type Sar, type SarRefusal, type SarRefusalCode, sarFormatFamily } from '@app-builder/models/sar';
import { useQueryClient } from '@tanstack/react-query';
import { type ParseKeys } from 'i18next';
import { createContext, useCallback, useContext } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { caseSarsQueryKey } from './case-sars';
import { sarFormatParametersQueryKey } from './format-parameters';
import { sarQueryKey, useApplySar } from './sar';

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
} as const satisfies Record<SarRefusalCode, ParseKeys<['sar']>>;

export function isSarRefusal(result: object): result is SarRefusal {
  return 'error' in result;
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
      const details =
        result.issues.length > 0 ? result.issues.map((i) => i.message) : result.message ? [result.message] : [];
      toast.error([t(sarRefusalMessageKey[result.error]), ...details].join('\n'));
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
