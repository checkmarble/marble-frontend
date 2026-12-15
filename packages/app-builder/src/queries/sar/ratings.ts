import { type Sar } from '@app-builder/models/sar';
import { type SarConfidenceLevel } from '@app-builder/models/sar-ratings';
import { putSarConfidenceRatingFn } from '@app-builder/server-fns/sar';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useSettleSarWrite } from './sar-write';
import { sarDraftWriteScopeId } from './save-state';

type PutSarConfidenceRatingInput = {
  sectionKey: string;
  rating: SarConfidenceLevel;
  note?: string | null;
};

export function usePutSarConfidenceRatingMutation(sar: Sar) {
  const putRating = useServerFn(putSarConfidenceRatingFn);
  const settle = useSettleSarWrite(sar);

  return useMutation({
    mutationKey: ['sar', 'confidence-rating', sar.id],
    scope: { id: sarDraftWriteScopeId(sar.id) },
    mutationFn: async (input: PutSarConfidenceRatingInput): Promise<Sar | null> => {
      const result = await putRating({
        data: {
          sarId: sar.id,
          sectionKey: input.sectionKey,
          rating: input.rating,
          ...(input.note !== undefined ? { note: input.note } : {}),
        },
      });
      if (!result) return null;
      return settle(result);
    },
  });
}
