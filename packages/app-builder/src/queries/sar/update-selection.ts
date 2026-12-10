import { type Sar, type SarSelectionChange } from '@app-builder/models/sar';
import { updateSarSelectionFn } from '@app-builder/server-fns/sar';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useSettleSarWrite } from './sar-write';
import { sarInputsQueryKey } from './selection';

export function useUpdateSarSelectionMutation(sar: Sar) {
  const updateSarSelection = useServerFn(updateSarSelectionFn);
  const settle = useSettleSarWrite(sar);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['sar', 'update-selection', sar.id],
    mutationFn: async (change: SarSelectionChange) =>
      settle(await updateSarSelection({ data: { sarId: sar.id, version: sar.version, ...change } })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: sarInputsQueryKey(sar.id) }),
  });
}
