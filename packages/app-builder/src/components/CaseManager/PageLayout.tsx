import { Page } from '@app-builder/components';
import { BreadCrumbs } from '@app-builder/components/Breadcrumbs';
import { useFormDropzone } from '@app-builder/hooks/useFormDropzone';
import { DataModel } from '@app-builder/models';
import {
  CaseClient,
  CaseDetail,
  PivotObject,
  SuspiciousActivityReport,
  SuspiciousActivityReportStatus,
} from '@app-builder/models/cases';
import {
  EditSuspicionPayload,
  editSuspicionPayloadSchema,
  useEditSuspicionMutation,
} from '@app-builder/queries/cases/edit-suspicion';
import { useSarReportsQuery } from '@app-builder/queries/cases/sar-report';
import { useGetAnnotationsQuery } from '@app-builder/queries/data/get-annotations';
import { getNextUnassignedCaseFn } from '@app-builder/server-fns/cases';
import { DataModelContextProvider } from '@app-builder/services/data/data-model';
import { type DataModelPermissions } from '@app-builder/services/data/data-model-permissions';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { useForm, useSelector } from '@tanstack/react-form';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useMatches, useParams, useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { ReactNode, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { match } from 'ts-pattern';
import { ActionBar, ActionButton, Button, CtaV2ClassName, cn, Modal, Radio, Tabs, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { CloseCase } from '../Cases/CloseCase';
import { OpenCase } from '../Cases/OpenCase';
import { SarReportDownload } from '../Cases/SarReportDownload';
import { SnoozeCase } from '../Cases/SnoozeCase';
import { CollapsibleClientCommentForm } from './ClientComments';
import { getGraphEligibleClients } from './graph-pivots';
import { CommentContext } from './hooks/comment-context';
import { KycEnrichmentPanel } from './KycEnrichment/KycEnrichmentPanel';
import { type SarTargetCase } from './Sar/CreateSarPopover';
import { SarCreateAction, SarTabLink } from './Sar/SarCaseNavigation';

type CaseManagerPageLayoutProps = {
  caseDetail: CaseDetail;
  pivotObjects: PivotObject[];
  caseClients: CaseClient[];
  dataModel: DataModel;
  dataModelPermissions: DataModelPermissions;
  /** The case Create SAR is offered for; null when the organization has no SAR generation. */
  sarTargetCase: SarTargetCase | null;
  children: ReactNode;
};

export function CaseManagerPageLayout({
  children,
  caseDetail,
  pivotObjects,
  caseClients,
  dataModel,
  dataModelPermissions,
  sarTargetCase,
}: CaseManagerPageLayoutProps) {
  const { t } = useTranslation(['cases']);
  const [sarReportModalOpen, setSarReportModalOpen] = useState(false);
  const [kycEnrichmentPanelOpen, setKycEnrichmentPanelOpen] = useState(false);
  const { info } = CommentContext.useValue();
  const sarReportsQuery = useSarReportsQuery(caseDetail.id);
  const params = useParams({ strict: false });
  const currentPivotValue = typeof params.pivotValue === 'string' ? params.pivotValue : undefined;
  const eligibleClients = getGraphEligibleClients(caseClients, dataModel);
  const clientsPivotValue =
    currentPivotValue && caseClients.some((c) => c.key === currentPivotValue) ? currentPivotValue : undefined;
  const linksPivotValue =
    currentPivotValue && eligibleClients.some((c) => c.key === currentPivotValue) ? currentPivotValue : undefined;
  const defaultClientsPivotValue = clientsPivotValue ?? caseClients[0]?.key;
  const defaultLinksPivotValue = linksPivotValue ?? eligibleClients[0]?.key;
  // Links and SAR own the viewport height so their panels scroll independently.
  // Compared by route id, so a rename breaks the build.
  const isLinksTab = useMatches({
    select: (matches) => matches.some((m) => m.routeId === '/_app/_builder/cases/_detail/s/$caseId/links'),
  });
  const isSarTab = useMatches({
    select: (matches) => matches.some((m) => m.routeId === '/_app/_builder/cases/_detail/s/$caseId/sar'),
  });
  const ownsViewport = isLinksTab || isSarTab;
  const getNextUnassignedCase = useServerFn(getNextUnassignedCaseFn);
  const router = useRouter();
  const nextUnassignedCaseHref = router.buildLocation({
    to: '/ressources/cases/next-unassigned/$caseId',
    params: { caseId: fromUUIDtoSUUID(caseDetail.id) },
  }).href;

  const handleSarAction = () => {
    setSarReportModalOpen(true);
  };
  const handleKycEnrichAction = () => {
    setKycEnrichmentPanelOpen(true);
  };

  const sarReport = sarReportsQuery.data?.[0];
  const sarStatus = sarReport?.status;
  const isSarCompleted = sarStatus === 'completed';
  const hasSarFile = sarReport?.hasFile === true;
  const sarActionText = match(sarStatus)
    .with(undefined, () => t('cases:manager.actions.create_sar'))
    .with('pending', () => t('cases:manager.actions.complete_sar'))
    .with('completed', () => t('cases:manager.actions.sar_completed'))
    .exhaustive();

  return (
    <Page.Main
      className={cn(
        isLinksTab && 'min-h-0 overflow-hidden',
        isSarTab && 'h-screen max-h-screen min-h-0 overflow-hidden',
      )}
    >
      <Page.Header color="page" className="justify-between">
        <BreadCrumbs />
        <div className="flex shrink-0 gap-sm ps-md">
          {caseDetail.status !== 'closed' ? (
            <>
              <SnoozeCase caseId={caseDetail.id} snoozeUntil={caseDetail.snoozedUntil} />
              <CloseCase id={caseDetail.id} />
            </>
          ) : (
            <OpenCase id={caseDetail.id} />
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
      <Page.Container className={ownsViewport ? 'min-h-0' : undefined}>
        <Page.Content className={cn('relative', ownsViewport && 'min-h-0 overflow-hidden')}>
          <div className="flex justify-between shrink-0">
            <Tabs.Nav>
              <Tabs.Link asChild>
                <Link from="/cases/s/$caseId" to="./principal" preload="render">
                  {t('cases:case_detail.tab.principal')}
                </Link>
              </Tabs.Link>
              {defaultClientsPivotValue ? (
                <Tabs.Link asChild>
                  <Link
                    from="/cases/s/$caseId"
                    to="./clients/$pivotValue"
                    params={{ pivotValue: defaultClientsPivotValue }}
                    preload="render"
                  >
                    {t('cases:manager.tab.clients_concerned')}
                  </Link>
                </Tabs.Link>
              ) : (
                <Tabs.Link asChild>
                  <Link disabled from="/cases/s/$caseId" to="./clients" preload={false}>
                    {t('cases:manager.tab.clients_concerned')}
                  </Link>
                </Tabs.Link>
              )}
              {defaultLinksPivotValue ? (
                <Tabs.Link asChild>
                  <Link
                    from="/cases/s/$caseId"
                    to="./links/$pivotValue"
                    params={{ pivotValue: defaultLinksPivotValue }}
                    preload="render"
                  >
                    {t('cases:manager.tab.links_to_other')}
                  </Link>
                </Tabs.Link>
              ) : (
                <Tabs.Link asChild>
                  <Link disabled from="/cases/s/$caseId" to="./links" preload={false}>
                    {t('cases:manager.tab.links_to_other')}
                  </Link>
                </Tabs.Link>
              )}
              {sarTargetCase ? <SarTabLink caseId={caseDetail.id} /> : null}
            </Tabs.Nav>
            <ActionBar>
              {sarTargetCase ? (
                <SarCreateAction targetCase={sarTargetCase} />
              ) : isSarCompleted && hasSarFile && sarReport ? (
                <SarReportDownload variant="action" caseId={caseDetail.id} reportId={sarReport.id} />
              ) : (
                <ActionButton icon="plus" text={sarActionText} onClick={handleSarAction} />
              )}
              <ActionButton
                disabled={pivotObjects.length === 0}
                icon="plus"
                text={t('cases:manager.actions.enrich_kyc_profile')}
                onClick={handleKycEnrichAction}
              />
            </ActionBar>
          </div>
          <DataModelContextProvider dataModel={dataModel} permissions={dataModelPermissions}>
            <div className={cn(ownsViewport && 'flex min-h-0 flex-1 flex-col')}>{children}</div>
          </DataModelContextProvider>
          <SarReportModal
            open={sarReportModalOpen}
            onOpenChange={setSarReportModalOpen}
            caseId={caseDetail.id}
            report={sarReport}
          />
          <KycEnrichmentPanel
            caseId={caseDetail.id}
            open={kycEnrichmentPanelOpen}
            onOpenChange={setKycEnrichmentPanelOpen}
          />
          {info ? <StickyCommentForm {...info} /> : null}
        </Page.Content>
      </Page.Container>
    </Page.Main>
  );
}

type StickyCommentFormProps = {
  objectId: string;
  objectType: string;
};

function StickyCommentForm({ objectId, objectType }: StickyCommentFormProps) {
  const annotationsQuery = useGetAnnotationsQuery(objectType, objectId, true);

  return (
    <div className="sticky flex justify-end end-lg bottom-lg mt-lg">
      <CollapsibleClientCommentForm annotationsQuery={annotationsQuery} objectId={objectId} objectType={objectType} />
    </div>
  );
}

type SarReportModalProps = {
  open: boolean;
  onOpenChange: (state: boolean) => void;
  caseId: string;
  report?: SuspiciousActivityReport;
};

function SarReportModal({ open, onOpenChange, caseId, report }: SarReportModalProps) {
  const { t } = useTranslation(['common', 'cases']);
  const editSuspicionMutation = useEditSuspicionMutation();
  const initialStatus = report?.status;
  const queryClient = useQueryClient();

  const { getRootProps, getInputProps, isDragActive } = useFormDropzone({
    multiple: false,
    onDrop: (acceptedFiles) => {
      form.setFieldValue('file', acceptedFiles[0]);
      form.validate('change');
    },
  });

  const form = useForm({
    onSubmit: ({ value }) => {
      editSuspicionMutation
        .mutateAsync(value)
        .then((res) => {
          if (!res.success) {
            toast.error(t('common:errors.unknown'));
            return;
          }
          onOpenChange(false);
          form.setFieldValue('reportId', res.data?.id);
          queryClient.invalidateQueries({ queryKey: ['sar-reports', caseId] });

          form.reset();
        })
        .catch(() => {
          toast.error(t('common:errors.unknown'));
        });
    },
    defaultValues: {
      caseId: caseId,
      status: !initialStatus ? 'none' : 'completed',
      reportId: editSuspicionMutation.data?.data?.id ?? report?.id,
    } as EditSuspicionPayload,
    validators: {
      onSubmit: editSuspicionPayloadSchema,
    },
  });

  const reportFile = useSelector(form.store, (state) => state.values.file);
  const newStatus = useSelector(form.store, (state) => state.values.status);

  return (
    <Modal.Root open={open} onOpenChange={onOpenChange}>
      <Modal.Content>
        <div className="flex flex-col gap-md p-md">
          <Typo variant="title2">{t('cases:manager.sar_modal.title')}</Typo>
          <span>
            {initialStatus ? t('cases:sar.modale.callout_add_documents') : t('cases:sar.modale.callout_new_report')}
          </span>

          {!initialStatus ? (
            <form.Field name="status">
              {(field) => (
                <Radio.Root
                  value={field.state.value}
                  onValueChange={(v) => field.handleChange(v as SuspiciousActivityReportStatus)}
                  className="flex flex-col"
                >
                  <Radio.Item value="pending" className="gap-md px-md h-9">
                    <span className="font-medium">{t('cases:manager.sar_modal.status_pending')}</span>
                  </Radio.Item>
                  <Radio.Item value="completed" className="gap-md px-md h-9">
                    <span className="font-medium">{t('cases:manager.sar_modal.status_completed')}</span>
                  </Radio.Item>
                </Radio.Root>
              )}
            </form.Field>
          ) : null}

          {report?.hasFile ? (
            <div className="flex justify-start">
              <SarReportDownload caseId={caseId} reportId={report.id} />
            </div>
          ) : null}

          {newStatus === 'completed' && !report?.hasFile ? (
            <div
              {...getRootProps()}
              className={cn(
                'flex flex-col items-center justify-center gap-lg rounded-sm border-2 border-dashed p-lg',
                isDragActive ? 'bg-purple-background border-purple-disabled opacity-90' : 'border-grey-border',
              )}
            >
              <input {...getInputProps()} />
              <div className="flex flex-col gap-xs justify-center text-center">
                <div className="inline-flex gap-sm items-center">
                  <Icon icon="attachment" className="size-6 -rotate-45 text-grey-secondary" />
                  <span className="text-purple-primary font-medium">{t('cases:manager.sar_modal.add_documents')}</span>
                </div>
                <div className="text-tiny text-grey-secondary">{t('cases:drop_file_accepted_types')}</div>
              </div>
              {reportFile ? (
                <span className="border-grey-border flex items-center gap-xs rounded-sm border px-xs py-2xs text-xs font-medium">
                  {reportFile.name}
                  <Button
                    variant="secondary"
                    appearance="link"
                    mode="icon"
                    onClick={() => form.setFieldValue('file', undefined)}
                  >
                    <Icon icon="cross" className="text-grey-primary size-4" />
                  </Button>
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
        <Modal.Footer>
          <Modal.FooterButton isCloseButton label={t('common:cancel')} />
          <Modal.FooterButton label={t('common:validate')} onClick={() => form.handleSubmit()} />
        </Modal.Footer>
      </Modal.Content>
    </Modal.Root>
  );
}
