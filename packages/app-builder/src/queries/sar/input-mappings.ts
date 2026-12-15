import { getSarInputMappingsFn } from '@app-builder/server-fns/sar';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

export function useSarInputMappingsQuery(formatKey: string) {
  const getMappings = useServerFn(getSarInputMappingsFn);
  return useQuery({
    queryKey: ['sar', 'input-mappings', formatKey],
    queryFn: () => getMappings({ data: { formatKey } }),
    staleTime: Infinity,
  });
}
