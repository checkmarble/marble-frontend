import { type Sar } from '@app-builder/models/sar';
import { updateSarInputTextFn } from '@app-builder/server-fns/sar';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { sarQueryKey } from './sar';
import { useSettleSarWrite } from './sar-write';
import { runInSarDraftScope, SAR_INPUT_TEXT_WRITE_KEY, sarDraftWriteScopeId, trackSarWrite } from './save-state';

export function useUpdateSarInputTextMutation(sar: Sar) {
  const updateSarInputText = useServerFn(updateSarInputTextFn);
  const queryClient = useQueryClient();
  const settle = useSettleSarWrite(sar);

  const runUpdate = (inputText: string): Promise<Sar | null> =>
    trackSarWrite(queryClient, sar.id, {
      key: SAR_INPUT_TEXT_WRITE_KEY,
      run: async () => {
        const current = queryClient.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sar;
        const raw = await updateSarInputText({
          data: {
            sarId: sar.id,
            version: current.version,
            inputText,
            extraInfo: current.extraInfo,
          },
        });
        if (!raw) return null;
        return settle(raw);
      },
      isSuccess: (updated) => updated !== null,
      retry: async () => (await runInSarDraftScope(queryClient, sar.id, () => runUpdate(inputText))) !== null,
    });

  return useMutation({
    mutationKey: ['sar', 'update-input-text', sar.id],
    scope: { id: sarDraftWriteScopeId(sar.id) },
    mutationFn: runUpdate,
  });
}
