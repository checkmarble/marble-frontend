import { createSarFn } from '@app-builder/server-fns/sar';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { caseSarsQueryKey } from './case-sars';
import { sarQueryKey } from './sar';

export function useCreateSarMutation(caseId: string) {
  const createSar = useServerFn(createSarFn);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['sar', 'create', caseId],
    mutationFn: (formatKey: string) => createSar({ data: { caseId, formatKey } }),
    onSuccess: async (sar) => {
      if (!sar) return;
      queryClient.setQueryData(sarQueryKey(sar.id), sar);
      await queryClient.invalidateQueries({ queryKey: caseSarsQueryKey(caseId) });
    },
  });
}
