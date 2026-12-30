import { Callout } from '@app-builder/components/Callout';
import { useShortcuts } from '@app-builder/components/Shortcuts/shortcuts';
import { Spinner } from '@app-builder/components/Spinner';
import { isSarLocked, type Sar, type SarExport, sarFilingBlockers, sarFormatFamily } from '@app-builder/models/sar';
import { formatDocumentSize } from '@app-builder/models/sar-documents';
import {
  type SarBlockedExport,
  type SarExportResult,
  sarExportDownloadUrl,
  useSarExportContentQuery,
} from '@app-builder/queries/sar/exports';
import { canDraftSarComplement, sarComingSoon, useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useFormatDateTime } from '@app-builder/utils/format';
import { useEffect, useId, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, cn, Tabs, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarCollapsible } from './SarCollapsible';
import { SarDocumentsTab } from './SarDocumentsTab';
import { SarExportBlocked } from './SarExportBlockedCard';
import { SarExportRecap } from './SarExportRecap';
import { SarFileAction, SarFiledArtifacts, sarFilingBlockerKey } from './SarFiling';
import { SarDraftComplementAction } from './SarLifecycle';
import { SarDownloadLink, SarRegenerateExportCallout, useSarReviewReadiness } from './SarShared';
import { SarXsdCheckPanel, SarXsdCheckSummary } from './SarXsdCheck';

type SarReviewStepProps = {
  sar: Sar;
  onBack: () => void;
  onFixPath: (path: string) => void;
  onFixQuestion: (questionId: string) => void;
  exportBlocked: SarBlockedExport | null;
  onExportBlockedChange: (blocked: SarBlockedExport | null) => void;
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
  onFixQuestion,
  exportBlocked,
  onExportBlockedChange,
  hasCurrentSar = false,
  onComplementCreated,
  panelActionRequest = 0,
}: SarReviewStepProps) {
  const { t } = useTranslation(['sar', 'common']);
  const capabilities = useSarCapabilities();
  const showRecap = capabilities.exportRecap;
  const showDocuments = capabilities.documents;
  const {
    exportsQuery,
    documentsQuery,
    exports,
    latest,
    exporting,
    documentsInvalidated,
    linkedDocumentsCount,
    canFile,
    latestFilingBlockers,
  } = useSarReviewReadiness(sar);

  const [selectedExportId, setSelectedExportId] = useState<string | null>(null);
  const activeExport: SarExport | null =
    exports.find((item) => item.id === (selectedExportId ?? sar.filing?.exportId)) ?? latest;
  const historical = activeExport !== null && activeExport.id !== latest?.id;

  const [view, setView] = useState<ReviewView>(
    showRecap && sar.status !== 'filed' ? 'report' : showDocuments && sar.status !== 'filed' ? 'documents' : 'download',
  );
  const [fileOpen, setFileOpen] = useState(false);

  const frozenDocuments = documentsQuery.data?.documents.filter((doc) => doc.selected);
  const canComplement = Boolean(onComplementCreated) && canDraftSarComplement(sar, capabilities, hasCurrentSar);
  const soon = sarComingSoon(sar, capabilities);
  const soonNoteId = useId();

  const filingBlockers = historical
    ? sarFilingBlockers({ sar, selected: activeExport, latest, documentsInvalidated })
    : latestFilingBlockers;
  const fileBlocked = exporting || filingBlockers.length > 0;

  useShortcuts([
    {
      hotkey: 'Mod+Enter',
      action: () => setFileOpen(true),
      enabled: canFile && !fileBlocked,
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
    if (exporting || !canFile || !latest || latestFilingBlocked) return;
    setSelectedExportId(latest.id);
    setFileOpen(true);
  }, [canFile, exporting, latest, latestFilingBlocked, panelActionRequest]);

  const showTabs = showRecap || showDocuments;
  const handleExportResult = (result: SarExportResult) => {
    onExportBlockedChange(result.kind === 'blocked' ? result : null);
    if (result.kind === 'exported') setSelectedExportId(null);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Padding sits inside the scroller: on the scroller itself it would stop sticky headers short of the top. */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
        <div className="flex flex-col gap-lg p-md">
          {exporting ? (
            <Callout role="status" color="purple" icon="spinner" iconColor="purple" bordered className="shrink-0">
              {t('sar:export.in_progress')}
            </Callout>
          ) : null}
          <SarExportBlocked
            sar={sar}
            blocked={exportBlocked}
            onFixField={onFixPath}
            onFixQuestion={onFixQuestion}
            onDismiss={() => onExportBlockedChange(null)}
          />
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
          {canFile && activeExport && !fileBlocked ? (
            <Callout color="purple" icon="lightbulb" bordered align="start" className="shrink-0">
              <div className="flex flex-col gap-2xs">
                <span className="font-medium">{t('sar:review.next_steps.title')}</span>
                <ol className="list-inside list-decimal">
                  <li>{t('sar:review.next_steps.download')}</li>
                  <li>{t('sar:review.next_steps.submit', { format: sarFormatFamily(sar.formatKey).toUpperCase() })}</li>
                  <li>{t('sar:review.next_steps.file')}</li>
                </ol>
              </div>
            </Callout>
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
                    <Tabs.Button data-test="sar-review-tab-documents" value="documents">
                      {t('common:documents')}
                      <Tabs.Count>{linkedDocumentsCount ?? 0}</Tabs.Count>
                    </Tabs.Button>
                  ) : null}
                  <Tabs.Button data-test="sar-review-tab-download" value="download">
                    {t('sar:review.tabs.download')}
                  </Tabs.Button>
                </Tabs>
              ) : null}
              {view === 'report' && showRecap ? (
                <SarExportRecap sar={sar} selected={activeExport} onExportResult={handleExportResult} />
              ) : view === 'documents' && showDocuments ? null : (
                <SarDownloadView
                  sar={sar}
                  exports={exports}
                  activeExport={activeExport}
                  historical={historical}
                  documentsInvalidated={documentsInvalidated}
                  onSelectExport={setSelectedExportId}
                  onExportResult={handleExportResult}
                />
              )}
              {/* Kept mounted while hidden: its unsaved metadata survives a tab switch and stays in the save guard. */}
              {showDocuments ? (
                <div hidden={view !== 'documents'}>
                  <SarDocumentsTab sar={sar} onExportResult={handleExportResult} />
                </div>
              ) : null}
            </>
          )}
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
      </div>

      <footer className="border-grey-border flex shrink-0 flex-wrap items-center justify-between gap-sm border-t px-md py-sm">
        <Button variant="secondary" aria-keyshortcuts="Meta+ArrowLeft Control+ArrowLeft" onClick={onBack}>
          {t('sar:review.back')}
        </Button>
        <div className="flex flex-wrap items-center gap-sm">
          {soon.filing ? (
            <>
              <span id={soonNoteId} className="text-xs text-grey-secondary">
                {t('sar:soon.filing')}
              </span>
              <Button variant="primary" disabled aria-describedby={soonNoteId}>
                {t('sar:filing.mark_as_filed')}
              </Button>
            </>
          ) : null}
          {canComplement && onComplementCreated ? (
            <SarDraftComplementAction sar={sar} onCreated={onComplementCreated} />
          ) : null}
          {activeExport ? (
            <SarDownloadLink
              href={sarExportDownloadUrl(sar.id, activeExport.id)}
              ariaLabel={historical ? t('sar:review.download_version', { version: activeExport.version }) : undefined}
              variant="primary"
              appearance="stroked"
              label={t('sar:review.download')}
            />
          ) : null}
          {canFile ? (
            <SarFileAction
              key={activeExport?.id}
              sar={sar}
              selected={activeExport}
              blocked={fileBlocked}
              label={t('sar:filing.mark_as_filed')}
              open={fileOpen}
              onOpenChange={setFileOpen}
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
  onExportResult,
}: {
  sar: Sar;
  exports: SarExport[];
  activeExport: SarExport;
  historical: boolean;
  documentsInvalidated: boolean;
  onSelectExport: (id: string) => void;
  onExportResult: (result: SarExportResult) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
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
          onResult={onExportResult}
        />
      ) : null}
      {documentsInvalidated ? (
        <SarRegenerateExportCallout
          sar={sar}
          message={t('sar:documents.export_invalidated')}
          onResult={onExportResult}
        />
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
            <SarXsdCheckSummary check={activeExport.xsdCheck} />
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
                  data-test="sar-export-select"
                  data-sar-export={item.id}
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
                  <SarXsdCheckSummary check={item.xsdCheck} />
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
