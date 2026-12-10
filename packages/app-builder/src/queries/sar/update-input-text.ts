import { type Sar } from '@app-builder/models/sar';
import { updateSarInputTextFn } from '@app-builder/server-fns/sar';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useSettleSarWrite } from './sar-write';

export function useUpdateSarInputTextMutation(sar: Sar) {
  const updateSarInputText = useServerFn(updateSarInputTextFn);
  const settle = useSettleSarWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'update-input-text', sar.id],
    mutationFn: async (inputText: string) =>
      settle(
        await updateSarInputText({
          data: { sarId: sar.id, version: sar.version, inputText, extraInfo: sar.extraInfo },
        }),
      ),
  });
}
