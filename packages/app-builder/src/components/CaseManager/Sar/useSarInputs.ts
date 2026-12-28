import {
  generateDraftBlockers,
  isSarJobRunning,
  isSarSelectionFrozen,
  SAR_SELECTION_CHANGE_MAX,
  type Sar,
  type SarObjectData,
  type SarObjectRef,
  type SarReachedFrom,
  type SarSelectedObject,
  type SarSelectionChange,
  sarAnalysisText,
  sarFormatFamily,
  sarObjectKey,
} from '@app-builder/models/sar';
import { useSarQuestionsQuery } from '@app-builder/queries/sar/draft';
import { useSarFormatParametersQuery } from '@app-builder/queries/sar/format-parameters';
import { useGenerateSarMutation } from '@app-builder/queries/sar/generate';
import { sarQueryKey } from '@app-builder/queries/sar/sar';
import { useSarSelectionQuery } from '@app-builder/queries/sar/selection';
import {
  sarUpdateSelectionMutationKey,
  useUpdateSarSelectionMutation,
} from '@app-builder/queries/sar/update-selection';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useIsMutating, useQueryClient } from '@tanstack/react-query';
import { isRedirect } from '@tanstack/react-router';
import { createContext, useContext, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

/** Unselects an object already in the selection, unless `promote` declares one that is context only. */
export type SarSelectionToggle = {
  object: SarObjectRef;
  reachedFrom?: SarReachedFrom;
  promote?: boolean;
  snapshot?: SarObjectData;
};

type Edit = { ref: SarObjectRef; selected: SarSelectedObject | null; reachedFrom?: SarReachedFrom };

export const SarInputsContext = createContext<ReturnType<typeof useSarInputsController> | null>(null);

export function useSarInputs() {
  const inputs = useContext(SarInputsContext);
  if (!inputs) throw new Error('Missing SAR inputs context');
  return inputs;
}

// One controller per workspace. The stepper, table and Case Agent all see the same
// optimistic choices. The query cache holds only confirmed data.
export function useSarInputsController(
  sar: Sar,
  { aiAvailable, onGenerated }: { aiAvailable: boolean; onGenerated: () => void },
) {
  const { t } = useTranslation(['sar', 'common']);
  const client = useQueryClient();
  const selectionQuery = useSarSelectionQuery(sar.id);
  const questionsQuery = useSarQuestionsQuery(sar);
  const { prefill } = useSarCapabilities();
  const questionsRequired = prefill && sar.generation === null && sar.prefill !== null;
  const frozen = isSarSelectionFrozen(sar);
  const temporary =
    !sar.selectionFrozen &&
    (sar.activeJobId !== null ||
      (sar.generation && isSarJobRunning(sar.generation.status)) ||
      (sar.prefill && isSarJobRunning(sar.prefill.status)));
  const settings = useSarFormatParametersQuery(sarFormatFamily(sar.formatKey), !frozen);
  const update = useUpdateSarSelectionMutation(sar);
  const generate = useGenerateSarMutation(sar);
  const generationKey = ['sar', 'generate', sar.id];
  const selectionKey = sarUpdateSelectionMutationKey(sar.id);
  const generating = useIsMutating({ mutationKey: generationKey }) > 0;
  const [optimistic, setOptimistic] = useState(new Map<string, Edit>());
  // The backend reports truncation only on the selection update response, so keep it
  // here instead of reading it from a SAR that a later GET replaces.
  const [contextTruncated, setContextTruncated] = useState(sar.contextTruncated === true);
  const queued = useRef(new Map<string, Edit>());
  const saving = useRef(false);
  const selectionPending = useIsMutating({ mutationKey: selectionKey }) > 0 || optimistic.size > 0;
  const rows = new Map((selectionQuery.data ?? []).map((item) => [sarObjectKey(item), item]));
  for (const [key, edit] of optimistic) {
    if (edit.selected) rows.set(key, edit.selected);
    else rows.delete(key);
  }
  const selection = [...rows.values()];
  const declaredCount = selection.filter((item) => !item.autoAdded).length;
  const blockingQuestions =
    sar.generation === null
      ? (questionsQuery.data ?? []).filter((question) => question.status === 'open' && question.blocking).length
      : 0;
  const blockers = generateDraftBlockers({
    selectionCount: declaredCount,
    formatParameters: settings.data ?? null,
    blockingQuestions,
    analysisEmpty: !sarAnalysisText(sar).trim(),
    aiAvailable,
  });
  const canGenerate =
    !frozen &&
    !generating &&
    !selectionPending &&
    selectionQuery.isSuccess &&
    !settings.isPending &&
    (!questionsRequired || (questionsQuery.isSuccess && !questionsQuery.isPlaceholderData)) &&
    blockers.length === 0;
  const generationLocked = () =>
    isSarSelectionFrozen(client.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sar) ||
    client.isMutating({ mutationKey: generationKey }) > 0;

  async function startGeneration() {
    if (!canGenerate || generationLocked() || saving.current || client.isMutating({ mutationKey: selectionKey }))
      return;
    try {
      if (await generate.mutateAsync()) onGenerated();
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  }

  // Coalesce all edits made during a request into the next versioned write.
  // Stop on refusal so later operations cannot be applied to an unexpected state.
  async function flush() {
    saving.current = true;
    try {
      while (queued.current.size && !generationLocked()) {
        const edits = [...queued.current];
        const batch = new Map(edits.slice(0, SAR_SELECTION_CHANGE_MAX));
        queued.current = new Map(edits.slice(SAR_SELECTION_CHANGE_MAX));
        const change: SarSelectionChange = { add: [], remove: [] };
        for (const { ref, selected, reachedFrom } of batch.values()) {
          if (selected) change.add.push({ ...ref, reachedFrom });
          else change.remove.push(ref);
        }
        const updated = await update.mutateAsync(change);
        if (!updated) break;
        setContextTruncated(updated.contextTruncated === true);
        setOptimistic(new Map(queued.current));
      }
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    } finally {
      queued.current.clear();
      saving.current = false;
      setOptimistic(new Map());
    }
  }

  function toggleSelected(toggles: SarSelectionToggle[]) {
    if (toggles.length === 0 || generationLocked()) return;
    const edits = toggles.map(({ object, reachedFrom, promote = false, snapshot }): [string, Edit] => {
      const ref = { table: object.table, objectId: object.objectId };
      const key = sarObjectKey(ref);
      const current = rows.get(key);
      return [
        key,
        {
          ref,
          reachedFrom,
          selected:
            current && !promote
              ? null
              : {
                  ...ref,
                  autoAdded: false,
                  origin: current?.origin ?? 'ingested',
                  snapshot: snapshot ?? current?.snapshot ?? {},
                  reachedFrom: reachedFrom ?? current?.reachedFrom ?? null,
                },
        },
      ];
    });
    for (const [key, edit] of edits) queued.current.set(key, edit);
    setOptimistic((previous) => new Map([...previous, ...edits]));
    if (!saving.current) void flush();
  }

  return {
    aiAvailable,
    canGenerate,
    startGeneration,
    blockers,
    selection,
    generating,
    frozen,
    lockState: frozen ? (temporary ? 'temporary' : 'permanent') : 'none',
    selectionPending,
    selectionLoading: selectionQuery.isPending,
    selectionError: selectionQuery.isError,
    contextTruncated,
    declaredCount,
    autoAddedCount: selection.length - declaredCount,
    tableCount: new Set(selection.map((item) => item.table)).size,
    toggleSelected,
  };
}
