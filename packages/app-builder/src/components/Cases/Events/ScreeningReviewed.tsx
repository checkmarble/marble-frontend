import { tentativeReviewStatusColor } from '@app-builder/components/CaseManager/ContinuousScreening/TentativeReview';
import {
  type ScreeningMatchCommentedEvent,
  type ScreeningMatchReviewedEvent,
  type ScreeningReviewedEvent,
} from '@app-builder/models/cases';
import { tentativeReviewDecisionKeys } from '@app-builder/models/screening';
import { useOrganizationUsers } from '@app-builder/services/organization/organization-users';
import { getFullName } from '@app-builder/services/user';
import { Trans, useTranslation } from 'react-i18next';
import { Markdown, Tag, type TagProps } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { casesI18n } from '../cases-i18n';
import { EventTime } from './Time';

const STATUS_COLORS: Record<ScreeningMatchReviewedEvent['status'], TagProps['color']> = {
  pending: 'grey',
  confirmed_hit: 'red',
  no_hit: 'green',
  skipped: 'grey',
};

function ScreeningReviewEvent({
  event,
  i18nKey,
}: {
  event: ScreeningMatchReviewedEvent | ScreeningReviewedEvent;
  i18nKey:
    | 'cases:case_detail.history.event_detail.screening_match_reviewed'
    | 'cases:case_detail.history.event_detail.screening_reviewed';
}) {
  const { t } = useTranslation(casesI18n);
  const { getOrgUserById } = useOrganizationUsers();
  const user = event.userId ? getOrgUserById(event.userId) : undefined;
  return (
    <div key={event.id} className="flex w-full items-center gap-sm">
      <div className="bg-surface-card border-grey-border flex size-6 shrink-0 grow-0 items-center justify-center rounded-full border">
        <Icon icon="manage-search" className="text-grey-primary size-3" />
      </div>
      <span className="text-grey-primary inline-flex h-full items-center whitespace-pre text-xs">
        <Trans
          t={t}
          i18nKey={i18nKey}
          components={{
            Actor: <span className="font-bold capitalize" />,
            Status: (
              <Tag size="xs" color={STATUS_COLORS[event.status]}>
                {t(`screenings:match.status.${event.status}`)}
              </Tag>
            ),
          }}
          values={{ actor: user ? getFullName(user) : 'Marble' }}
        />
      </span>
      <EventTime time={event.createdAt} />
    </div>
  );
}

export function ScreeningMatchReviewedDetail({ event }: { event: ScreeningMatchReviewedEvent }) {
  return (
    <ScreeningReviewEvent event={event} i18nKey="cases:case_detail.history.event_detail.screening_match_reviewed" />
  );
}

export function ScreeningReviewedDetail({ event }: { event: ScreeningReviewedEvent }) {
  return <ScreeningReviewEvent event={event} i18nKey="cases:case_detail.history.event_detail.screening_reviewed" />;
}

export function ScreeningMatchCommentedDetail({ event }: { event: ScreeningMatchCommentedEvent }) {
  const { t } = useTranslation(casesI18n);
  const { getOrgUserById } = useOrganizationUsers();
  const user = event.userId ? getOrgUserById(event.userId) : undefined;
  // A reviewer who left the organization is no longer in the user list, but still wrote this review.
  const actor = event.userId ? getFullName(user) || t('cases:case_detail.unknown_user') : 'Marble';
  return (
    <div key={event.id} className="flex w-full items-start gap-sm">
      <div className="bg-surface-card border-grey-border flex size-6 shrink-0 grow-0 items-center justify-center rounded-full border">
        <Icon icon="manage-search" className="text-grey-primary size-3" />
      </div>
      <div className="flex min-w-0 flex-col gap-xs text-xs text-grey-primary">
        <span className="inline-flex min-h-6 items-center whitespace-pre">
          <Trans
            t={t}
            i18nKey="cases:case_detail.history.event_detail.screening_match_commented"
            components={{
              Actor: <span className="font-bold capitalize" />,
              Status: (
                <Tag size="xs" color={tentativeReviewStatusColor(event.status)}>
                  {t(tentativeReviewDecisionKeys[event.status])}
                </Tag>
              ),
            }}
            values={{ actor }}
          />
        </span>
        <div className="whitespace-pre-wrap">
          <Markdown>{event.comment}</Markdown>
        </div>
      </div>
      <EventTime time={event.createdAt} />
    </div>
  );
}
