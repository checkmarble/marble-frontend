import { type Sar } from '@app-builder/models/sar';
import { type SarMessage } from '@app-builder/models/sar-agent';
import { type SarSuggestionUpdate } from '@app-builder/server/sar';
import {
  decideSarMessageActionFn,
  listSarAuditTrailFn,
  listSarMessagesFn,
  postSarMessageFn,
  updateSarSuggestionsFn,
} from '@app-builder/server-fns/sar';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { sarQuestionsQueryKey, useSarDraftWrite } from './draft';
import { sarQueryKey } from './sar';
import { isSarRefusal, sarRefusalMessageKey } from './sar-write';
import { sarInputsQueryKey } from './selection';

const sarMessagesQueryKey = (sarId: string) => ['sar', 'messages', sarId] as const;
const sarAuditTrailQueryKey = (sarId: string, version?: number) =>
  version === undefined ? (['sar', 'audit-trail', sarId] as const) : (['sar', 'audit-trail', sarId, version] as const);

export function useSarMessagesQuery(sarId: string, { enabled }: { enabled: boolean }) {
  const listSarMessages = useServerFn(listSarMessagesFn);
  return useQuery({
    queryKey: sarMessagesQueryKey(sarId),
    queryFn: () => listSarMessages({ data: { sarId } }),
    enabled,
  });
}

/** Every write lands in the Audit trail: it is fetched again for each SAR version. */
export function useSarAuditTrailQuery(sar: Pick<Sar, 'id' | 'version'>, { enabled }: { enabled: boolean }) {
  const listSarAuditTrail = useServerFn(listSarAuditTrailFn);
  return useQuery({
    queryKey: sarAuditTrailQueryKey(sar.id, sar.version),
    queryFn: () => listSarAuditTrail({ data: { sarId: sar.id } }),
    enabled,
    placeholderData: (previous) => previous,
  });
}

function upsertMessages(cached: SarMessage[] | undefined, incoming: SarMessage[]): SarMessage[] {
  const byId = new Map((cached ?? []).map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()];
}

/** Asks the Case Agent; scoped to one Fact when `path` is set. The reply never writes to the SAR by itself. */
export function usePostSarMessageMutation(sar: Sar) {
  const { t } = useTranslation(['sar']);
  const postSarMessage = useServerFn(postSarMessageFn);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['sar', 'post-message', sar.id],
    mutationFn: async ({ text, path }: { text: string; path?: string }): Promise<SarMessage[] | null> => {
      const current = queryClient.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sar;
      const result = await postSarMessage({
        data: { sarId: sar.id, version: current.version, text, ...(path ? { path } : {}) },
      });
      if (!result) return null;
      if (isSarRefusal(result)) {
        toast.error([t(sarRefusalMessageKey[result.error]), ...(result.message ? [result.message] : [])].join('\n'));
        await queryClient.invalidateQueries({ queryKey: sarQueryKey(sar.id) });
        return null;
      }
      queryClient.setQueryData<SarMessage[]>(sarMessagesQueryKey(sar.id), (cached) =>
        upsertMessages(cached, result.messages),
      );
      void queryClient.invalidateQueries({ queryKey: sarAuditTrailQueryKey(sar.id) });
      return result.messages;
    },
  });
}

type SarActionDecision = { messageId: string; actionId: string; decision: 'accept' | 'refuse' };

/**
 * Accepts or refuses a proposed change in the draft write scope, so the save status and navigation guard count it. An
 * accepted change refreshes what it may affect: its Questions and Inputs. A stale version is refused and refetched.
 */
export function useDecideSarMessageActionMutation(sar: Sar) {
  const decideSarMessageAction = useServerFn(decideSarMessageActionFn);
  const { queryClient, scope, runWrite } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'decide-message-action', sar.id],
    scope,
    mutationFn: async (input: SarActionDecision): Promise<SarMessage | null> => {
      const outcome: { decided: { message: SarMessage; changed: boolean } | null } = { decided: null };
      await runWrite(
        `message-action:${input.messageId}/${input.actionId}`,
        async (version, current) => {
          const result = await decideSarMessageAction({ data: { sarId: sar.id, version, ...input } });
          if (!result || isSarRefusal(result)) return result;
          outcome.decided = { message: result.message, changed: result.sar !== null };
          return { sar: result.sar ?? current };
        },
        (updated) => {
          if (!updated || !outcome.decided) {
            void queryClient.invalidateQueries({ queryKey: sarMessagesQueryKey(sar.id) });
            return;
          }
          const { message, changed } = outcome.decided;
          queryClient.setQueryData<SarMessage[]>(sarMessagesQueryKey(sar.id), (cached) =>
            upsertMessages(cached, [message]),
          );
          if (changed) {
            void queryClient.invalidateQueries({ queryKey: sarQuestionsQueryKey(sar.id) });
            void queryClient.invalidateQueries({ queryKey: sarInputsQueryKey(sar.id) });
          }
          void queryClient.invalidateQueries({ queryKey: sarAuditTrailQueryKey(sar.id) });
        },
      );
      return outcome.decided?.message ?? null;
    },
  });
}

/** Excludes a suggested Input, or restores it as a suggestion. Including one goes through the selection. */
export function useUpdateSarSuggestionsMutation(sar: Sar) {
  const updateSarSuggestions = useServerFn(updateSarSuggestionsFn);
  const { queryClient, scope, runWrite } = useSarDraftWrite(sar);
  return useMutation({
    mutationKey: ['sar', 'update-suggestions', sar.id],
    scope,
    mutationFn: async (updates: SarSuggestionUpdate[]): Promise<Sar | null> =>
      runWrite(
        `suggestions:${updates.map((update) => `${update.table}/${update.objectId}`).join(',')}`,
        (version) => updateSarSuggestions({ data: { sarId: sar.id, version, updates } }),
        () => void queryClient.invalidateQueries({ queryKey: sarInputsQueryKey(sar.id) }),
      ),
  });
}
