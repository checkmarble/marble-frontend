import { type Sar } from '@app-builder/models/sar';
import { type SarFieldWrite } from '@app-builder/server/sar';
import {
  addSarItemFn,
  chooseSarQuestionOptionFn,
  listSarQuestionsFn,
  markSarReviewedFn,
  removeSarItemFn,
  updateSarFieldsFn,
} from '@app-builder/server-fns/sar';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { sarQueryKey } from './sar';
import { useSettleSarWrite } from './sar-write';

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

/** The Questions of the SAR, fetched again whenever the SAR changes, as answering one may raise another. */
export function useSarQuestionsQuery(sar: Sar) {
  const listSarQuestions = useServerFn(listSarQuestionsFn);
  return useQuery({
    queryKey: ['sar', 'questions', sar.id, sar.version],
    queryFn: () => listSarQuestions({ data: { sarId: sar.id } }),
    enabled: sar.todos.some((todo) => todo.questionId !== null),
    placeholderData: (previous) => previous,
  });
}

export function useChooseSarQuestionOptionMutation(sar: Sar) {
  const chooseSarQuestionOption = useServerFn(chooseSarQuestionOptionFn);
  const { settle, currentVersion, scope } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'choose-question-option', sar.id],
    scope,
    mutationFn: async ({ questionId, optionIndex }: { questionId: string; optionIndex: number }) =>
      settle(await chooseSarQuestionOption({ data: { questionId, version: currentVersion(), optionIndex } })),
  });
}
