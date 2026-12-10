import { currentSarSummary } from '@app-builder/models/sar';
import { listCaseSarsFn } from '@app-builder/server-fns/sar';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

export const caseSarsQueryKey = (caseId: string) => ['sar', 'case', caseId] as const;

export function useCurrentCaseSarQuery(caseId: string, { enabled = true }: { enabled?: boolean } = {}) {
  const listCaseSars = useServerFn(listCaseSarsFn);
  return useQuery({
    queryKey: caseSarsQueryKey(caseId),
    queryFn: () => listCaseSars({ data: { caseId } }),
    select: currentSarSummary,
    enabled,
  });
}
