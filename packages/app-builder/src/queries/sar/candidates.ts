import { listSarCandidatesFn } from '@app-builder/server-fns/sar';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

export function useSarCandidatesQuery(sarId: string) {
  const listSarCandidates = useServerFn(listSarCandidatesFn);
  return useQuery({
    queryKey: ['sar', 'inputs', sarId, 'candidates'],
    queryFn: () => listSarCandidates({ data: { sarId } }),
  });
}
