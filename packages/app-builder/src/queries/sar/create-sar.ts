import { type Sar } from '@app-builder/models/sar';
import { createSarFn } from '@app-builder/server-fns/sar';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { caseSarsQueryKey } from './case-sars';
import { sarQueryKey } from './sar';
import { isSarRefusal, sarRefusalMessageKey } from './sar-write';

export function useCreateSarMutation(caseId: string) {
  const { t } = useTranslation(['sar']);
  const createSar = useServerFn(createSarFn);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['sar', 'create', caseId],
    mutationFn: async (formatKey: string): Promise<Sar | null> => {
      const result = await createSar({ data: { caseId, formatKey } });
      if (!result) return null;
      if (isSarRefusal(result)) {
        // Another SAR became current meanwhile: show it rather than displace it.
        toast.error(t(sarRefusalMessageKey[result.error]));
        await queryClient.invalidateQueries({ queryKey: caseSarsQueryKey(caseId) });
        return null;
      }
      return result;
    },
    onSuccess: async (sar) => {
      if (!sar) return;
      queryClient.setQueryData(sarQueryKey(sar.id), sar);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: caseSarsQueryKey(caseId) }),
        queryClient.invalidateQueries({ queryKey: ['cases'] }),
      ]);
    },
  });
}
