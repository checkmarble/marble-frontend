import { Callout } from '@app-builder/components/Callout';
import {
  type ContinuousScreening,
  type ContinuousScreeningMatch,
  getPendingTentativeReviews,
} from '@app-builder/models/continuous-screening';
import {
  type ScreeningMatchTentativeReview,
  type ScreeningMatchTentativeReviewStatus,
  tentativeReviewTagKeys,
} from '@app-builder/models/screening';
import { useOrganizationUsers } from '@app-builder/services/organization/organization-users';
import { getFullName } from '@app-builder/services/user';
import { useFormatDateTime } from '@app-builder/utils/format';
import { useTranslation } from 'react-i18next';
import { cn, Tag, type TagProps } from 'ui-design-system';

export function matchCardElementId(matchId: string) {
  return `screening-match-${matchId}`;
}

export function tentativeReviewStatusColor(status: ScreeningMatchTentativeReviewStatus) {
  if (status === 'no_hit') {
    return 'green';
  } else if (status === 'confirmed_hit') {
    return 'red';
  }
  return 'yellow';
}

export function TentativeReviewTag({
  status,
  size,
  className,
  statusColor = false,
}: {
  status: ScreeningMatchTentativeReviewStatus;
  size?: TagProps['size'];
  className?: string;
  statusColor?: boolean;
}) {
  const { t } = useTranslation(['cases']);
  return (
    <Tag color={tentativeReviewStatusColor(status)} size={size} className={cn('shrink-0', className)}>
      {t(tentativeReviewTagKeys[status])}
    </Tag>
  );
}

export function TentativeReviewAuthor({ review }: { review: ScreeningMatchTentativeReview }) {
  const { t } = useTranslation(['cases']);
  const formatDateTime = useFormatDateTime();
  const { getOrgUserById } = useOrganizationUsers();
  // A reviewer who left the organization is no longer in the user list.
  const authorName = getFullName(getOrgUserById(review.authorId)) || t('cases:case_detail.unknown_user');
  return (
    <>
      <span className="first-letter:capitalize">{authorName}</span>
      <time className="text-grey-secondary" dateTime={review.createdAt}>
        {formatDateTime(review.createdAt, { dateStyle: 'short', timeStyle: 'short' })}
      </time>
    </>
  );
}

/** Lists the tentative reviews of a screening's pending hits, each linking to its match card. */
export function TentativeReviewsCallout({
  screening,
  className,
}: {
  screening: ContinuousScreening;
  className?: string;
}) {
  const { t } = useTranslation(['cases']);
  const pendingReviews = getPendingTentativeReviews(screening.matches);

  if (pendingReviews.length === 0) return null;

  return (
    <Callout
      role="note"
      color="yellow"
      icon="warning"
      iconColor="yellow"
      align="start"
      className={cn('bg-yellow-background-light dark:bg-grey-background-light', className)}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-sm">
        <span className="font-medium">
          {t('cases:tentative_review.callout_title', { count: pendingReviews.length })}
        </span>
        <ul className="flex flex-col gap-sm">
          {pendingReviews.map(({ match, review }) => (
            <li key={review.id}>
              <TentativeReviewRow match={match} review={review} />
            </li>
          ))}
        </ul>
      </div>
    </Callout>
  );
}

function TentativeReviewRow({
  match,
  review,
}: {
  match: ContinuousScreeningMatch;
  review: ScreeningMatchTentativeReview;
}) {
  return (
    <button
      type="button"
      className="hover:bg-yellow-background dark:hover:bg-yellow-primary/20 flex w-full flex-col gap-xs rounded-sm p-xs text-start"
      onClick={() =>
        document.getElementById(matchCardElementId(match.id))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    >
      <span className="flex flex-wrap items-center gap-xs text-xs">
        <span className="font-medium text-s underline decoration-dotted underline-offset-2">
          {match.payload.caption}
        </span>
        <span aria-hidden>·</span>
        <TentativeReviewTag status={review.status} size="xs" />
        <span aria-hidden>·</span>
        <TentativeReviewAuthor review={review} />
      </span>
      <span className="whitespace-pre-wrap text-xs text-grey-primary">{review.comment}</span>
    </button>
  );
}

/** The active tentative review of a hit, shown to the reviewer who confirms it. */
export function TentativeReviewSummary({ review }: { review: ScreeningMatchTentativeReview }) {
  const { t } = useTranslation(['cases']);
  return (
    <div className="border-yellow-border bg-yellow-background-light dark:border-yellow-primary flex flex-col gap-xs rounded-sm border p-sm dark:bg-transparent">
      <span className="flex flex-wrap items-center gap-xs text-xs">
        <span className="font-medium">{t('cases:tentative_review.title')}</span>
        <TentativeReviewTag status={review.status} size="xs" />
        <TentativeReviewAuthor review={review} />
      </span>
      <p className="whitespace-pre-wrap text-xs">{review.comment}</p>
    </div>
  );
}
