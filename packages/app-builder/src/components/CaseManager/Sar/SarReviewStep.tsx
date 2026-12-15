import { Callout } from '@app-builder/components/Callout';
import { useShortcuts } from '@app-builder/components/Shortcuts/shortcuts';
import { Spinner } from '@app-builder/components/Spinner';
import { isSarLocked, type Sar, type SarExport, sarFilingBlockers, sarFormatFamily } from '@app-builder/models/sar';
import { formatDocumentSize, type SarExportDocument } from '@app-builder/models/sar-documents';
import {
  actingConfidenceRatingRole,
  sarConfidenceRatingsProgress,
  sarRatableSections,
} from '@app-builder/models/sar-ratings';
import { useSarDocumentsQuery } from '@app-builder/queries/sar/documents';
import { sarExportDownloadUrl, useSarExportContentQuery, useSarExportsQuery } from '@app-builder/queries/sar/exports';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import {
  canDraftSarComplement,
  sarComingSoon,
  sarReviewActions,
  useSarCapabilities,
} from '@app-builder/services/sar-capabilities';
import { useFormatDateTime } from '@app-builder/utils/format';
import { useIsMutating } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, CtaV2ClassName, cn, Tabs, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarConfidenceBlockersCallout, SarConfidenceRatingsPanel } from './SarConfidenceRatings';
import { SarDocumentsTab } from './SarDocumentsTab';
import { SarExportRecap } from './SarExportRecap';
import { SarFileAction, SarFiledArtifacts, sarFilingBlockerKey } from './SarFiling';
import { SarDraftComplementAction, SarNoteAction, SarRecallAction } from './SarLifecycle';
import { SarXsdCheckPanel, SarXsdCheckSummary } from './SarXsdCheck';

type SarReviewStepProps = {
  sar: Sar;
  onBack: () => void;
  onFixPath?: (path: string) => void;
  hasCurrentSar?: boolean;
  onComplementCreated?: (created: Sar) => void;
  panelActionRequest?: number;
};

type ReviewView = 'report' | 'documents' | 'download';

function toReviewView(
  value: string,
  { showRecap, showDocuments }: { showRecap: boolean; showDocuments: boolean },
): ReviewView {
  if (value === 'report' && showRecap) return 'report';
  if (value === 'documents' && showDocuments) return 'documents';
  return 'download';
}

export function SarReviewStep({
  sar,
  onBack,
  onFixPath,
  hasCurrentSar = false,
  onComplementCreated,
  panelActionRequest = 0,
}: SarReviewStepProps) {
  const { t } = useTranslation(['sar', 'common']);
  const capabilities = useSarCapabilities();
  const formatDateTime = useFormatDateTime();
  const exportsQuery = useSarExportsQuery(sar.id);
  const exports = exportsQuery.data ?? [];
  const [selectedExportId, setSelectedExportId] = useState<string | null>(null);
  const activeExport: SarExport | null =
    exports.find((item) => item.id === (selectedExportId ?? sar.filing?.exportId)) ?? exports[0] ?? null;
  const latest = exports[0] ?? null;
  const historical = activeExport !== null && activeExport.id !== latest?.id;
  const contentQuery = useSarExportContentQuery(sar.id, activeExport?.id ?? null);
  const exporting = useIsMutating({ mutationKey: ['sar', 'create-export', sar.id] }) > 0;
  const showRecap = capabilities.exportRecap;
  const showDocuments = capabilities.documents;
  const documentsQuery = useSarDocumentsQuery(sar.id, { enabled: showDocuments });
  const schemaQuery = useSarSchemaQuery(sar.formatKey, { enabled: capabilities.confidenceRatings });

  const [view, setView] = useState<ReviewView>(
    showRecap && sar.status !== 'filed' ? 'report' : showDocuments && sar.status !== 'filed' ? 'documents' : 'download',
  );

  const linkedDocumentsCount =
    documentsQuery.data?.documents.filter((doc) => doc.selected).length ?? sar.linkedDocumentsCount ?? 0;
  const frozenDocuments: SarExportDocument[] | undefined = documentsQuery.data
    ? documentsQuery.data.documents
        .filter((doc) => doc.selected)
        .map((doc) => ({
          caseFileId: doc.caseFileId,
          fileName: doc.fileName,
          mimeType: doc.mimeType,
          size: doc.size,
          attachmentType: doc.attachmentType,
          label: doc.label,
          deliveryMode: doc.deliveryMode,
        }))
    : undefined;

  const { canFile, canSendForReview, canSendBack, canRecall, primary } = sarReviewActions(sar, capabilities);
  const canComplement = Boolean(onComplementCreated) && canDraftSarComplement(sar, capabilities, hasCurrentSar);
  const soon = sarComingSoon(sar, capabilities);
  const soonNoteId = useId();
  const ratingsBlockerId = useId();
  const soonNote =
    soon.validation && soon.filing
      ? 'sar:soon.review_actions'
      : soon.filing
        ? 'sar:soon.filing'
        : soon.validation
          ? 'sar:soon.validation'
          : null;

  const ratableSections = capabilities.confidenceRatings ? sarRatableSections(sar, schemaQuery.data) : [];
  const actingRole = actingConfidenceRatingRole(sar, capabilities);
  const ratingsProgress =
    actingRole && ratableSections.length > 0
      ? sarConfidenceRatingsProgress({ sections: ratableSections, ratings: sar.confidenceRatings, role: actingRole })
      : null;
  const ratingsBlocked = Boolean(ratingsProgress && !ratingsProgress.complete);

  const filingBlockers = sarFilingBlockers({
    sar,
    selected: activeExport,
    latest,
    documentsInvalidated: documentsQuery.data?.exportInvalidated ?? false,
  });
  const [fileOpen, setFileOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [sendBackOpen, setSendBackOpen] = useState(false);
  const sendBlocked = exporting || ratingsBlocked;
  const fileBlocked = exporting || filingBlockers.length > 0 || ratingsBlocked;
  const primaryEnabled =
    !exporting && !ratingsBlocked && primary !== null && (primary !== 'file' || filingBlockers.length === 0);

  useShortcuts([
    {
      hotkey: 'Mod+Enter',
      action: () => (primary === 'file' ? setFileOpen(true) : setSendOpen(true)),
      enabled: primaryEnabled,
    },
  ]);

  // The panel's readiness checks the latest export, so its File action files the latest one.
  const latestFilingBlocked =
    sarFilingBlockers({
      sar,
      selected: latest,
      latest,
      documentsInvalidated: documentsQuery.data?.exportInvalidated ?? false,
    }).length > 0;
  // Each panel click is handled once, on the render that brings it: a refused or cancelled request
  // must not replay when readiness changes or Review mounts again.
  const handledPanelRequestRef = useRef(panelActionRequest);
  useEffect(() => {
    if (panelActionRequest === handledPanelRequestRef.current) return;
    handledPanelRequestRef.current = panelActionRequest;
    if (exporting || ratingsBlocked) return;
    if (primary === 'file' && latest && !latestFilingBlocked) {
      setSelectedExportId(latest.id);
      setFileOpen(true);
    } else if (primary === 'send_for_review') {
      setSendOpen(true);
    }
  }, [exporting, latest, latestFilingBlocked, panelActionRequest, primary, ratingsBlocked]);

  const extraArtifacts = activeExport?.artifacts.filter((artifact) => artifact.kind !== 'xml') ?? [];

  const downloadView = activeExport ? (
    <>
      {activeExport.version < sar.version ? (
        <Callout role="status" color="orange" icon="warning" className="shrink-0">
          {t('sar:review.outdated', { exported: activeExport.version, current: sar.version })}
        </Callout>
      ) : null}
      {documentsQuery.data?.exportInvalidated ? (
        <Callout role="status" color="orange" icon="warning" className="shrink-0">
          {t('sar:documents.export_invalidated')}
        </Callout>
      ) : null}
      <Card
        as="section"
        aria-label={t('sar:review.xml_section')}
        className="flex shrink-0 flex-col overflow-hidden p-0"
      >
        <header className="border-grey-border bg-grey-background-light flex flex-wrap items-center justify-between gap-sm border-b px-md py-sm">
          <div className="flex flex-wrap items-center gap-sm text-s">
            <Icon icon="code" className="size-4 text-purple-primary" />
            <span className="font-medium">
              {t('sar:review.xml_title', { format: sarFormatFamily(sar.formatKey).toUpperCase() })}
            </span>
            <span className="text-xs text-grey-secondary">
              {formatDateTime(activeExport.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
            </span>
            <Tag color="grey" size="small">
              {t('sar:review.version', { version: activeExport.version })}
            </Tag>
            {historical ? (
              <Tag color="orange" size="small">
                {t('sar:review.historical')}
              </Tag>
            ) : null}
            {capabilities.exportChecks ? <SarXsdCheckSummary check={activeExport.xsdCheck} /> : null}
          </div>
          <a
            href={sarExportDownloadUrl(sar.id, activeExport.id)}
            aria-label={historical ? t('sar:review.download_version', { version: activeExport.version }) : undefined}
            download
            className={CtaV2ClassName({ variant: 'primary', size: 'small' })}
          >
            <Icon icon="download" className="size-4" />
            {t('sar:review.download')}
          </a>
        </header>
        <div className="p-md">
          {contentQuery.isPending ? (
            <Spinner className="size-5" />
          ) : contentQuery.isError ? (
            <p className="text-s text-red-primary">{t('common:global_error')}</p>
          ) : (
            <pre
              aria-label={t('sar:review.xml_view')}
              className="bg-grey-background-light max-h-[32rem] overflow-auto rounded-md p-md font-mono text-xs whitespace-pre"
            >
              <code>{contentQuery.data}</code>
            </pre>
          )}
        </div>
      </Card>

      {extraArtifacts.length > 0 ? (
        <section aria-label={t('sar:review.artifacts_title')} className="flex flex-col gap-sm">
          <Typo variant="subtitle1">{t('sar:review.artifacts_title')}</Typo>
          <ul className="border-grey-border divide-grey-border divide-y rounded-md border">
            {extraArtifacts.map((artifact) => {
              const sizeLabel = formatDocumentSize(artifact.size);
              return (
                <li
                  key={`${artifact.kind}-${artifact.fileName}`}
                  className="flex flex-wrap items-center justify-between gap-sm px-md py-sm text-s"
                >
                  <span className="flex items-center gap-sm">
                    <Icon icon="attachment" className="text-grey-secondary size-4" aria-hidden />
                    <span className="font-mono">{artifact.fileName}</span>
                    {sizeLabel ? <span className="text-grey-secondary text-xs">{sizeLabel}</span> : null}
                  </span>
                  {artifact.downloadPath ? (
                    <a
                      href={artifact.downloadPath}
                      download
                      className={CtaV2ClassName({ variant: 'secondary', appearance: 'link', size: 'small' })}
                    >
                      <Icon icon="download" className="size-4" />
                      {t('sar:documents.download')}
                    </a>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section aria-label={t('sar:review.exports.title')} className="flex flex-col gap-sm">
        <Typo variant="subtitle1">{t('sar:review.exports.title')}</Typo>
        <ul className="border-grey-border divide-grey-border divide-y rounded-md border">
          {exports.map((item, index) => {
            const selected = item.id === activeExport.id;
            const formattedDate = formatDateTime(item.createdAt, { dateStyle: 'medium', timeStyle: 'short' });
            return (
              <li
                key={item.id}
                className={cn(
                  'flex flex-wrap items-center justify-between gap-sm px-md py-sm text-s',
                  selected && 'bg-purple-background-light',
                )}
              >
                <button
                  type="button"
                  aria-pressed={selected}
                  className="flex flex-wrap items-center gap-sm text-start hover:underline"
                  onClick={() => setSelectedExportId(item.id)}
                >
                  <span className="font-medium">{formattedDate}</span>
                  <Tag color="grey" size="small">
                    {t('sar:review.version', { version: item.version })}
                  </Tag>
                  {index === 0 ? (
                    <Tag color="purple" size="small">
                      {t('sar:review.exports.latest')}
                    </Tag>
                  ) : null}
                  {capabilities.exportChecks ? <SarXsdCheckSummary check={item.xsdCheck} /> : null}
                </button>
                <a
                  href={sarExportDownloadUrl(sar.id, item.id)}
                  download
                  aria-label={t('sar:review.exports.download_at', { date: formattedDate })}
                  className={CtaV2ClassName({ variant: 'secondary', appearance: 'link', size: 'small' })}
                >
                  <Icon icon="download" className="size-4" />
                  {t('sar:review.download')}
                </a>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  ) : null;

  const showTabs = showRecap || showDocuments;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-lg overflow-y-auto overscroll-y-contain p-md">
        {exporting ? (
          <Callout role="status" color="purple" icon="spinner" iconColor="purple" bordered className="shrink-0">
            {t('sar:export.in_progress')}
          </Callout>
        ) : null}
        {capabilities.filing ? (
          <SarFiledArtifacts
            sar={sar}
            exports={exports}
            frozenDocuments={showDocuments ? frozenDocuments : undefined}
          />
        ) : null}
        {capabilities.exportChecks && activeExport ? (
          <SarXsdCheckPanel check={activeExport.xsdCheck} onFixPath={isSarLocked(sar) ? undefined : onFixPath} />
        ) : null}
        {soon.exportChecks && activeExport ? (
          <Callout className="shrink-0" color="grey" icon="lightbulb" bordered role="status">
            {t('sar:soon.export_checks')}
          </Callout>
        ) : null}
        {capabilities.confidenceRatings && ratableSections.length > 0 ? (
          <SarConfidenceRatingsPanel sar={sar} sections={ratableSections} progress={ratingsProgress} />
        ) : null}
        {exportsQuery.isPending ? (
          <Spinner className="size-6" />
        ) : exportsQuery.isError ? (
          <p className="text-s text-red-primary">{t('common:global_error')}</p>
        ) : !activeExport ? (
          <p className="text-s text-grey-secondary">{t('sar:review.empty')}</p>
        ) : showTabs ? (
          <>
            <Tabs
              variant="pills"
              value={view}
              onValueChange={(next) => setView(toReviewView(next, { showRecap, showDocuments }))}
            >
              {showRecap ? <Tabs.Button value="report">{t('sar:review.tabs.report')}</Tabs.Button> : null}
              {showDocuments ? (
                <Tabs.Button value="documents">
                  {t('sar:review.tabs.documents')}
                  <Tabs.Count>{linkedDocumentsCount}</Tabs.Count>
                </Tabs.Button>
              ) : null}
              <Tabs.Button value="download">{t('sar:review.tabs.download')}</Tabs.Button>
            </Tabs>
            {view === 'report' && showRecap ? (
              <SarExportRecap sar={sar} selected={activeExport} />
            ) : view === 'documents' && showDocuments ? null : (
              downloadView
            )}
            {/* Kept mounted while hidden: its unsaved metadata survives a tab switch and stays in the save guard. */}
            {showDocuments ? (
              <div hidden={view !== 'documents'}>
                <SarDocumentsTab sar={sar} />
              </div>
            ) : null}
          </>
        ) : (
          downloadView
        )}
        {ratingsProgress && !ratingsProgress.complete && (canSendForReview || canFile) ? (
          <SarConfidenceBlockersCallout id={ratingsBlockerId} progress={ratingsProgress} />
        ) : null}
        {canFile && filingBlockers.length > 0 ? (
          <Callout
            role="status"
            color="orange"
            icon="lock"
            iconColor="orange"
            bordered
            align="start"
            className="shrink-0"
          >
            <ul className="flex flex-col gap-2xs">
              {filingBlockers.map((blocker) => (
                <li key={blocker}>{t(sarFilingBlockerKey[blocker])}</li>
              ))}
            </ul>
          </Callout>
        ) : null}
      </div>

      <footer className="border-grey-border flex shrink-0 flex-wrap items-center justify-between gap-sm border-t px-md py-sm">
        <Button variant="secondary" aria-keyshortcuts="Meta+ArrowLeft Control+ArrowLeft" onClick={onBack}>
          {t('sar:review.back')}
        </Button>
        <div className="flex flex-wrap items-center gap-sm">
          {soonNote ? (
            <span id={soonNoteId} className="text-xs text-grey-secondary">
              {t(soonNote)}
            </span>
          ) : null}
          {soon.validation ? (
            <Button variant="secondary" disabled aria-describedby={soonNoteId}>
              {t('sar:actions.send_for_review')}
            </Button>
          ) : null}
          {soon.filing ? (
            <Button variant="primary" disabled aria-describedby={soonNoteId}>
              {t('sar:filing.mark_as_filed')}
            </Button>
          ) : null}
          {canComplement && onComplementCreated ? (
            <SarDraftComplementAction sar={sar} onCreated={onComplementCreated} />
          ) : null}
          {canRecall ? <SarRecallAction sar={sar} /> : null}
          {canSendBack ? (
            <SarNoteAction sar={sar} action="send_back" open={sendBackOpen} onOpenChange={setSendBackOpen} />
          ) : null}
          {canSendForReview ? (
            <SarNoteAction
              sar={sar}
              action="send_for_review"
              disabled={sendBlocked}
              describedBy={ratingsBlocked ? ratingsBlockerId : undefined}
              open={sendOpen}
              onOpenChange={setSendOpen}
              primary={primary === 'send_for_review'}
            />
          ) : null}
          {canFile ? (
            <SarFileAction
              key={activeExport?.id}
              sar={sar}
              selected={activeExport}
              blocked={fileBlocked}
              describedBy={ratingsBlocked ? ratingsBlockerId : undefined}
              label={sar.status === 'in_review' ? t('sar:filing.file') : t('sar:filing.mark_as_filed')}
              open={fileOpen}
              onOpenChange={setFileOpen}
            />
          ) : null}
        </div>
      </footer>
    </div>
  );
}
