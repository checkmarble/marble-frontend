import { listSarFormatsFn } from '@app-builder/server-fns/sar';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

export function useSarFormatsQuery({ enabled = true }: { enabled?: boolean } = {}) {
  const listSarFormats = useServerFn(listSarFormatsFn);
  return useQuery({ queryKey: ['sar', 'formats'], queryFn: () => listSarFormats(), enabled, staleTime: Infinity });
}
