import { getSarSelectionFn } from '@app-builder/server-fns/sar';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

export const sarInputsQueryKey = (sarId: string) => ['sar', 'inputs', sarId] as const;

export function useSarSelectionQuery(sarId: string) {
  const getSarSelection = useServerFn(getSarSelectionFn);
  return useQuery({
    queryKey: [...sarInputsQueryKey(sarId), 'selection'],
    queryFn: () => getSarSelection({ data: { sarId } }),
  });
}
