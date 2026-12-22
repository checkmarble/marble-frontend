import { type Sar, type SarSelectionChange } from '@app-builder/models/sar';
import { updateSarSelectionFn } from '@app-builder/server-fns/sar';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { sarQueryKey } from './sar';
import { useSettleSarWrite } from './sar-write';
import { sarDraftWriteScopeId } from './save-state';
import { sarInputsQueryKey } from './selection';

export const sarUpdateSelectionMutationKey = (sarId: string) => ['sar', 'update-selection', sarId] as const;

export function useUpdateSarSelectionMutation(sar: Sar) {
  const updateSarSelection = useServerFn(updateSarSelectionFn);
  const settle = useSettleSarWrite(sar);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: sarUpdateSelectionMutationKey(sar.id),
    scope: { id: sarDraftWriteScopeId(sar.id) },
    mutationFn: async (change: SarSelectionChange) => {
      const cached = queryClient.getQueryData<Sar>(sarQueryKey(sar.id));
      const version = Math.max(sar.version, cached?.version ?? 0);
      return settle(await updateSarSelection({ data: { sarId: sar.id, version, ...change } }));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: sarInputsQueryKey(sar.id) }),
  });
}
