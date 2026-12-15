import { getIterationDiffFn } from '@app-builder/server-fns/scenarios';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

export function useIterationDiffQuery(scenarioId: string, baseIterationId: string, targetIterationId: string) {
  const getIterationDiff = useServerFn(getIterationDiffFn);

  return useQuery({
    queryKey: ['scenarios', 'iterations', 'diff', scenarioId, baseIterationId, targetIterationId],
    queryFn: async () => getIterationDiff({ data: { scenarioId, baseIterationId, targetIterationId } }),
  });
}
