import {
  isSarActionAllowed,
  type Sar,
  type SarAcknowledgment,
  type SarExport,
  type SarExportSnapshot,
  sarFilingBlockers,
} from '@app-builder/models/sar';
import { type SarDocumentsState } from '@app-builder/models/sar-documents';
import {
  actingConfidenceRatingRole,
  sarConfidenceRatingsProgress,
  sarRatableSections,
} from '@app-builder/models/sar-ratings';
import { type SarSchema } from '@app-builder/models/sar-schema';
import { type SarTransitionRequest } from '@app-builder/server/sar';
import {
  getSarExportSnapshotFn,
  listSarTransitionsFn,
  transitionSarFn,
  uploadSarAcknowledgmentFn,
} from '@app-builder/server-fns/sar';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { sarQueryKey, useApplySar } from './sar';
import {
  isSarRefusal,
  sarDocumentsQueryKey,
  sarExportsQueryKey,
  sarRefusalMessageKey,
  sarTransitionsQueryKey,
  useRefreshSarCase,
  useSettleSarWrite,
} from './sar-write';
import { flushPendingSarWrites, settleSarWrites } from './save-state';
import { sarSchemaQueryKey } from './schema';

export function useSarTransitionsQuery(sarId: string, { enabled }: { enabled: boolean }) {
  const listSarTransitions = useServerFn(listSarTransitionsFn);
  return useQuery({
    queryKey: sarTransitionsQueryKey(sarId),
    queryFn: () => listSarTransitions({ data: { sarId } }),
    enabled,
  });
}

export function useSarExportSnapshotQuery(sarId: string, exportId: string | null, { enabled }: { enabled: boolean }) {
  const getSarExportSnapshot = useServerFn(getSarExportSnapshotFn);
  return useQuery<SarExportSnapshot>({
    queryKey: ['sar', 'export-snapshot', sarId, exportId],
    queryFn: () => {
      if (!exportId) throw new Error('exportId is required');
      return getSarExportSnapshot({ data: { sarId, exportId } });
    },
    enabled: enabled && exportId !== null,
    // An export's saved document never changes.
    staleTime: Infinity,
  });
}

export type SarTransitionInput = SarTransitionRequest extends infer R
  ? R extends SarTransitionRequest
    ? Omit<R, 'sarId' | 'version'>
    : never
  : never;

/** Save local edits before locking the declaration. */
const SAVES_FIRST: ReadonlySet<SarTransitionInput['action']> = new Set(['send_for_review', 'file', 'cancel']);

/** A refusal (another user acted, the version moved) refreshes the SAR, the case's SARs and the case. */
export function useTransitionSarMutation(sar: Sar) {
  const { t } = useTranslation(['sar']);
  const capabilities = useSarCapabilities();
  const transitionSar = useServerFn(transitionSarFn);
  const queryClient = useQueryClient();
  const applySar = useApplySar();

  const refresh = useRefreshSarCase(sar);

  return useMutation({
    mutationKey: ['sar', 'transition', sar.id],
    mutationFn: async (input: SarTransitionInput): Promise<Sar | null> => {
      if (SAVES_FIRST.has(input.action)) {
        const flushed = await flushPendingSarWrites(queryClient, sar.id);
        if (!flushed.ok) {
          toast.error(
            t(flushed.reason === 'save_failed' ? 'sar:save.blocked_by_error' : 'sar:save.blocked_by_unsaved'),
            {
              id: `sar-save-blocked-${sar.id}`,
            },
          );
          return null;
        }
      } else {
        await settleSarWrites(queryClient, sar.id);
      }
      const current = queryClient.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sar;
      if (!isSarActionAllowed(current, input.action)) {
        toast.error(t('sar:refusal.sar_transition_not_allowed'));
        await refresh();
        return null;
      }
      if (capabilities.confidenceRatings && (input.action === 'send_for_review' || input.action === 'file')) {
        const role = actingConfidenceRatingRole(current, capabilities);
        const schema = queryClient.getQueryData<SarSchema>(
          sarSchemaQueryKey(current.formatKey, capabilities.factSchema),
        );
        const sections = sarRatableSections(current, schema);
        if (
          role &&
          sections.length > 0 &&
          !sarConfidenceRatingsProgress({ sections, ratings: current.confidenceRatings, role }).complete
        ) {
          toast.error(t('sar:refusal.sar_ratings_incomplete'));
          return null;
        }
      }
      if (input.action === 'file') {
        const exports = queryClient.getQueryData<SarExport[]>(sarExportsQueryKey(sar.id)) ?? [];
        const selected = exports.find((item) => item.id === input.exportId) ?? null;
        const documents = queryClient.getQueryData<SarDocumentsState>(sarDocumentsQueryKey(sar.id));
        const blockers = sarFilingBlockers({
          sar: current,
          selected,
          latest: exports[0] ?? null,
          documentsInvalidated: documents?.exportInvalidated ?? false,
        });
        if (blockers.length > 0) {
          toast.error(
            t(blockers.includes('xsd_failed') ? 'sar:refusal.sar_export_invalid' : 'sar:refusal.sar_export_outdated'),
          );
          await refresh();
          return null;
        }
      }
      const version = current.version;
      const result = await transitionSar({ data: { ...input, sarId: sar.id, version } });
      if (!result) return null;
      if (isSarRefusal(result)) {
        const details = result.message ? [result.message] : [];
        toast.error([t(sarRefusalMessageKey[result.error]), ...details].join('\n'));
        await refresh();
        return null;
      }
      applySar(result.sar);
      await refresh(result.sar);
      return result.sar;
    },
    onError: () => refresh(),
  });
}

export function useUploadSarAcknowledgmentMutation(sar: Sar) {
  const sarId = sar.id;
  const settle = useSettleSarWrite(sar);
  const uploadSarAcknowledgment = useServerFn(uploadSarAcknowledgmentFn);
  return useMutation({
    mutationKey: ['sar', 'acknowledgment', sarId],
    mutationFn: async (file: File): Promise<SarAcknowledgment> => {
      const formData = new FormData();
      formData.append('sarId', sarId);
      formData.append('file', file);
      const result = await uploadSarAcknowledgment({ data: formData });
      if (!result) throw new Error('Upload failed');
      if (isSarRefusal(result)) {
        await settle(result);
        throw new Error(result.message ?? result.error);
      }
      return result.acknowledgment;
    },
  });
}
