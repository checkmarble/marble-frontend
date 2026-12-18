import { isSarStepReachable, type Sar, type SarStep } from '@app-builder/models/sar';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { type SarTabSearch } from './SarTab';

type SarLocation = {
  last: SarStep;
  places: Partial<Record<SarStep, SarTabSearch>>;
};

const key = (sarId: string) => ['sar', 'navigation', sarId] as const;

// Keep the analyst's place in the current query client, separate from the SAR
// returned by the API. Opening a URL always takes precedence over this history.
export function useSarNavigation(sarId: string, search?: SarTabSearch) {
  const client = useQueryClient();
  const { data } = useQuery<SarLocation>({ queryKey: key(sarId), queryFn: skipToken });
  useEffect(() => {
    if (!search) return;
    client.setQueryData<SarLocation>(key(sarId), (previous) => ({
      last: search.step,
      places: { ...previous?.places, [search.step]: search },
    }));
  }, [client, sarId, search]);

  function place(step: SarStep): SarTabSearch {
    return data?.places[step] ?? { step };
  }
  function resume(sar: Sar): SarTabSearch {
    if (data && isSarStepReachable(sar, data.last)) return place(data.last);
    if (sar.activeJobId || sar.generation?.status === 'failed') return { step: 'draft' };
    if (isSarStepReachable(sar, 'review')) return { step: 'review' };
    return { step: isSarStepReachable(sar, 'draft') ? 'draft' : 'inputs' };
  }

  return { place, resume };
}
