import { getSarSchemaFn } from '@app-builder/server-fns/sar';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

export function sarSchemaQueryKey(formatKey: string, factSchema: boolean) {
  return ['sar', 'schema', formatKey, factSchema ? 'facts' : 'spec'] as const;
}

export function useSarSchemaQuery(formatKey: string, { enabled = true }: { enabled?: boolean } = {}) {
  const getSarSchema = useServerFn(getSarSchemaFn);
  const { factSchema } = useSarCapabilities();
  const source = factSchema ? 'facts' : 'spec';
  return useQuery({
    queryKey: sarSchemaQueryKey(formatKey, factSchema),
    queryFn: () => getSarSchema({ data: { formatKey, ...(source === 'facts' ? { source } : {}) } }),
    enabled,
    staleTime: Infinity,
  });
}
