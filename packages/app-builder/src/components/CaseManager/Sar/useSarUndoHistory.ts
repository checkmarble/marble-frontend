import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';

type SarUndoHistory = ReadonlyMap<string, string>;

const EMPTY_HISTORY: SarUndoHistory = new Map();

export function useSarUndoHistory(sarId: string) {
  const client = useQueryClient();
  const queryKey = ['sar', 'undo-history', sarId] as const;
  const { data } = useQuery<SarUndoHistory>({ queryKey, queryFn: skipToken, gcTime: Number.POSITIVE_INFINITY });

  function setHistory(update: (previous: SarUndoHistory) => SarUndoHistory) {
    client.setQueryData<SarUndoHistory>(queryKey, (previous) => update(previous ?? EMPTY_HISTORY));
  }

  return [data ?? EMPTY_HISTORY, setHistory] as const;
}
