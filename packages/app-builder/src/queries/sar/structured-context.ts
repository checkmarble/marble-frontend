import {
  type Sar,
  type SarStructuredContextProposal,
  type SarStructuredContextSectionKey,
} from '@app-builder/models/sar';
import { rewriteSarStructuredContextSectionFn, updateSarStructuredContextFn } from '@app-builder/server-fns/sar';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useTranslation } from 'react-i18next';
import { useSarDraftWrite } from './draft';
import { sarQueryKey } from './sar';
import { isSarRefusal, toastSarRefusal } from './sar-write';
import { settleSarWrites } from './save-state';

export function sarStructuredContextWriteKey(section: SarStructuredContextSectionKey): string {
  return `structured-context:${section}`;
}

type UpdateSarStructuredContextInput = {
  section: SarStructuredContextSectionKey;
  text?: string;
  accept?: boolean;
  isObsolete?: (savedText: string) => boolean;
};

export function useUpdateSarStructuredContextMutation(sar: Sar) {
  const updateStructuredContext = useServerFn(updateSarStructuredContextFn);
  const { queryClient, scope, runWrite } = useSarDraftWrite(sar);

  return useMutation({
    mutationKey: ['sar', 'structured-context', sar.id],
    scope,
    mutationFn: (input: UpdateSarStructuredContextInput) =>
      runWrite(sarStructuredContextWriteKey(input.section), async (_version, current) => {
        const isObsolete = (latest: Sar) => input.isObsolete?.(latest.structuredContext[input.section]?.text ?? '');
        let latest = current;
        if (isObsolete(current)) {
          // A save that threw may still have landed: only a fresh read tells.
          await queryClient.refetchQueries({ queryKey: sarQueryKey(sar.id) }, { throwOnError: true });
          latest = queryClient.getQueryData<Sar>(sarQueryKey(sar.id)) ?? current;
          if (isObsolete(latest)) return { sar: latest };
        }
        return updateStructuredContext({
          data: {
            sarId: sar.id,
            version: latest.version,
            section: input.section,
            ...(input.text !== undefined ? { text: input.text } : {}),
            ...(input.accept !== undefined ? { accept: input.accept } : {}),
          },
        });
      }),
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
      await settleSarWrites(queryClient, sar.id);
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
        toastSarRefusal(t, result);
        await queryClient.invalidateQueries({ queryKey: sarQueryKey(sar.id) });
        return null;
      }
      return result.proposal;
    },
  });
}
