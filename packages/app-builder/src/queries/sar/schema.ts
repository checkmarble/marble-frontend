import { getSarSchemaFn } from '@app-builder/server-fns/sar';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

export function useSarSchemaQuery(formatKey: string) {
  const getSarSchema = useServerFn(getSarSchemaFn);
  return useQuery({
    queryKey: ['sar', 'schema', formatKey],
    queryFn: () => getSarSchema({ data: { formatKey } }),
    staleTime: Infinity,
  });
}
