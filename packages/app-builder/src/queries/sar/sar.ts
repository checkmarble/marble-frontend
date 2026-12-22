import { newestSar, type Sar } from '@app-builder/models/sar';
import { getSarFn } from '@app-builder/server-fns/sar';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useCallback } from 'react';

export const sarQueryKey = (sarId: string) => ['sar', 'declaration', sarId] as const;

export function useSarQuery(sarId: string) {
  const getSar = useServerFn(getSarFn);
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: sarQueryKey(sarId),
    queryFn: async () => {
      const fetched = await getSar({ data: { sarId } });
      // Read the cache after the fetch: a write may have landed a newer SAR meanwhile.
      const cached = queryClient.getQueryData<Sar>(sarQueryKey(sarId));
      return fetched ? newestSar(cached, fetched) : (cached ?? fetched);
    },
  });
}

export function useApplySar() {
  const queryClient = useQueryClient();
  return useCallback(
    (sar: Sar) => queryClient.setQueryData<Sar>(sarQueryKey(sar.id), (cached) => newestSar(cached, sar)),
    [queryClient],
  );
}
