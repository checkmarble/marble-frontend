import { getRiskLevelHistoryFn } from '@app-builder/server-fns/scoring';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

export const useRiskLevelHistoryQuery = (objectType: string, objectId: string) => {
  const getRiskLevelHistory = useServerFn(getRiskLevelHistoryFn);

  return useQuery({
    queryKey: ['scoring', 'risk-level-history', objectType, objectId],
    queryFn: () => getRiskLevelHistory({ data: { objectType, objectId } }),
    enabled: !!objectType && !!objectId,
  });
};
