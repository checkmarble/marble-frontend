import { getOrganizationSwitchContextFn } from '@app-builder/server-fns/auth';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

export const useOrganizationSwitchContextQuery = (enabled: boolean) => {
  const getOrganizationSwitchContext = useServerFn(getOrganizationSwitchContextFn);

  return useQuery({
    queryKey: ['auth', 'organization-switch-context'],
    queryFn: () => getOrganizationSwitchContext(),
    enabled,
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
  });
};
