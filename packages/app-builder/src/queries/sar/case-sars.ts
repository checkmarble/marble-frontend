import { caseSars } from '@app-builder/models/sar';
import { listCaseSarsFn } from '@app-builder/server-fns/sar';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useCallback } from 'react';

export const caseSarsQueryKey = (caseId: string) => ['sar', 'case', caseId] as const;

export function useCaseSarsQuery(caseId: string, { enabled = true }: { enabled?: boolean } = {}) {
  const listCaseSars = useServerFn(listCaseSarsFn);
  const { lifecycle } = useSarCapabilities();
  return useQuery({
    queryKey: caseSarsQueryKey(caseId),
    queryFn: () => listCaseSars({ data: { caseId } }),
    select: useCallback((summaries: Parameters<typeof caseSars>[0]) => caseSars(summaries, { lifecycle }), [lifecycle]),
    enabled,
  });
}
