import { putSarFormatParametersFn } from '@app-builder/server-fns/sar';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { sarFormatParametersQueryKey } from './format-parameters';
import { isSarRefusal } from './sar-write';

export function useUpdateSarFormatParametersMutation(family: string) {
  const putSarFormatParameters = useServerFn(putSarFormatParametersFn);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['sar', 'update-format-parameters', family],
    mutationFn: (values: Record<string, string>) => putSarFormatParameters({ data: { family, values } }),
    onSuccess: (result) => {
      if (result && !isSarRefusal(result)) {
        queryClient.setQueryData(sarFormatParametersQueryKey(family), result.formatParameters);
      }
    },
  });
}
