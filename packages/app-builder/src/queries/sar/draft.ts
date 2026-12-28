import { type Sar, type SarRefusal } from '@app-builder/models/sar';
import { type SarFieldWrite } from '@app-builder/server/sar';
import {
  addSarItemFn,
  answerSarQuestionFn,
  chooseSarQuestionOptionFn,
  dismissSarQuestionFn,
  ignoreSarIssuesFn,
  listSarQuestionsFn,
  markSarReviewedFn,
  removeSarItemFn,
  undoSarQuestionFn,
  updateSarFieldsFn,
} from '@app-builder/server-fns/sar';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { sarQueryKey } from './sar';
import { isSarRefusal, useSettleSarWrite } from './sar-write';
import {
  runInSarDraftScope,
  sarDraftWriteScopeId,
  sarFieldsWriteKey,
  sarIgnoreIssuesWriteKey,
  trackSarWrite,
} from './save-state';

/**
 * Draft writes run one after the other, each with the version the previous one left in the
 * cache, so quick successive edits do not refuse each other.
 */
export function useSarDraftWrite(sar: Sar) {
  const queryClient = useQueryClient();
  const settle = useSettleSarWrite(sar);
  const currentSar = () => queryClient.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sar;
  const scope = { id: sarDraftWriteScopeId(sar.id) };

  const runWrite = (
    key: string,
    execute: (version: number, current: Sar) => Promise<{ sar: Sar } | SarRefusal | undefined>,
    onSettled?: (updated: Sar | null) => void,
    fields?: SarFieldWrite[],
  ): Promise<Sar | null> => {
    const attempt = (): Promise<Sar | null> =>
      trackSarWrite(queryClient, sar.id, {
        key,
        run: async () => {
          const current = currentSar();
          const raw = await execute(current.version, current);
          if (!raw) return null;
          const updated = await settle(raw);
          onSettled?.(updated);
          return updated;
        },
        isSuccess: (updated) => updated !== null,
        retry: async () => (await runInSarDraftScope(queryClient, sar.id, attempt, fields)) !== null,
      });
    return attempt();
  };

  return { queryClient, scope, runWrite };
}

type UpdateSarFieldsOptions = {
  onSaved?: (fields: SarFieldWrite[], before: Sar) => void;
};

export function useUpdateSarFieldsMutation(sar: Sar, { onSaved }: UpdateSarFieldsOptions = {}) {
  const updateSarFields = useServerFn(updateSarFieldsFn);
  const { scope, runWrite } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'update-fields', sar.id],
    scope,
    mutationFn: async (fields: SarFieldWrite[]) => {
      let before = sar;
      return runWrite(
        sarFieldsWriteKey(fields),
        (version, current) => {
          before = current;
          return updateSarFields({ data: { sarId: sar.id, version, fields } });
        },
        (updated) => {
          if (updated) onSaved?.(fields, before);
        },
        fields,
      );
    },
  });
}

export function useMarkSarReviewedMutation(sar: Sar) {
  const markSarReviewed = useServerFn(markSarReviewedFn);
  const { scope, runWrite } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'mark-reviewed', sar.id],
    scope,
    mutationFn: async (paths: string[]) => {
      // Keep every batch in one mutation scope. The next batch sees the version
      // confirmed by the previous one, and neither review surface can interleave.
      let updated: Sar | null = sar;
      for (let start = 0; start < paths.length; start += 500) {
        const batch = paths.slice(start, start + 500);
        const key = `reviewed:${[...batch].sort().join(',')}`;
        updated = await runWrite(key, (version) => markSarReviewed({ data: { sarId: sar.id, version, paths: batch } }));
        if (!updated) break;
      }
      return updated;
    },
  });
}

export function useAddSarItemMutation(sar: Sar) {
  const addSarItem = useServerFn(addSarItemFn);
  const { scope, runWrite } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'add-item', sar.id],
    scope,
    mutationFn: async (container: string) =>
      runWrite(`add-item:${container}`, (version) => addSarItem({ data: { sarId: sar.id, version, container } })),
  });
}

export function useRemoveSarItemMutation(sar: Sar) {
  const removeSarItem = useServerFn(removeSarItemFn);
  const { scope, runWrite } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'remove-item', sar.id],
    scope,
    mutationFn: async (item: string) =>
      runWrite(`remove-item:${item}`, (version) => removeSarItem({ data: { sarId: sar.id, version, item } })),
  });
}

export const sarQuestionsQueryKey = (sarId: string, version?: number) =>
  version === undefined ? (['sar', 'questions', sarId] as const) : (['sar', 'questions', sarId, version] as const);

/** `onSend` gets the SAR as sent, after earlier queued edits landed: Undo must restore from it. */
type SarQuestionWriteOptions = { onSend?: (before: Sar) => void };

/** The Questions of the SAR, fetched again whenever the SAR changes, as answering one may raise another. */
export function useSarQuestionsQuery(sar: Sar) {
  const listSarQuestions = useServerFn(listSarQuestionsFn);
  const { prefill } = useSarCapabilities();
  return useQuery({
    queryKey: sarQuestionsQueryKey(sar.id, sar.version),
    queryFn: () => listSarQuestions({ data: { sarId: sar.id } }),
    enabled: sar.generation !== null || (prefill && sar.prefill !== null),
    placeholderData: (previous) => previous,
  });
}

export function useChooseSarQuestionOptionMutation(sar: Sar) {
  const chooseSarQuestionOption = useServerFn(chooseSarQuestionOptionFn);
  const { queryClient, scope, runWrite } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'choose-question-option', sar.id],
    scope,
    mutationFn: async ({
      questionId,
      optionIndex,
      onSend,
    }: { questionId: string; optionIndex: number } & SarQuestionWriteOptions) =>
      runWrite(
        `choose-question:${questionId}`,
        (version, current) => {
          onSend?.(current);
          return chooseSarQuestionOption({ data: { questionId, version, optionIndex } });
        },
        (updated) => {
          if (updated) void queryClient.invalidateQueries({ queryKey: sarQuestionsQueryKey(sar.id) });
        },
      ),
  });
}

export function useAnswerSarQuestionMutation(sar: Sar) {
  const answerSarQuestion = useServerFn(answerSarQuestionFn);
  const { queryClient, scope, runWrite } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'answer-question', sar.id],
    scope,
    mutationFn: async ({
      questionId,
      value,
      path,
      onSend,
    }: { questionId: string; value: string; path?: string } & SarQuestionWriteOptions) =>
      runWrite(
        `answer-question:${questionId}`,
        (version, current) => {
          onSend?.(current);
          return answerSarQuestion({ data: { questionId, version, value, path } });
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: sarQuestionsQueryKey(sar.id) });
        },
      ),
  });
}

type DismissSarQuestionResult = { ok: true; refusal: null } | { ok: false; refusal: SarRefusal | null };

export function useDismissSarQuestionMutation(sar: Sar) {
  const dismissSarQuestion = useServerFn(dismissSarQuestionFn);
  const { queryClient, scope } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'dismiss-question', sar.id],
    scope,
    mutationFn: async (input: string | { questionId: string; reason?: string }): Promise<DismissSarQuestionResult> => {
      const { questionId, reason } = typeof input === 'string' ? { questionId: input, reason: undefined } : input;
      const attempt = (): Promise<DismissSarQuestionResult> =>
        trackSarWrite(queryClient, sar.id, {
          key: `dismiss-question:${questionId}`,
          run: async () => {
            const result = await dismissSarQuestion({ data: { questionId, ...(reason ? { reason } : {}) } });
            if (!result) return { ok: false, refusal: null };
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: sarQueryKey(sar.id) }),
              queryClient.invalidateQueries({ queryKey: sarQuestionsQueryKey(sar.id) }),
            ]);
            if (isSarRefusal(result)) return { ok: false, refusal: result };
            return { ok: true, refusal: null };
          },
          isSuccess: (result) => result.ok,
          retry: async () => (await runInSarDraftScope(queryClient, sar.id, attempt)).ok,
        });
      return attempt();
    },
  });
}

/** Ignoring is a versioned write on the SAR: Warnings come back with `ignored`, Blocking issues are refused. */
export function useIgnoreSarIssuesMutation(sar: Sar) {
  const ignoreSarIssues = useServerFn(ignoreSarIssuesFn);
  const { scope, runWrite } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'ignore-issues', sar.id],
    scope,
    mutationFn: async ({ issues, ignored }: { issues: { path: string; code: string }[]; ignored: boolean }) =>
      runWrite(sarIgnoreIssuesWriteKey(issues), (version) =>
        ignoreSarIssues({ data: { sarId: sar.id, version, issues, ignored } }),
      ),
  });
}

/** Restores what the answer wrote and reopens the Question in one write; a stale version is refused. */
export function useUndoSarQuestionMutation(sar: Sar) {
  const undoSarQuestion = useServerFn(undoSarQuestionFn);
  const { queryClient, scope, runWrite } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'undo-question', sar.id],
    scope,
    mutationFn: async ({ questionId, version }: { questionId: string; version: number }) =>
      runWrite(
        `undo-question:${questionId}`,
        () => undoSarQuestion({ data: { questionId, version } }),
        () => {
          void queryClient.invalidateQueries({ queryKey: sarQuestionsQueryKey(sar.id) });
        },
      ),
  });
}
