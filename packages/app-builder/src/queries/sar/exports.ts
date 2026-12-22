import { type Sar, type SarExport, type SarIssue } from '@app-builder/models/sar';
import { type SarDocumentsState } from '@app-builder/models/sar-documents';
import { createSarExportFn, getSarExportContentFn, listSarExportsFn } from '@app-builder/server-fns/sar';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { sarQuestionsQueryKey } from './draft';
import { sarQueryKey } from './sar';
import { isSarRefusal, sarDocumentsQueryKey, sarExportsQueryKey, useSettleSarWrite } from './sar-write';
import { flushPendingSarWrites } from './save-state';

export function sarExportDownloadUrl(sarId: string, exportId: string): string {
  return `/ressources/sar/export/${encodeURIComponent(sarId)}/${encodeURIComponent(exportId)}`;
}

function sortExportsNewestFirst(exports: SarExport[]): SarExport[] {
  return [...exports].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function useSarExportsQuery(sarId: string) {
  const listSarExports = useServerFn(listSarExportsFn);
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: sarExportsQueryKey(sarId),
    queryFn: async () => {
      const exports = await listSarExports({ data: { sarId } });
      // Typed as always set, but useServerFn resolves with undefined on a redirect.
      if (!exports) return queryClient.getQueryData<SarExport[]>(sarExportsQueryKey(sarId)) ?? [];
      return sortExportsNewestFirst(exports);
    },
  });
}

export function useSarExportContentQuery(sarId: string, exportId: string | null) {
  const getSarExportContent = useServerFn(getSarExportContentFn);
  return useQuery({
    queryKey: ['sar', 'export-content', sarId, exportId],
    queryFn: () => {
      if (!exportId) throw new Error('exportId is required');
      return getSarExportContent({ data: { sarId, exportId } });
    },
    enabled: exportId !== null,
  });
}

type CreateSarExportResult =
  | { kind: 'exported'; export: SarExport }
  | { kind: 'blocked'; version: number; issues: SarIssue[] }
  | null;

export function sarCreateExportMutationKey(sarId: string) {
  return ['sar', 'create-export', sarId] as const;
}

export function useCreateSarExportMutation(sar: Sar) {
  const { t } = useTranslation(['sar']);
  const createSarExport = useServerFn(createSarExportFn);
  const queryClient = useQueryClient();
  const settle = useSettleSarWrite(sar);

  return useMutation({
    mutationKey: sarCreateExportMutationKey(sar.id),
    mutationFn: async (): Promise<CreateSarExportResult> => {
      const flushed = await flushPendingSarWrites(queryClient, sar.id);
      if (!flushed.ok) {
        toast.error(t(flushed.reason === 'save_failed' ? 'sar:save.blocked_by_error' : 'sar:save.blocked_by_unsaved'), {
          id: `sar-save-blocked-${sar.id}`,
        });
        return null;
      }

      const version = queryClient.getQueryData<Sar>(sarQueryKey(sar.id))?.version ?? sar.version;
      const result = await createSarExport({ data: { sarId: sar.id, version } });
      if (!result) return null;
      if (isSarRefusal(result)) {
        if (result.error === 'sar_export_blocked') {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: sarQueryKey(sar.id) }),
            queryClient.invalidateQueries({ queryKey: sarQuestionsQueryKey(sar.id) }),
          ]);
          return { kind: 'blocked', version, issues: result.issues };
        }
        await settle(result);
        return null;
      }
      const created = result.export;
      queryClient.setQueryData<SarExport[]>(sarExportsQueryKey(sar.id), (previous) =>
        sortExportsNewestFirst([created, ...(previous ?? []).filter((item) => item.id !== created.id)]),
      );
      queryClient.setQueryData<Sar>(sarQueryKey(sar.id), (previous) =>
        previous
          ? {
              ...previous,
              exportsCount: Math.max(previous.exportsCount + 1, 1),
              lastExportAt: created.createdAt,
            }
          : previous,
      );
      queryClient.setQueryData<SarDocumentsState>(sarDocumentsQueryKey(sar.id), (previous) =>
        previous ? { ...previous, exportInvalidated: false } : previous,
      );
      void queryClient.invalidateQueries({ queryKey: sarExportsQueryKey(sar.id) });
      void queryClient.invalidateQueries({ queryKey: sarQueryKey(sar.id) });
      void queryClient.invalidateQueries({ queryKey: sarDocumentsQueryKey(sar.id) });
      return { kind: 'exported', export: created };
    },
  });
}
