import {
  type Sar,
  type SarStructuredContextProposal,
  type SarStructuredContextSectionKey,
} from '@app-builder/models/sar';
import { rewriteSarStructuredContextSectionFn, updateSarStructuredContextFn } from '@app-builder/server-fns/sar';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { sarQueryKey } from './sar';
import { isSarRefusal, sarRefusalMessageKey, useSettleSarWrite } from './sar-write';
import { runInSarDraftScope, sarDraftWriteScopeId, trackSarWrite } from './save-state';

export function sarStructuredContextWriteKey(section: SarStructuredContextSectionKey): string {
  return `structured-context:${section}`;
}

type UpdateSarStructuredContextInput = {
  section: SarStructuredContextSectionKey;
  text?: string;
  accept?: boolean;
};

export function useUpdateSarStructuredContextMutation(sar: Sar) {
  const updateStructuredContext = useServerFn(updateSarStructuredContextFn);
  const queryClient = useQueryClient();
  const settle = useSettleSarWrite(sar);

  const runUpdate = (input: UpdateSarStructuredContextInput): Promise<Sar | null> =>
    trackSarWrite(queryClient, sar.id, {
      key: sarStructuredContextWriteKey(input.section),
      run: async () => {
        const current = queryClient.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sar;
        const raw = await updateStructuredContext({
          data: {
            sarId: sar.id,
            version: current.version,
            section: input.section,
            ...(input.text !== undefined ? { text: input.text } : {}),
            ...(input.accept !== undefined ? { accept: input.accept } : {}),
          },
        });
        if (!raw) return null;
        return settle(raw);
      },
      isSuccess: (updated) => updated !== null,
      retry: async () => (await runInSarDraftScope(queryClient, sar.id, () => runUpdate(input))) !== null,
    });

  return useMutation({
    mutationKey: ['sar', 'structured-context', sar.id],
    scope: { id: sarDraftWriteScopeId(sar.id) },
    mutationFn: runUpdate,
  });
}

export function useRewriteSarStructuredContextMutation(sar: Sar) {
  const { t } = useTranslation(['sar']);
  const rewriteSection = useServerFn(rewriteSarStructuredContextSectionFn);
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ['sar', 'structured-context-rewrite', sar.id],
    mutationFn: async ({
      section,
      instructions,
    }: {
      section: SarStructuredContextSectionKey;
      instructions?: string;
    }): Promise<SarStructuredContextProposal | null> => {
      const current = queryClient.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sar;
      const result = await rewriteSection({
        data: {
          sarId: sar.id,
          version: current.version,
          section,
          ...(instructions?.trim() ? { instructions: instructions.trim() } : {}),
        },
      });
      if (!result) return null;
      if (isSarRefusal(result)) {
        const details = result.message ? [result.message] : [];
        toast.error([t(sarRefusalMessageKey[result.error]), ...details].join('\n'));
        await queryClient.invalidateQueries({ queryKey: sarQueryKey(sar.id) });
        return null;
      }
      return result.proposal;
    },
  });
}
