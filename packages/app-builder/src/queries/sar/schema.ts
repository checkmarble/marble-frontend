import { getSarSchemaFn } from '@app-builder/server-fns/sar';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

export function useSarSchemaQuery(formatKey: string) {
  const getSarSchema = useServerFn(getSarSchemaFn);
  const source = useSarCapabilities().factSchema ? 'facts' : 'spec';
  return useQuery({
    queryKey: ['sar', 'schema', formatKey, source],
    queryFn: () => getSarSchema({ data: { formatKey, ...(source === 'facts' ? { source } : {}) } }),
    staleTime: Infinity,
  });
}
