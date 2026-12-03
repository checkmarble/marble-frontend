import { getSarFormatParametersFn } from '@app-builder/server-fns/sar';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

export const sarFormatParametersQueryKey = (family: string) => ['sar', 'format-parameters', family] as const;

export function useSarFormatParametersQuery(family: string) {
  const getSarFormatParameters = useServerFn(getSarFormatParametersFn);
  return useQuery({
    queryKey: sarFormatParametersQueryKey(family),
    queryFn: () => getSarFormatParameters({ data: { family } }),
  });
}
