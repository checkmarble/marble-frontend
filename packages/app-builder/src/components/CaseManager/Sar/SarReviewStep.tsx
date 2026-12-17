import { Callout } from '@app-builder/components/Callout';
import { useShortcuts } from '@app-builder/components/Shortcuts/shortcuts';
import { Spinner } from '@app-builder/components/Spinner';
import { isSarLocked, type Sar, type SarExport, sarFilingBlockers, sarFormatFamily } from '@app-builder/models/sar';
import { formatDocumentSize } from '@app-builder/models/sar-documents';
import { sarExportDownloadUrl, useSarExportContentQuery } from '@app-builder/queries/sar/exports';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import {
  canDraftSarComplement,
  sarComingSoon,
  sarPrimaryActionLabelKey,
  useSarCapabilities,
} from '@app-builder/services/sar-capabilities';
import { useFormatDateTime } from '@app-builder/utils/format';
import { useEffect, useId, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, cn, Tabs, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarCollapsible } from './SarCollapsible';
import { SarConfidenceBlockersCallout, SarConfidenceRatingsPanel } from './SarConfidenceRatings';
import { SarDocumentsTab } from './SarDocumentsTab';
import { SarExportRecap } from './SarExportRecap';
import { SarFileAction, SarFiledArtifacts, sarFilingBlockerKey } from './SarFiling';
import { SarDraftComplementAction, SarNoteAction, SarRecallAction } from './SarLifecycle';
import { SarDownloadLink, SarRegenerateExportCallout, useSarReviewReadiness } from './SarShared';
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
type ReviewDialog = 'file' | 'send_for_review' | 'send_back' | null;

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
  const showRecap = capabilities.exportRecap;
  const showDocuments = capabilities.documents;
  const schemaQuery = useSarSchemaQuery(sar.formatKey, { enabled: capabilities.confidenceRatings });
  const {
    exportsQuery,
    documentsQuery,
    exports,
    latest,
    exporting,
    documentsInvalidated,
    linkedDocumentsCount,
    actions: { canFile, canSendForReview, canSendBack, canRecall, primary },
    ratableSections,
    ratingsProgress,
    ratingsBlocked,
    latestFilingBlockers,
  } = useSarReviewReadiness(sar, schemaQuery.data);

  const [selectedExportId, setSelectedExportId] = useState<string | null>(null);
  const activeExport: SarExport | null =
    exports.find((item) => item.id === (selectedExportId ?? sar.filing?.exportId)) ?? latest;
  const historical = activeExport !== null && activeExport.id !== latest?.id;

  const [view, setView] = useState<ReviewView>(
    showRecap && sar.status !== 'filed' ? 'report' : showDocuments && sar.status !== 'filed' ? 'documents' : 'download',
  );
  const [openDialog, setOpenDialog] = useState<ReviewDialog>(null);

  const frozenDocuments = documentsQuery.data?.documents.filter((doc) => doc.selected);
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

  const filingBlockers = historical
    ? sarFilingBlockers({ sar, selected: activeExport, latest, documentsInvalidated })
    : latestFilingBlockers;
  const sendBlocked = exporting || ratingsBlocked;
  const fileBlocked = exporting || filingBlockers.length > 0 || ratingsBlocked;
  const primaryEnabled =
    !exporting && !ratingsBlocked && primary !== null && (primary !== 'file' || filingBlockers.length === 0);

  useShortcuts([
    {
      hotkey: 'Mod+Enter',
      action: () => setOpenDialog(primary),
      enabled: primaryEnabled,
    },
  ]);

  // The panel's readiness checks the latest export, so its File action files the latest one.
  const latestFilingBlocked = latestFilingBlockers.length > 0;
  // Each panel click is handled once, on the render that brings it: a refused or cancelled request
  // must not replay when readiness changes or Review mounts again.
  const handledPanelRequestRef = useRef(panelActionRequest);
  useEffect(() => {
    if (panelActionRequest === handledPanelRequestRef.current) return;
    handledPanelRequestRef.current = panelActionRequest;
    if (exporting || ratingsBlocked) return;
    if (primary === 'file' && latest && !latestFilingBlocked) {
      setSelectedExportId(latest.id);
      setOpenDialog('file');
    } else if (primary === 'send_for_review') {
      setOpenDialog('send_for_review');
    }
  }, [exporting, latest, latestFilingBlocked, panelActionRequest, primary, ratingsBlocked]);

  const showTabs = showRecap || showDocuments;
  const resetSelectedExport = () => setSelectedExportId(null);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-lg overflow-y-auto overscroll-y-contain p-md">
        {exporting ? (
          <Callout role="status" color="purple" icon="spinner" iconColor="purple" bordered className="shrink-0">
            {t('sar:export.in_progress')}
          </Callout>
        ) : null}
        {capabilities.manualFiling ? (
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
        ) : (
          <>
            {showTabs ? (
              <Tabs
                variant="pills"
                value={view}
                onValueChange={(next) => setView(toReviewView(next, { showRecap, showDocuments }))}
              >
                {showRecap ? <Tabs.Button value="report">{t('sar:review.tabs.report')}</Tabs.Button> : null}
                {showDocuments ? (
                  <Tabs.Button value="documents">
                    {t('common:documents')}
                    <Tabs.Count>{linkedDocumentsCount ?? 0}</Tabs.Count>
                  </Tabs.Button>
                ) : null}
                <Tabs.Button value="download">{t('sar:review.tabs.download')}</Tabs.Button>
              </Tabs>
            ) : null}
            {view === 'report' && showRecap ? (
              <SarExportRecap sar={sar} selected={activeExport} onExported={resetSelectedExport} />
            ) : view === 'documents' && showDocuments ? null : (
              <SarDownloadView
                sar={sar}
                exports={exports}
                activeExport={activeExport}
                historical={historical}
                documentsInvalidated={documentsInvalidated}
                onSelectExport={setSelectedExportId}
                onExported={resetSelectedExport}
              />
            )}
            {/* Kept mounted while hidden: its unsaved metadata survives a tab switch and stays in the save guard. */}
            {showDocuments ? (
              <div hidden={view !== 'documents'}>
                <SarDocumentsTab sar={sar} onExported={resetSelectedExport} />
              </div>
            ) : null}
          </>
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
            <SarNoteAction
              sar={sar}
              action="send_back"
              open={openDialog === 'send_back'}
              onOpenChange={(open) => setOpenDialog(open ? 'send_back' : null)}
            />
          ) : null}
          {canSendForReview ? (
            <SarNoteAction
              sar={sar}
              action="send_for_review"
              disabled={sendBlocked}
              describedBy={ratingsBlocked ? ratingsBlockerId : undefined}
              open={openDialog === 'send_for_review'}
              onOpenChange={(open) => setOpenDialog(open ? 'send_for_review' : null)}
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
              label={t(sarPrimaryActionLabelKey('file'))}
              open={openDialog === 'file'}
              onOpenChange={(open) => setOpenDialog(open ? 'file' : null)}
            />
          ) : null}
        </div>
      </footer>
    </div>
  );
}

function SarDownloadView({
  sar,
  exports,
  activeExport,
  historical,
  documentsInvalidated,
  onSelectExport,
  onExported,
}: {
  sar: Sar;
  exports: SarExport[];
  activeExport: SarExport;
  historical: boolean;
  documentsInvalidated: boolean;
  onSelectExport: (id: string) => void;
  onExported: () => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const { exportChecks } = useSarCapabilities();
  const formatDateTime = useFormatDateTime();
  const [xmlOpen, setXmlOpen] = useState(false);
  const [copiedExportId, setCopiedExportId] = useState<string | null>(null);
  const xmlCopied = copiedExportId === activeExport.id;
  const contentQuery = useSarExportContentQuery(sar.id, xmlOpen ? activeExport.id : null);
  const extraArtifacts = activeExport.artifacts.filter((artifact) => artifact.kind !== 'xml');

  useEffect(() => {
    if (!copiedExportId) return;
    const timer = setTimeout(() => setCopiedExportId(null), 2000);
    return () => clearTimeout(timer);
  }, [copiedExportId]);

  async function handleCopyXml() {
    if (!contentQuery.data) return;
    try {
      await navigator.clipboard.writeText(contentQuery.data);
      setCopiedExportId(activeExport.id);
      toast.success(t('sar:review.xml_copied'));
    } catch {
      toast.error(t('common:errors.unknown'));
    }
  }

  return (
    <>
      {activeExport.version < sar.version ? (
        <SarRegenerateExportCallout
          sar={sar}
          message={t('sar:review.outdated', { exported: activeExport.version, current: sar.version })}
          onExported={onExported}
        />
      ) : null}
      {documentsInvalidated ? (
        <SarRegenerateExportCallout sar={sar} message={t('sar:documents.export_invalidated')} onExported={onExported} />
      ) : null}
      <SarCollapsible
        variant="default"
        sticky
        as="section"
        ariaLabel={t('sar:review.xml_section')}
        open={xmlOpen}
        onOpenChange={setXmlOpen}
        title={t('sar:review.xml_title', { format: sarFormatFamily(sar.formatKey).toUpperCase() })}
        headerMeta={
          <>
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
            {exportChecks ? <SarXsdCheckSummary check={activeExport.xsdCheck} /> : null}
          </>
        }
        headerActions={
          <div className="flex flex-wrap items-center gap-xs" onClick={(event) => event.stopPropagation()}>
            {xmlOpen ? (
              <Button
                variant="secondary"
                size="small"
                disabled={!contentQuery.data}
                onClick={() => void handleCopyXml()}
              >
                <Icon icon={xmlCopied ? 'tick' : 'copy'} className="size-4" aria-hidden />
                {t(xmlCopied ? 'sar:review.xml_copied' : 'sar:review.xml_copy')}
              </Button>
            ) : null}
            <SarDownloadLink
              href={sarExportDownloadUrl(sar.id, activeExport.id)}
              ariaLabel={historical ? t('sar:review.download_version', { version: activeExport.version }) : undefined}
              variant="primary"
              appearance="filled"
              label={t('sar:review.download')}
            />
          </div>
        }
      >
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
      </SarCollapsible>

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
                    <SarDownloadLink href={artifact.downloadPath} label={t('sar:documents.download')} />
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
                  onClick={() => onSelectExport(item.id)}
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
                  {exportChecks ? <SarXsdCheckSummary check={item.xsdCheck} /> : null}
                </button>
                <SarDownloadLink
                  href={sarExportDownloadUrl(sar.id, item.id)}
                  ariaLabel={t('sar:review.exports.download_at', { date: formattedDate })}
                  label={t('sar:review.download')}
                />
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
