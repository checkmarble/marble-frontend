import { type Sar, type SarRefusal } from '@app-builder/models/sar';
import { type SarFieldWrite } from '@app-builder/server/sar';
import {
  addSarItemFn,
  answerSarQuestionFn,
  chooseSarQuestionOptionFn,
  dismissSarQuestionFn,
  listSarQuestionsFn,
  markSarReviewedFn,
  removeSarItemFn,
  updateSarFieldsFn,
} from '@app-builder/server-fns/sar';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { sarQueryKey } from './sar';
import { isSarRefusal, useSettleSarWrite } from './sar-write';

/**
 * Draft writes run one after the other, each with the version the previous one left in the
 * cache, so quick successive edits do not refuse each other.
 */
function useSarDraftWrite(sar: Sar) {
  const queryClient = useQueryClient();
  const settle = useSettleSarWrite(sar);
  const currentVersion = () => queryClient.getQueryData<Sar>(sarQueryKey(sar.id))?.version ?? sar.version;
  return { settle, currentVersion, scope: { id: `sar-draft-${sar.id}` } };
}

export function useUpdateSarFieldsMutation(sar: Sar) {
  const updateSarFields = useServerFn(updateSarFieldsFn);
  const { settle, currentVersion, scope } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'update-fields', sar.id],
    scope,
    mutationFn: async (fields: SarFieldWrite[]) =>
      settle(await updateSarFields({ data: { sarId: sar.id, version: currentVersion(), fields } })),
  });
}

export function useMarkSarReviewedMutation(sar: Sar) {
  const markSarReviewed = useServerFn(markSarReviewedFn);
  const { settle, currentVersion, scope } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'mark-reviewed', sar.id],
    scope,
    mutationFn: async (paths: string[]) =>
      settle(await markSarReviewed({ data: { sarId: sar.id, version: currentVersion(), paths } })),
  });
}

export function useAddSarItemMutation(sar: Sar) {
  const addSarItem = useServerFn(addSarItemFn);
  const { settle, currentVersion, scope } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'add-item', sar.id],
    scope,
    mutationFn: async (container: string) =>
      settle(await addSarItem({ data: { sarId: sar.id, version: currentVersion(), container } })),
  });
}

export function useRemoveSarItemMutation(sar: Sar) {
  const removeSarItem = useServerFn(removeSarItemFn);
  const { settle, currentVersion, scope } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'remove-item', sar.id],
    scope,
    mutationFn: async (item: string) =>
      settle(await removeSarItem({ data: { sarId: sar.id, version: currentVersion(), item } })),
  });
}

export const sarQuestionsQueryKey = (sarId: string, version?: number) =>
  version === undefined ? (['sar', 'questions', sarId] as const) : (['sar', 'questions', sarId, version] as const);

/** The Questions of the SAR, fetched again whenever the SAR changes, as answering one may raise another. */
export function useSarQuestionsQuery(sar: Sar) {
  const listSarQuestions = useServerFn(listSarQuestionsFn);
  return useQuery({
    queryKey: sarQuestionsQueryKey(sar.id, sar.version),
    queryFn: () => listSarQuestions({ data: { sarId: sar.id } }),
    enabled: sar.generation !== null,
    placeholderData: (previous) => previous,
  });
}

export function useChooseSarQuestionOptionMutation(sar: Sar) {
  const chooseSarQuestionOption = useServerFn(chooseSarQuestionOptionFn);
  const queryClient = useQueryClient();
  const { settle, currentVersion, scope } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'choose-question-option', sar.id],
    scope,
    mutationFn: async ({ questionId, optionIndex }: { questionId: string; optionIndex: number }) => {
      const updated = await settle(
        await chooseSarQuestionOption({ data: { questionId, version: currentVersion(), optionIndex } }),
      );
      if (updated) void queryClient.invalidateQueries({ queryKey: sarQuestionsQueryKey(sar.id) });
      return updated;
    },
  });
}

export function useAnswerSarQuestionMutation(sar: Sar) {
  const answerSarQuestion = useServerFn(answerSarQuestionFn);
  const queryClient = useQueryClient();
  const { settle, currentVersion, scope } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'answer-question', sar.id],
    scope,
    mutationFn: async ({ questionId, value, path }: { questionId: string; value: string; path?: string }) => {
      const updated = await settle(
        await answerSarQuestion({ data: { questionId, version: currentVersion(), value, path } }),
      );
      void queryClient.invalidateQueries({ queryKey: sarQuestionsQueryKey(sar.id) });
      return updated;
    },
  });
}

type DismissSarQuestionResult = { ok: true; refusal: null } | { ok: false; refusal: SarRefusal | null };

export function useDismissSarQuestionMutation(sar: Sar) {
  const dismissSarQuestion = useServerFn(dismissSarQuestionFn);
  const queryClient = useQueryClient();
  const { scope } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'dismiss-question', sar.id],
    scope,
    mutationFn: async (questionId: string): Promise<DismissSarQuestionResult> => {
      const result = await dismissSarQuestion({ data: { questionId } });
      if (!result) return { ok: false, refusal: null };
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: sarQueryKey(sar.id) }),
        queryClient.invalidateQueries({ queryKey: sarQuestionsQueryKey(sar.id) }),
      ]);
      if (isSarRefusal(result)) return { ok: false, refusal: result };
      return { ok: true, refusal: null };
    },
  });
}
