import { type SarLinkSource } from '@app-builder/models/sar';
import { navigateSarFn } from '@app-builder/server-fns/sar';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { sarInputsQueryKey } from './selection';

/** Each link is its own request, so a case with many objects must not follow them all at once. */
const LINKS_PER_PAGE = 10;

type SarNavigateStep = { source: SarLinkSource; cursor?: string };

export function useSarLinkedObjectsQuery(sarId: string, sources: SarLinkSource[]) {
  const navigateSar = useServerFn(navigateSarFn);
  const firstSteps: SarNavigateStep[] = sources.map((source) => ({ source }));
  return useInfiniteQuery({
    queryKey: [...sarInputsQueryKey(sarId), 'navigate', sources],
    queryFn: async ({ pageParam }) => {
      const steps = pageParam.slice(0, LINKS_PER_PAGE);
      const settled = await Promise.allSettled(
        steps.map(async ({ source, cursor }) => {
          const { from, link } = source;
          const page = await navigateSar({
            data: { sarId, table: from.table, objectId: from.objectId, link, cursor },
          });
          return { source, objects: page?.objects ?? [], nextCursor: page?.nextCursor };
        }),
      );
      const results = settled.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
      const failure = settled.find((result) => result.status === 'rejected');
      if (failure && results.length === 0) throw failure.reason;
      const nextSteps: SarNavigateStep[] = [
        ...results.flatMap(({ source, nextCursor }) => (nextCursor ? [{ source, cursor: nextCursor }] : [])),
        ...pageParam.slice(LINKS_PER_PAGE),
      ];
      return { results, nextSteps, incomplete: failure !== undefined };
    },
    initialPageParam: firstSteps,
    getNextPageParam: ({ nextSteps }) => (nextSteps.length > 0 ? nextSteps : undefined),
  });
}
