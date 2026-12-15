import { newestSar, type Sar } from '@app-builder/models/sar';
import { getSarFn } from '@app-builder/server-fns/sar';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useCallback } from 'react';

export const sarQueryKey = (sarId: string) => ['sar', 'declaration', sarId] as const;

export function useSarQuery(sarId: string) {
  const getSar = useServerFn(getSarFn);
  return useQuery({
    queryKey: sarQueryKey(sarId),
    queryFn: () => getSar({ data: { sarId } }),
    structuralSharing: (cached, fetched) => newestSar(cached as Sar | undefined, fetched as Sar),
  });
}

export function useApplySar() {
  const queryClient = useQueryClient();
  return useCallback(
    (sar: Sar) => queryClient.setQueryData<Sar>(sarQueryKey(sar.id), (cached) => newestSar(cached, sar)),
    [queryClient],
  );
}
