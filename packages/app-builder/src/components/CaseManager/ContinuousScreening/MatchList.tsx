import { sortScreeningMatchesByTopics } from '@app-builder/components/Screenings/match-sorting';
import { Case } from '@app-builder/models/cases';
import { ContinuousScreening } from '@app-builder/models/continuous-screening';
import { useLoadMoreContinuousScreeningMatchesMutation } from '@app-builder/queries/continuous-screening/load-more-matches';
import { useRouter } from '@tanstack/react-router';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { MarkAllNoHitButton } from './MarkAllNoHitButton';
import { MatchCard } from './MatchCard';

type ScreeningMatchListProps = {
  screening: ContinuousScreening;
  caseDetail: Case;
  canMarkAllNoHit: boolean;
};

export function ScreeningMatchList({ screening, caseDetail, canMarkAllNoHit }: ScreeningMatchListProps) {
  const { t } = useTranslation(['continuousScreening', 'cases']);
  const loadMoreMutation = useLoadMoreContinuousScreeningMatchesMutation(screening.id);
  const router = useRouter();

  const canLoadMore = screening.partial && screening.status === 'in_review' && caseDetail.status !== 'closed';

  const handleLoadMore = () => {
    loadMoreMutation
      .mutateAsync()
      .then(() => router.invalidate())
      .catch(() => toast.error(t('cases:screening_review.load_more_error')));
  };

  return (
    <div className="flex flex-col gap-sm order-3">
      <div className="flex items-center justify-between gap-sm">
        <div className="text-default font-medium">{t('continuousScreening:review.matches.title')}</div>
        {canMarkAllNoHit ? <MarkAllNoHitButton caseId={caseDetail.id} screening={screening} /> : null}
      </div>
      <div className="flex flex-col gap-sm">
        {[...screening.matches].sort(sortScreeningMatchesByTopics).map((screeningMatch) => (
          <MatchCard
            key={screeningMatch.id}
            caseDetail={caseDetail}
            screening={screening}
            screeningMatch={screeningMatch}
          />
        ))}
        {canLoadMore ? (
          <Button variant="secondary" onClick={handleLoadMore} disabled={loadMoreMutation.isPending}>
            {loadMoreMutation.isPending ? <Icon icon="spinner" className="size-4 animate-spin" /> : null}
            {t('cases:screening_review.load_more')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
