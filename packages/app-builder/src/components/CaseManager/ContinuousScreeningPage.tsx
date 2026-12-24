import { BreadCrumbs } from '@app-builder/components/Breadcrumbs';
import { Page } from '@app-builder/components/Page';
import { pageLayoutGutter } from '@app-builder/components/Page/page-layout';
import { CaseDetail } from '@app-builder/models/cases';
import { ContinuousScreening } from '@app-builder/models/continuous-screening';
import { Inbox } from '@app-builder/models/inbox';
import { useCloseCaseMutation } from '@app-builder/queries/cases/close-case';
import { editTagsPayloadSchema, useEditTagsMutation } from '@app-builder/queries/cases/edit-tags';
import { useOpenCaseMutation } from '@app-builder/queries/cases/open-case';
import { getNextUnassignedCaseFn } from '@app-builder/server-fns/cases';
import { useOrganizationDetails } from '@app-builder/services/organization/organization-detail';
import { useOrganizationTags } from '@app-builder/services/organization/organization-tags';
import { canMarkPendingMatchesAsNoHit } from '@app-builder/services/permissions';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { useForm } from '@tanstack/react-form';
import { useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useRef } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, CtaV2ClassName, cn, TagList } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { ReviewStatusBadge } from '../ContinuousScreening/ReviewStatusBadge';
import { CaseEvents } from './CaseEvents';
import { CaseInfo } from './CaseInfo';
import { CaseInvestigation } from './CaseInvestigation/CaseInvestigation';
import { ScreeningMatchList } from './ContinuousScreening/MatchList';
import { RequestSideInfo } from './ContinuousScreening/RequestSideInfo';
import { TentativeReviewsCallout } from './ContinuousScreening/TentativeReview';
import { EscalateCaseButton } from './EscalateCaseButton';

type ContinuousScreeningPageProps = {
  caseDetail: CaseDetail;
  screening: ContinuousScreening;
  inboxes: Inbox[];
};

export function ContinuousScreeningPage({ caseDetail, inboxes, screening }: ContinuousScreeningPageProps) {
  const { t } = useTranslation(['common', 'cases']);
  const { currentUser } = useOrganizationDetails();
  const { orgTags } = useOrganizationTags();
  const canMarkAllNoHit = canMarkPendingMatchesAsNoHit(currentUser);
  const rootRef = useRef<HTMLDivElement>(null);

  const hasRemainingMatchesToExamine = screening.matches.some((match) => match.status === 'pending');

  const getNextUnassignedCase = useServerFn(getNextUnassignedCaseFn);
  const router = useRouter();
  const nextUnassignedCaseHref = router.buildLocation({
    to: '/ressources/cases/next-unassigned/$caseId',
    params: { caseId: fromUUIDtoSUUID(caseDetail.id) },
  }).href;

  const closeCaseMutation = useCloseCaseMutation();
  const reopenCaseMutation = useOpenCaseMutation();
  const handleCloseCase = () => {
    closeCaseMutation
      .mutateAsync({ caseId: caseDetail.id, comment: '' })
      .then(() => router.invalidate())
      .catch(() => toast.error(t('common:errors.unknown')));
  };

  const handleReopenCase = () => {
    reopenCaseMutation
      .mutateAsync({ caseId: caseDetail.id, comment: '' })
      .then(() => router.invalidate())
      .catch(() => toast.error(t('common:errors.unknown')));
  };

  const editTagsMutation = useEditTagsMutation();
  const caseTagsIds = caseDetail.tags.map((t) => t.tagId);

  const tagsForm = useForm({
    onSubmit: ({ value }) => {
      editTagsMutation.mutateAsync(value);
    },
    defaultValues: {
      caseId: caseDetail.id,
      tagIds: caseTagsIds,
    },
    validators: {
      onSubmit: editTagsPayloadSchema,
    },
  });

  return (
    <Page.Main>
      <Page.Header className="justify-between">
        <BreadCrumbs />
        <div className="flex gap-sm">
          {caseDetail.status !== 'closed' ? (
            <Button
              variant="primary"
              className="flex-1 first-letter:capitalize"
              disabled={hasRemainingMatchesToExamine}
              onClick={handleCloseCase}
            >
              <Icon icon="save" className="size-3.5" />
              {t('cases:case.close')}
            </Button>
          ) : (
            <Button variant="primary" className="flex-1 first-letter:capitalize" onClick={handleReopenCase}>
              <Icon icon="save" className="size-3.5" />
              {t('cases:case.reopen')}
            </Button>
          )}
          <a
            href={nextUnassignedCaseHref}
            aria-label={t('cases:next_unassigned_case')}
            className={cn(CtaV2ClassName({ variant: 'secondary' }), 'hover:bg-grey-background')}
            onClick={(e) => {
              // let modified clicks (cmd/ctrl/shift/alt) reach the browser to open a new tab
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              getNextUnassignedCase({ data: { caseId: caseDetail.id } });
            }}
          >
            <span>{t('cases:next_unassigned_case')}</span>
            <Icon icon="arrow-right" className="size-4" />
          </a>
        </div>
      </Page.Header>
      <Page.Container>
        <Page.Content
          className={cn('grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]', pageLayoutGutter.padding)}
        >
          <div className="flex flex-col gap-lg not-lg:contents">
            <div className="flex flex-col gap-sm order-1">
              <div className="flex justify-between gap-md">
                <div className="flex gap-sm">
                  <ReviewStatusBadge status={screening.status} hitsCount={screening.matches.length} />
                  <tagsForm.Field name="tagIds">
                    {(field) => (
                      <TagList
                        editable
                        placeholder={t('cases:manager.principal.add_tag_placeholder')}
                        tags={orgTags}
                        value={field.state.value}
                        onChange={(tags) => {
                          tagsForm.setFieldValue('tagIds', tags);
                          tagsForm.handleSubmit();
                        }}
                      />
                    )}
                  </tagsForm.Field>
                </div>
                <div>
                  {caseDetail.status !== 'closed' ? (
                    <EscalateCaseButton caseId={caseDetail.id} inboxId={caseDetail.inboxId} className="ms-auto" />
                  ) : null}
                </div>
              </div>
              <Card className="grid grid-cols-[2fr_1fr] gap-sm">
                <TentativeReviewsCallout screening={screening} className="col-span-full" />
                <CaseInfo caseDetail={caseDetail} currentUser={currentUser} />
                <CaseEvents
                  events={caseDetail.events}
                  currentInboxId={caseDetail.inboxId}
                  inboxes={inboxes}
                  includeEventTypes={[
                    'case_created',
                    'inbox_changed',
                    'case_snoozed',
                    'case_unsnoozed',
                    'case_assigned',
                  ]}
                  dueAt={caseDetail.dueAt}
                  status={caseDetail.status}
                />
              </Card>
            </div>
            <ScreeningMatchList screening={screening} canMarkAllNoHit={canMarkAllNoHit} caseDetail={caseDetail} />
            <CaseInvestigation
              root={rootRef}
              caseId={caseDetail.id}
              currentInboxId={caseDetail.inboxId}
              events={caseDetail.events}
              inboxes={inboxes}
              className="order-4"
            />
          </div>
          <RequestSideInfo caseDetail={caseDetail} screening={screening} />
        </Page.Content>
      </Page.Container>
    </Page.Main>
  );
}
