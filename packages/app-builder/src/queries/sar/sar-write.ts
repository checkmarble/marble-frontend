import { type Sar, type SarRefusal, type SarRefusalCode, sarFormatFamily } from '@app-builder/models/sar';
import { useQueryClient } from '@tanstack/react-query';
import { type ParseKeys } from 'i18next';
import { useCallback } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { sarFormatParametersQueryKey } from './format-parameters';
import { sarQueryKey, useApplySar } from './sar';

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
} as const satisfies Record<SarRefusalCode, ParseKeys<['sar']>>;

export function isSarRefusal(result: object): result is SarRefusal {
  return 'error' in result;
}

/** A refusal means the SAR changed on the backend (another writer, a generation that started): refetch it. */
export function useSettleSarWrite(sar: Pick<Sar, 'id' | 'formatKey'>) {
  const { t } = useTranslation(['sar']);
  const queryClient = useQueryClient();
  const applySar = useApplySar();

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
      await queryClient.invalidateQueries({ queryKey: sarQueryKey(sar.id) });
      return null;
    },
    [applySar, queryClient, sar.formatKey, sar.id, t],
  );
}
