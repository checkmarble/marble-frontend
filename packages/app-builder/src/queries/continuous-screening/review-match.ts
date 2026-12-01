import { ReviewMatchPayload } from '@app-builder/schemas/continuous-screenings';
import { reviewContinuousScreeningMatchFn } from '@app-builder/server-fns/continuous-screening';
import { useIsMutating, useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';

const reviewContinuousScreeningMatchMutationKey = (matchId: string) => [
  'continuous-screening',
  'review-match',
  matchId,
];

export const useReviewContinuousScreeningMatchMutation = (matchId: string) => {
  const reviewContinuousScreeningMatch = useServerFn(reviewContinuousScreeningMatchFn);

  return useMutation({
    mutationKey: reviewContinuousScreeningMatchMutationKey(matchId),
    mutationFn: async (payload: ReviewMatchPayload) => {
      await reviewContinuousScreeningMatch({ data: payload });
    },
  });
};

/**
 * Whether a review of this match is in flight. It reads the mutation cache, so it stays true after the
 * component that started the review unmounts (e.g. the review menu closed and reopened mid-request).
 */
export const useIsReviewingContinuousScreeningMatch = (matchId: string) =>
  useIsMutating({ mutationKey: reviewContinuousScreeningMatchMutationKey(matchId) }) > 0;
