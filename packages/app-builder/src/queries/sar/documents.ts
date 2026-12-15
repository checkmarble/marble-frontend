import { type Sar } from '@app-builder/models/sar';
import { type SarDocumentsState, type SarDocumentUpdate } from '@app-builder/models/sar-documents';
import { type UploadedSarCaseDocument } from '@app-builder/server/sar';
import { listSarDocumentsFn, updateSarDocumentsFn, uploadSarCaseDocumentFn } from '@app-builder/server-fns/sar';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { sarQueryKey, useApplySar } from './sar';
import { isSarRefusal, sarDocumentsQueryKey, sarExportsQueryKey, useSettleSarWrite } from './sar-write';
import { sarDraftWriteScopeId } from './save-state';

export function useSarDocumentsQuery(sarId: string, { enabled }: { enabled: boolean }) {
  const listSarDocuments = useServerFn(listSarDocumentsFn);
  return useQuery<SarDocumentsState>({
    queryKey: sarDocumentsQueryKey(sarId),
    queryFn: () => listSarDocuments({ data: { sarId } }),
    enabled,
  });
}

export function useUpdateSarDocumentsMutation(sar: Sar) {
  const updateSarDocuments = useServerFn(updateSarDocumentsFn);
  const queryClient = useQueryClient();
  const applySar = useApplySar();
  const settle = useSettleSarWrite(sar);

  return useMutation({
    mutationKey: ['sar', 'documents', sar.id],
    scope: { id: sarDraftWriteScopeId(sar.id) },
    mutationFn: async (updates: SarDocumentUpdate[]): Promise<{ sar: Sar; documents: SarDocumentsState } | null> => {
      const current = queryClient.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sar;
      const result = await updateSarDocuments({ data: { sarId: sar.id, version: current.version, updates } });
      if (!result) return null;
      if (isSarRefusal(result)) {
        await settle(result);
        await queryClient.invalidateQueries({ queryKey: sarDocumentsQueryKey(sar.id) });
        return null;
      }
      applySar(result.sar);
      queryClient.setQueryData(sarDocumentsQueryKey(sar.id), result.documents);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: sarExportsQueryKey(sar.id) }),
        queryClient.invalidateQueries({ queryKey: sarDocumentsQueryKey(sar.id) }),
      ]);
      return result;
    },
  });
}

export function useUploadSarCaseDocumentMutation(sar: Pick<Sar, 'id' | 'caseId'>) {
  const uploadCaseDocument = useServerFn(uploadSarCaseDocumentFn);
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ['sar', 'upload-case-document', sar.id],
    mutationFn: async (file: File): Promise<UploadedSarCaseDocument> => {
      const formData = new FormData();
      formData.append('caseId', sar.caseId);
      formData.append('file', file);
      formData.append('fileName', file.name);
      const uploaded = await uploadCaseDocument({ data: formData });
      if (!uploaded) throw new Error('Case document upload failed');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: sarDocumentsQueryKey(sar.id) }),
        queryClient.invalidateQueries({ queryKey: ['cases'] }),
      ]);
      return uploaded;
    },
  });
}
