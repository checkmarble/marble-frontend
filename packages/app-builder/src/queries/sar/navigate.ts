import { type SarObjectRef } from '@app-builder/models/sar';
import { navigateSarFn } from '@app-builder/server-fns/sar';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { sarInputsQueryKey } from './selection';

export function useSarNavigateQuery(sarId: string, from: SarObjectRef, link: string) {
  const navigateSar = useServerFn(navigateSarFn);
  return useInfiniteQuery({
    queryKey: [...sarInputsQueryKey(sarId), 'navigate', from.table, from.objectId, link],
    queryFn: ({ pageParam }) =>
      navigateSar({
        data: { sarId, table: from.table, objectId: from.objectId, link, cursor: pageParam || undefined },
      }),
    // The empty cursor reads the first page.
    initialPageParam: '',
    getNextPageParam: (lastPage) => lastPage?.nextCursor || undefined,
  });
}
