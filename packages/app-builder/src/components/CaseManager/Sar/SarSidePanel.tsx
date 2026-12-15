import { CaseStatusBadgeV2 } from '@app-builder/components/Cases/CaseStatus';
import { IngestedObjectDetailModal } from '@app-builder/components/Data/IngestedObjectDetailModal';
import { DockableSidePanel } from '@app-builder/components/DockableSidePanel';
import { Spinner } from '@app-builder/components/Spinner';
import { type CaseClient, type CaseDetail } from '@app-builder/models/cases';
import { type DataModel, getObjectName } from '@app-builder/models/data-model';
import {
  isSarLocked,
  type Sar,
  type SarObjectRef,
  type SarQuestion,
  type SarStep,
  sarFilingBlockers,
} from '@app-builder/models/sar';
import {
  isSarDraftReadOnly,
  sarConfidenceSummary,
  sarFieldAtPath,
  sarPathLabel,
  sarQuestionAnswerablePaths,
  sarRefSelectOptions,
} from '@app-builder/models/sar-draft';
import {
  actingConfidenceRatingRole,
  sarConfidenceRatingsProgress,
  sarRatableSections,
} from '@app-builder/models/sar-ratings';
import { type SarSchema } from '@app-builder/models/sar-schema';
import { useSarDocumentsQuery } from '@app-builder/queries/sar/documents';
import {
  useAnswerSarQuestionMutation,
  useChooseSarQuestionOptionMutation,
  useDismissSarQuestionMutation,
  useSarQuestionsQuery,
} from '@app-builder/queries/sar/draft';
import { useSarExportsQuery } from '@app-builder/queries/sar/exports';
import { sarRefusalMessageKey } from '@app-builder/queries/sar/sar-write';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { useSarSelectionQuery } from '@app-builder/queries/sar/selection';
import { canDraftSarComplement, sarReviewActions, useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useFormatDateTime } from '@app-builder/utils/format';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { useIsMutating } from '@tanstack/react-query';
import { isRedirect, Link } from '@tanstack/react-router';
import { type ReactNode, useEffect, useId, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, cn, Input, Tabs, Tag, TextArea, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import {
  AnswerUndoBanner,
  DraftBriefingCard,
  FieldFocusCard,
  InputsReadyCard,
  IssuesTriageCard,
  type SarLastAnswerUndo,
  WorkingJobCard,
} from './SarAgentCards';
import { SAR_CHAT_INPUT_ID, SarAgentChat, SarCitations } from './SarAgentChat';
import { SarAuditTrailTab, SarFoldedSteps } from './SarAuditTrail';
import { ExpandableText, truncateAtWordBoundary } from './SarExpandableText';
import { SarFieldInput } from './SarFieldInput';
import { SarDraftComplementAction, useFormatSarDate } from './SarLifecycle';
import { PrefillCard } from './SarPrefillCard';
import {
  buildQuestionAnswerUndo,
  buildQuestionOptionUndo,
  isUndoStale,
  questionOptionDestructiveness,
} from './sarAgentUndo';

export type SarSidePanelTab = 'questions' | 'case' | 'audit';

function sarQuestionDomId(questionId: string): string {
  return `sar-question-${questionId}`;
}

function questionPriority(question: SarQuestion): number {
  if (question.blocking) return 0;
  if (question.severity === 'major') return 1;
  if (question.severity === 'minor') return 3;
  return 2;
}

type SarSidePanelProps = {
  sar: Sar;
  step: SarStep;
  activeJobId: string | null;
  tab: SarSidePanelTab;
  onTabChange: (tab: SarSidePanelTab) => void;
  onClose: () => void;
  onJumpToField: (path: string) => void;
  onJumpToObject: (object: SarObjectRef) => void;
  focusedFieldPath: string | null;
  onClearFocusedField: () => void;
  focusedQuestion: { id: string; nonce: number } | null;
  onFocusedQuestionHandled: () => void;
  canEditFormatParameters: boolean;
  caseDetail?: CaseDetail;
  caseClients?: CaseClient[];
  dataModel: DataModel;
  onTriggerReviewAction?: () => void;
  hasCurrentSar?: boolean;
  onComplementCreated?: (created: Sar) => void;
};

const PANEL_TAB_BUTTON_CLASS = 'h-6 rounded-md px-sm text-xs';

export function SarSidePanel({
  sar,
  step,
  activeJobId,
  tab,
  onTabChange,
  onClose,
  onJumpToField,
  onJumpToObject,
  focusedFieldPath,
  onClearFocusedField,
  focusedQuestion,
  onFocusedQuestionHandled,
  canEditFormatParameters,
  caseDetail,
  caseClients,
  dataModel,
  onTriggerReviewAction,
  hasCurrentSar = false,
  onComplementCreated,
}: SarSidePanelProps) {
  const { t } = useTranslation(['sar']);
  const capabilities = useSarCapabilities();
  const tabsId = useId();
  const questionsQuery = useSarQuestionsQuery(sar);
  const schemaQuery = useSarSchemaQuery(sar.formatKey);
  const questionsEnabled = sar.generation !== null || (capabilities.prefill && sar.prefill !== null);
  const openQuestions = (questionsQuery.data ?? []).filter((question) => question.status === 'open');
  const [auditStep, setAuditStep] = useState<SarStep | null>(null);
  const shownTab = tab === 'audit' && !capabilities.auditTrail ? 'questions' : tab;
  const [guided, setGuided] = useState(true);
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [lastAnswerUndo, setLastAnswerUndo] = useState<SarLastAnswerUndo | null>(null);

  useEffect(() => {
    if (lastAnswerUndo && isUndoStale(sar, lastAnswerUndo)) {
      setLastAnswerUndo(null);
    }
  }, [sar, lastAnswerUndo]);

  useEffect(() => {
    if (!focusedQuestion || tab !== 'questions') return;
    const target = openQuestions.find((question) => question.id === focusedQuestion.id);
    if (!target) {
      if (!questionsQuery.isPending && !questionsQuery.isFetching) onFocusedQuestionHandled();
      return;
    }
    const element = document.getElementById(sarQuestionDomId(focusedQuestion.id));
    if (!element) {
      if (activeQuestionId !== target.id) setActiveQuestionId(target.id);
      return;
    }
    if (activeQuestionId !== target.id) setActiveQuestionId(target.id);
    setHighlightedId(focusedQuestion.id);
    element.scrollIntoView({ block: 'center', behavior: 'smooth' });
    (element.querySelector<HTMLElement>('button, input, select') ?? element).focus();
    onFocusedQuestionHandled();
  }, [
    focusedQuestion,
    tab,
    openQuestions,
    questionsQuery.isPending,
    questionsQuery.isFetching,
    activeQuestionId,
    onFocusedQuestionHandled,
  ]);

  return (
    <DockableSidePanel
      placement="sar"
      padding="none"
      aria-label={t('sar:panel.label')}
      headerClassName="flex items-center justify-between gap-xs p-sm"
      header={
        <>
          <Tabs
            id={tabsId}
            variant="pills"
            value={shownTab}
            onValueChange={(next) => {
              if (next === 'audit') setAuditStep(null);
              onTabChange(next === 'case' || next === 'audit' ? next : 'questions');
            }}
          >
            <Tabs.Button value="case" className={PANEL_TAB_BUTTON_CLASS}>
              {t('sar:panel.tabs.case')}
            </Tabs.Button>
            <Tabs.Button value="questions" className={PANEL_TAB_BUTTON_CLASS}>
              {t('sar:panel.tabs.case_agent')}
              {openQuestions.length > 0 ? <Tabs.Count>{openQuestions.length}</Tabs.Count> : null}
            </Tabs.Button>
            {capabilities.auditTrail ? (
              <Tabs.Button value="audit" className={PANEL_TAB_BUTTON_CLASS}>
                {t('sar:panel.tabs.audit_trail')}
              </Tabs.Button>
            ) : null}
          </Tabs>
          <Button
            variant="secondary"
            appearance="link"
            mode="icon"
            size="small"
            className="rounded-md text-grey-secondary hover:bg-grey-background hover:text-grey-primary"
            aria-label={t('sar:panel.hide')}
            aria-expanded
            title={t('sar:panel.hide')}
            onClick={onClose}
          >
            <Icon icon="left-panel-close" className="size-4 -scale-x-100" aria-hidden />
          </Button>
        </>
      }
    >
      <Tabs.Panel
        tabsId={tabsId}
        value={shownTab}
        className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-y-contain p-3"
      >
        {shownTab === 'audit' ? (
          <SarAuditTrailTab
            key={auditStep ?? 'all'}
            sar={sar}
            schema={schemaQuery.data}
            initialStep={auditStep}
            onJumpToField={onJumpToField}
          />
        ) : shownTab === 'questions' ? (
          <CaseAgentTab
            sar={sar}
            step={step}
            activeJobId={activeJobId}
            questions={openQuestions}
            questionsEnabled={questionsEnabled}
            isPending={questionsEnabled && questionsQuery.isPending}
            isError={questionsQuery.isError}
            guided={guided}
            onGuidedChange={setGuided}
            activeQuestionId={activeQuestionId}
            onActiveQuestionChange={setActiveQuestionId}
            highlightedId={highlightedId}
            lastAnswerUndo={lastAnswerUndo}
            onLastAnswerUndoChange={setLastAnswerUndo}
            focusedFieldPath={focusedFieldPath}
            onClearFocusedField={onClearFocusedField}
            canEditFormatParameters={canEditFormatParameters}
            dataModel={dataModel}
            caseClients={caseClients}
            onJumpToField={onJumpToField}
            onJumpToObject={onJumpToObject}
            onTriggerReviewAction={onTriggerReviewAction}
            hasCurrentSar={hasCurrentSar}
            onComplementCreated={onComplementCreated}
            onShowStep={(step) => {
              setAuditStep(step);
              onTabChange('audit');
            }}
          />
        ) : (
          <CaseTab caseDetail={caseDetail} caseClients={caseClients} dataModel={dataModel} />
        )}
      </Tabs.Panel>
    </DockableSidePanel>
  );
}

function CaseAgentTab({
  sar,
  step,
  activeJobId,
  questions,
  isPending,
  isError,
  guided,
  onGuidedChange,
  activeQuestionId,
  onActiveQuestionChange,
  highlightedId,
  lastAnswerUndo,
  onLastAnswerUndoChange,
  focusedFieldPath,
  onClearFocusedField,
  canEditFormatParameters,
  dataModel,
  caseClients,
  onJumpToField,
  onJumpToObject,
  onTriggerReviewAction,
  questionsEnabled,
  hasCurrentSar,
  onComplementCreated,
  onShowStep,
}: {
  sar: Sar;
  step: SarStep;
  activeJobId: string | null;
  questions: SarQuestion[];
  questionsEnabled: boolean;
  hasCurrentSar: boolean;
  onComplementCreated?: (created: Sar) => void;
  onShowStep: (step: SarStep) => void;
  isPending: boolean;
  isError: boolean;
  guided: boolean;
  onGuidedChange: (guided: boolean) => void;
  activeQuestionId: string | null;
  onActiveQuestionChange: (questionId: string | null) => void;
  highlightedId: string | null;
  lastAnswerUndo: SarLastAnswerUndo | null;
  onLastAnswerUndoChange: (undo: SarLastAnswerUndo | null) => void;
  focusedFieldPath: string | null;
  onClearFocusedField: () => void;
  canEditFormatParameters: boolean;
  dataModel: DataModel;
  caseClients?: CaseClient[];
  onJumpToField: (path: string) => void;
  onJumpToObject: (object: SarObjectRef) => void;
  onTriggerReviewAction?: () => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const capabilities = useSarCapabilities();
  const schemaQuery = useSarSchemaQuery(sar.formatKey);
  const selectionQuery = useSarSelectionQuery(sar.id);
  const [previewed, setPreviewed] = useState<SarObjectRef | null>(null);
  const [chatUnscopedPath, setChatUnscopedPath] = useState<string | null>(null);
  const tableNames = dataModel.map((table) => table.name);
  const knownObjects = collectKnownObjects(sar, selectionQuery.data, caseClients);
  const beforeDraft = sar.generation === null;

  const orderedQuestions = [...questions].sort((a, b) => questionPriority(a) - questionPriority(b));
  const activeQuestion =
    (activeQuestionId ? orderedQuestions.find((question) => question.id === activeQuestionId) : undefined) ??
    orderedQuestions[0];
  const activeIndex = activeQuestion ? orderedQuestions.findIndex((question) => question.id === activeQuestion.id) : 0;
  const visibleQuestions = guided && activeQuestion ? [activeQuestion] : orderedQuestions;
  const hasOpenQuestions = orderedQuestions.length > 0;

  const guideToQuestionField = (question: SarQuestion | undefined) => {
    if (step === 'draft' && question?.paths[0]) {
      onJumpToField(question.paths[0]);
    } else if (step === 'inputs' && question?.objects?.[0]) {
      onJumpToObject(question.objects[0]);
    }
  };

  const handleToggleGuided = () => {
    if (guided) {
      onGuidedChange(false);
      return;
    }
    const target = activeQuestion ?? orderedQuestions[0];
    onGuidedChange(true);
    if (target) {
      onActiveQuestionChange(target.id);
      guideToQuestionField(target);
    }
  };

  const handleSelectQuestion = (nextId: string) => {
    onActiveQuestionChange(nextId);
    const next = orderedQuestions.find((question) => question.id === nextId);
    guideToQuestionField(next);
  };

  const handleSkipQuestion = () => {
    if (orderedQuestions.length <= 1) return;
    const next = orderedQuestions[(activeIndex + 1) % orderedQuestions.length];
    if (!next) return;
    onActiveQuestionChange(next.id);
    guideToQuestionField(next);
  };

  const handleQuestionResolved = (resolvedId: string) => {
    const currentIdx = orderedQuestions.findIndex((question) => question.id === resolvedId);
    const remaining = orderedQuestions.filter((question) => question.id !== resolvedId);
    const next = remaining[currentIdx] ?? remaining[0];
    onActiveQuestionChange(next?.id ?? null);
    if (guided) guideToQuestionField(next);
  };

  return (
    <>
      {capabilities.auditTrail ? <SarFoldedSteps sar={sar} step={step} onShow={onShowStep} /> : null}
      {activeJobId ? <WorkingJobCard sar={sar} schema={schemaQuery.data} jobId={activeJobId} /> : null}
      {beforeDraft && capabilities.prefill ? (
        <PrefillCard sar={sar} questions={questions} onJumpToObject={onJumpToObject} />
      ) : null}
      {beforeDraft ? <InputsReadyCard canEditFormatParameters={canEditFormatParameters} /> : null}
      {lastAnswerUndo ? (
        <AnswerUndoBanner
          sar={sar}
          undo={lastAnswerUndo}
          onDone={() => onLastAnswerUndoChange(null)}
          onShowSaved={sar.generation !== null ? onJumpToField : undefined}
        />
      ) : null}

      {!questionsEnabled ? (
        beforeDraft && !capabilities.prefill ? (
          <p className="text-xs text-grey-secondary">{t('sar:panel.questions.before_draft')}</p>
        ) : null
      ) : isPending ? (
        <Spinner className="size-5" />
      ) : isError ? (
        <p className="text-xs text-red-primary">{t('common:global_error')}</p>
      ) : !hasOpenQuestions ? (
        <p className="text-xs text-grey-secondary">{t('sar:panel.questions.empty')}</p>
      ) : (
        <Card color="purple" className="flex flex-col gap-sm p-2.5">
          <div className="flex flex-col gap-2xs">
            <div className="flex items-center justify-between gap-xs">
              <div className="flex min-w-0 items-center gap-xs text-xs font-medium text-purple-primary">
                <Icon icon="ai-stars" className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">
                  {guided && activeQuestion
                    ? t(
                        activeQuestion.blocking
                          ? 'sar:panel.agent.guided.next_up_blocking'
                          : 'sar:panel.agent.guided.next_up',
                        {
                          current: activeIndex + 1,
                          total: orderedQuestions.length,
                        },
                      )
                    : t('sar:panel.questions.heading', { count: orderedQuestions.length })}
                </span>
              </div>
              {orderedQuestions.length > 1 ? (
                <Button
                  variant="primary"
                  appearance="link"
                  size="small"
                  className="shrink-0"
                  onClick={handleToggleGuided}
                >
                  {guided
                    ? t('sar:panel.agent.guided.show_all')
                    : t('sar:panel.agent.guided.start', { count: orderedQuestions.length })}
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-grey-secondary">{t('sar:panel.questions.human_values_hint')}</p>
            {guided && orderedQuestions.length > 1 && activeQuestion ? (
              <select
                aria-label={t('sar:panel.agent.guided.jump_to_question')}
                value={activeQuestion.id}
                onChange={(event) => handleSelectQuestion(event.target.value)}
                className="border-grey-border bg-surface-card text-grey-primary mt-1 h-7 w-full rounded-md border px-2 text-xs outline-none focus:border-purple-primary"
              >
                {orderedQuestions.map((question, index) => (
                  <option key={question.id} value={question.id}>
                    {`${index + 1}. ${question.blocking ? `[${t('sar:draft.question.blocking')}] ` : ''}${truncateAtWordBoundary(question.text, 70)}`}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          <div className="flex flex-col gap-sm">
            {visibleQuestions.map((question) => (
              <PanelQuestionCard
                key={question.id}
                sar={sar}
                schema={schemaQuery.data}
                question={question}
                tableNames={tableNames}
                knownObjects={knownObjects}
                highlighted={highlightedId === question.id}
                onAnswered={(undo) => {
                  onLastAnswerUndoChange(undo);
                  handleQuestionResolved(question.id);
                }}
                onDismissed={() => handleQuestionResolved(question.id)}
                onSkip={guided && orderedQuestions.length > 1 ? handleSkipQuestion : undefined}
                onJumpToField={onJumpToField}
                onJumpToObject={onJumpToObject}
              />
            ))}
          </div>
        </Card>
      )}

      {step === 'draft' && focusedFieldPath ? (
        <FieldFocusCard
          sar={sar}
          schema={schemaQuery.data}
          path={focusedFieldPath}
          onClose={onClearFocusedField}
          onPreviewObject={setPreviewed}
          onAskAbout={
            capabilities.chat
              ? () => {
                  setChatUnscopedPath(null);
                  document.getElementById(SAR_CHAT_INPUT_ID)?.focus();
                }
              : undefined
          }
        />
      ) : null}

      {step === 'draft' && !activeJobId ? (
        <DraftBriefingCard
          sar={sar}
          schema={schemaQuery.data}
          defaultOpen={!hasOpenQuestions}
          onJumpToField={onJumpToField}
        />
      ) : null}

      {step === 'draft' ? (
        <IssuesTriageCard
          sar={sar}
          schema={schemaQuery.data}
          defaultOpen={!hasOpenQuestions}
          onJumpToField={onJumpToField}
        />
      ) : null}

      {step === 'review' && (capabilities.confidenceRatings || capabilities.lifecycle) ? (
        <ReviewReadinessPanelCard sar={sar} schema={schemaQuery.data} onTriggerReviewAction={onTriggerReviewAction} />
      ) : null}

      {step === 'review' ? (
        <FiledFollowUpCard sar={sar} hasCurrentSar={hasCurrentSar} onComplementCreated={onComplementCreated} />
      ) : null}

      {capabilities.chat ? (
        <SarAgentChat
          sar={sar}
          schema={schemaQuery.data}
          step={step}
          focusedFieldPath={focusedFieldPath}
          unscopedPath={chatUnscopedPath}
          onUnscopedPathChange={setChatUnscopedPath}
          onJumpToField={onJumpToField}
          onJumpToObject={onJumpToObject}
        />
      ) : null}

      {previewed ? (
        <IngestedObjectDetailModal
          tableName={previewed.table}
          objectId={previewed.objectId}
          onClose={() => setPreviewed(null)}
        />
      ) : null}
    </>
  );
}

/**
 * Figma A11 · Before sending: the actual checks, attachments and Human values, when known, and the footer's action
 * behind the same send, filing and rating gates.
 */
function ReviewReadinessPanelCard({
  sar,
  schema,
  onTriggerReviewAction,
}: {
  sar: Sar;
  schema: SarSchema | undefined;
  onTriggerReviewAction?: () => void;
}) {
  const { t } = useTranslation(['sar']);
  const capabilities = useSarCapabilities();
  const reasonId = useId();
  const documentsQuery = useSarDocumentsQuery(sar.id, { enabled: capabilities.documents });
  const exportsQuery = useSarExportsQuery(sar.id);
  const exporting = useIsMutating({ mutationKey: ['sar', 'create-export', sar.id] }) > 0;
  const { primary } = sarReviewActions(sar, capabilities);

  const sections = capabilities.confidenceRatings ? sarRatableSections(sar, schema) : [];
  const role = capabilities.confidenceRatings ? actingConfidenceRatingRole(sar, capabilities) : null;
  const progress =
    role && sections.length > 0
      ? sarConfidenceRatingsProgress({ sections, ratings: sar.confidenceRatings, role })
      : null;
  if (isSarLocked(sar) && !progress) return null;

  const exports = exportsQuery.data ?? [];
  const latest = exports[0] ?? null;
  const filingBlockers = sarFilingBlockers({
    sar,
    selected: latest,
    latest,
    documentsInvalidated: documentsQuery.data?.exportInvalidated ?? false,
  });
  const ratingsBlocked = Boolean(progress && !progress.complete);
  const actionBlocked = exporting || ratingsBlocked || (primary === 'file' && filingBlockers.length > 0);
  const linkedCount = documentsQuery.data?.documents.filter((doc) => doc.selected).length ?? sar.linkedDocumentsCount;
  const blockingCount = sar.issues.filter((issue) => issue.severity === 'blocking').length;
  const warningCount = sar.issues.filter(
    (issue) => issue.severity === 'warning' && !(capabilities.warningTriage && issue.ignored),
  ).length;
  const { humanCount } = sarConfidenceSummary(sar);
  const xsdCheck = latest && latest.version === sar.version ? latest.xsdCheck : null;
  const actionLabel =
    primary === 'file'
      ? sar.status === 'in_review'
        ? t('sar:filing.file')
        : t('sar:filing.mark_as_filed')
      : primary === 'send_for_review'
        ? t('sar:actions.send_for_review')
        : null;

  return (
    <Card
      as="section"
      color="purple"
      aria-label={t('sar:panel.review.title')}
      className="flex flex-col gap-sm p-2.5 text-xs"
    >
      <div className="flex items-center justify-between gap-xs">
        <span className="text-2xs text-purple-primary font-semibold uppercase">{t('sar:panel.review.title')}</span>
        {progress ? (
          <Tag color={progress.complete ? 'green' : 'orange'} size="xs">
            {t('sar:ratings.progress', { rated: progress.rated, total: progress.total })}
          </Tag>
        ) : null}
      </div>
      <ul aria-label={t('sar:panel.review.checks')} className="flex flex-col gap-1 text-grey-primary">
        {xsdCheck ? (
          <li className="flex items-center gap-xs">
            <Icon
              icon={xsdCheck.status === 'failed' ? 'cross' : 'tick'}
              className={cn(
                'size-3.5 shrink-0',
                xsdCheck.status === 'failed' ? 'text-red-primary' : 'text-green-primary',
              )}
              aria-hidden
            />
            {xsdCheck.status === 'failed'
              ? t('sar:panel.review.xsd_failed', { count: xsdCheck.errors.length })
              : t('sar:panel.review.xsd_passed')}
          </li>
        ) : null}
        <li className="flex items-center gap-xs">
          <Icon
            icon={blockingCount > 0 ? 'cross' : 'tick'}
            className={cn('size-3.5 shrink-0', blockingCount > 0 ? 'text-red-primary' : 'text-green-primary')}
            aria-hidden
          />
          {t('sar:panel.review.blocking', { count: blockingCount })}
          {warningCount > 0 ? (
            <span className="text-grey-secondary">· {t('sar:panel.review.warnings', { count: warningCount })}</span>
          ) : null}
        </li>
        {capabilities.documents && linkedCount !== null && linkedCount !== undefined ? (
          <li className="text-grey-secondary">{t('sar:documents.linked_count', { count: linkedCount })}</li>
        ) : null}
        <li className="text-grey-secondary">{t('sar:panel.review.human_values', { count: humanCount })}</li>
      </ul>
      {ratingsBlocked && progress ? (
        <p id={reasonId} className="text-orange-primary">
          {t('sar:ratings.blocked_summary', { rated: progress.rated, total: progress.total })}
        </p>
      ) : null}
      {actionLabel && onTriggerReviewAction && capabilities.confidenceRatings ? (
        <Button
          variant="primary"
          size="small"
          className="self-start"
          disabled={actionBlocked}
          aria-describedby={ratingsBlocked ? reasonId : undefined}
          onClick={onTriggerReviewAction}
        >
          {actionLabel}
        </Button>
      ) : null}
    </Card>
  );
}

/**
 * Figma A12 · After filing: the receipt, the case, and the permitted Complement. A timeline event, a package download
 * or a reminder shows only when the backend recorded it.
 */
function FiledFollowUpCard({
  sar,
  hasCurrentSar,
  onComplementCreated,
}: {
  sar: Sar;
  hasCurrentSar: boolean;
  onComplementCreated?: (created: Sar) => void;
}) {
  const { t } = useTranslation(['sar']);
  const capabilities = useSarCapabilities();
  const formatDateTime = useFormatDateTime();
  const formatSarDate = useFormatSarDate();
  const filing = sar.filing;
  if (!capabilities.lifecycle || sar.status !== 'filed' || !filing) return null;
  const canComplement = Boolean(onComplementCreated) && canDraftSarComplement(sar, capabilities, hasCurrentSar);

  return (
    <Card as="section" aria-label={t('sar:panel.filed.title')} className="flex flex-col gap-sm p-2.5 text-xs">
      <span className="text-2xs text-green-primary font-semibold uppercase">{t('sar:panel.filed.title')}</span>
      <ul className="flex flex-col gap-1 text-grey-primary">
        <li>
          {t('sar:panel.filed.receipt', { receipt: filing.receiptReference, date: formatSarDate(filing.filedAt) })}
        </li>
        {filing.caseEventId ? <li>{t('sar:panel.filed.timeline')}</li> : null}
        {filing.packageDownloadedAt ? (
          <li>
            {t('sar:panel.filed.package_downloaded', {
              date: formatDateTime(filing.packageDownloadedAt, { dateStyle: 'medium', timeStyle: 'short' }),
            })}
          </li>
        ) : null}
        {filing.reminderAt ? (
          <li>{t('sar:panel.filed.reminder', { date: formatSarDate(filing.reminderAt) })}</li>
        ) : null}
      </ul>
      <Link
        to="/cases/s/$caseId/principal"
        params={{ caseId: fromUUIDtoSUUID(sar.caseId) }}
        className="text-xs text-purple-primary self-start hover:underline"
      >
        {t('sar:panel.case.open_case')}
      </Link>
      {canComplement && onComplementCreated ? (
        <SarDraftComplementAction sar={sar} onCreated={onComplementCreated} />
      ) : null}
    </Card>
  );
}

type QuestionTextPart = { kind: 'text'; text: string } | { kind: 'object'; text: string; ref: SarObjectRef };

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function collectKnownObjects(
  sar: Sar,
  selection: readonly SarObjectRef[] | undefined,
  caseClients: readonly CaseClient[] | undefined,
): ReadonlyMap<string, SarObjectRef> {
  const map = new Map<string, SarObjectRef>();
  const register = (ref: SarObjectRef) => {
    // Skip very short or small plain numbers so counts in prose never turn into object links.
    if (ref.objectId.length < 3 || /^\d{1,3}$/.test(ref.objectId)) return;
    if (!map.has(ref.objectId)) map.set(ref.objectId, ref);
  };
  for (const sources of Object.values(sar.itemSources)) {
    for (const ref of sources) register(ref);
  }
  for (const value of Object.values(sar.values)) {
    for (const source of value.sources) register(source);
  }
  for (const selected of selection ?? []) register({ table: selected.table, objectId: selected.objectId });
  for (const client of caseClients ?? []) {
    if (client.objectId) register({ table: client.tableName, objectId: client.objectId });
  }
  return map;
}

function splitQuestionObjectRefs(
  text: string,
  tableNames: readonly string[],
  knownObjects: ReadonlyMap<string, SarObjectRef>,
): QuestionTextPart[] {
  const branches: string[] = [];
  if (tableNames.length > 0) {
    const tables = [...tableNames].sort((a, b) => b.length - a.length).map(escapeRegExp);
    branches.push(`(${tables.join('|')})/([A-Za-z0-9._:-]+)`);
  }
  if (knownObjects.size > 0) {
    const ids = [...knownObjects.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp);
    branches.push(`(${ids.join('|')})`);
  }
  if (branches.length === 0) return [{ kind: 'text', text }];

  const pattern = new RegExp(`(?<![\\w/-])(?:${branches.join('|')})(?![\\w/-])`, 'g');
  const parts: QuestionTextPart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index;
    if (start === undefined) continue;
    const table = tableNames.length > 0 ? match[1] : undefined;
    const rawId = tableNames.length > 0 ? match[2] : undefined;
    const bareId = tableNames.length > 0 ? match[3] : match[1];

    let ref: SarObjectRef | undefined;
    let matchedText = '';
    if (table && rawId) {
      const objectId = rawId.replace(/[.,;:]+$/, '');
      if (!objectId) continue;
      ref = { table, objectId };
      matchedText = `${table}/${objectId}`;
    } else if (bareId) {
      ref = knownObjects.get(bareId);
      matchedText = bareId;
    }
    if (!ref || !matchedText) continue;

    if (start > cursor) parts.push({ kind: 'text', text: text.slice(cursor, start) });
    parts.push({ kind: 'object', text: matchedText, ref });
    cursor = start + matchedText.length;
  }
  if (cursor < text.length) parts.push({ kind: 'text', text: text.slice(cursor) });
  return parts;
}

function isLiveSarItem(sar: Sar, itemPath: string): boolean {
  const match = /^(.+)\[([^\]]+)\]$/.exec(itemPath);
  if (!match) return false;
  const [, container, key] = match;
  return Boolean(container && key && sar.items[container]?.includes(key));
}

function findItemPathForObject(sar: Sar, ref: SarObjectRef): string | null {
  const matches = Object.entries(sar.itemSources)
    .filter(
      ([itemPath, sources]) =>
        sources[0]?.table === ref.table && sources[0]?.objectId === ref.objectId && isLiveSarItem(sar, itemPath),
    )
    .map(([itemPath]) => itemPath)
    .sort((a, b) => a.split('[').length - b.split('[').length);
  return matches[0] ?? null;
}

const LONG_QUESTION_LIMIT = 180;

function PanelQuestionCard({
  sar,
  schema,
  question,
  tableNames,
  knownObjects,
  highlighted,
  onAnswered,
  onDismissed,
  onSkip,
  onJumpToField,
  onJumpToObject,
}: {
  sar: Sar;
  schema: SarSchema | undefined;
  question: SarQuestion;
  tableNames: readonly string[];
  knownObjects: ReadonlyMap<string, SarObjectRef>;
  highlighted: boolean;
  onAnswered: (undo: SarLastAnswerUndo) => void;
  onDismissed: () => void;
  onSkip?: () => void;
  onJumpToField: (path: string) => void;
  onJumpToObject: (object: SarObjectRef) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const { warningTriage } = useSarCapabilities();
  const readOnly = isSarDraftReadOnly(sar);
  const chooseOption = useChooseSarQuestionOptionMutation(sar);
  const answerQuestion = useAnswerSarQuestionMutation(sar);
  const dismissQuestion = useDismissSarQuestionMutation(sar);
  const answerablePaths = sarQuestionAnswerablePaths(schema, question.paths);
  const [answer, setAnswer] = useState('');
  const [selectedPath, setSelectedPath] = useState<string | undefined>(answerablePaths[0]);
  const [dismissError, setDismissError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [keepReason, setKeepReason] = useState<string | null>(null);
  const humanPaths = question.paths.filter((path) => sar.values[path]?.humanValue);
  const canKeepWithReason =
    warningTriage && question.kind === 'review_finding' && !question.blocking && humanPaths.length > 0;
  const humanLabelReplacedBy = (option: SarQuestion['options'][number]): string | null => {
    const fill = option.fills?.find((f) => {
      const current = sar.values[f.path];
      return current?.humanValue && current.value !== f.value;
    });
    return fill ? (schema ? sarPathLabel(schema, sar, fill.path) : fill.path) : null;
  };
  const busy = readOnly || chooseOption.isPending || answerQuestion.isPending || dismissQuestion.isPending;
  const targetPath = selectedPath && answerablePaths.includes(selectedPath) ? selectedPath : answerablePaths[0];
  const targetField = targetPath ? sarFieldAtPath(schema, targetPath) : null;
  const isLong = question.text.length > LONG_QUESTION_LIMIT;
  const shownText = isLong && !expanded ? truncateAtWordBoundary(question.text, LONG_QUESTION_LIMIT) : question.text;

  const failed = () => {
    toast.error(t('common:errors.unknown'));
  };

  async function handleChoose(optionIndex: number) {
    setDismissError(null);
    let updated: Sar | null;
    let sarBefore = sar;
    try {
      updated = await chooseOption.mutateAsync({
        questionId: question.id,
        optionIndex,
        onSend: (current) => {
          sarBefore = current;
        },
      });
    } catch (error) {
      if (isRedirect(error)) throw error;
      failed();
      return;
    }
    if (!updated) return;
    onAnswered(
      buildQuestionOptionUndo({
        sarBefore,
        sarAfter: updated,
        schema,
        question,
        optionIndex,
      }),
    );
  }

  async function handleAnswer(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = answer.trim();
    if (!trimmed || !targetPath) return;
    setDismissError(null);
    let updated: Sar | null;
    let sarBefore = sar;
    try {
      updated = await answerQuestion.mutateAsync({
        questionId: question.id,
        value: trimmed,
        path: targetPath,
        onSend: (current) => {
          sarBefore = current;
        },
      });
    } catch (error) {
      if (isRedirect(error)) throw error;
      failed();
      return;
    }
    if (updated) {
      setAnswer('');
      onAnswered(
        buildQuestionAnswerUndo({
          sarBefore,
          sarAfter: updated,
          schema,
          questionId: question.id,
          targetPath,
          answer: trimmed,
        }),
      );
    }
  }

  async function handleDismiss(reason?: string) {
    setDismissError(null);
    try {
      const result = await dismissQuestion.mutateAsync(reason ? { questionId: question.id, reason } : question.id);
      if (result.ok) {
        setKeepReason(null);
        onDismissed();
        return;
      }
      if (result.refusal) {
        const message =
          result.refusal.error === 'sar_question_blocking' ||
          (question.blocking && result.refusal.error === 'sar_invalid_request')
            ? t('sar:panel.questions.dismiss_blocking_refused')
            : t(sarRefusalMessageKey[result.refusal.error]);
        setDismissError(message);
        toast.error(message);
      }
    } catch (error) {
      if (isRedirect(error)) throw error;
      failed();
    }
  }

  const hasStatusTags =
    question.kind === 'review_finding' ||
    question.blocking ||
    question.severity === 'major' ||
    question.severity === 'minor';

  return (
    <article
      id={sarQuestionDomId(question.id)}
      tabIndex={-1}
      data-sar-question
      aria-label={question.text}
      className={cn(
        'border-grey-border bg-surface-card flex min-w-0 flex-col gap-1.5 rounded-md border px-2.5 py-2 outline-none',
        highlighted && 'border-purple-primary ring-purple-background ring-2',
      )}
    >
      {hasStatusTags ? (
        <div className="flex flex-wrap items-center gap-xs">
          {question.kind === 'review_finding' ? (
            <Tag color="orange" size="xs">
              {t('sar:panel.questions.review_finding')}
            </Tag>
          ) : null}
          {question.blocking ? (
            <Tag color="red" size="xs">
              {t('sar:draft.question.blocking')}
            </Tag>
          ) : question.severity === 'major' ? (
            <Tag color="orange" size="xs">
              {t('sar:panel.questions.severity.important')}
            </Tag>
          ) : question.severity === 'minor' ? (
            <Tag color="grey" size="xs">
              {t('sar:panel.questions.severity.minor')}
            </Tag>
          ) : null}
        </div>
      ) : null}

      <p className="text-xs leading-snug text-grey-primary">
        {splitQuestionObjectRefs(shownText, tableNames, knownObjects).map((part, index) =>
          part.kind === 'text' ? (
            part.text
          ) : (
            <button
              key={`${part.text}-${index}`}
              type="button"
              className="text-purple-primary inline cursor-pointer font-medium hover:underline"
              aria-label={t('sar:inputs.table.go_to', { table: part.ref.table, id: part.ref.objectId })}
              onClick={() => {
                const itemPath = findItemPathForObject(sar, part.ref);
                if (itemPath) onJumpToField(itemPath);
                else onJumpToObject(part.ref);
              }}
            >
              {part.text}
            </button>
          ),
        )}
      </p>
      {isLong ? (
        <Button
          variant="primary"
          appearance="link"
          size="small"
          aria-expanded={expanded}
          className="self-start"
          onClick={() => setExpanded((open) => !open)}
        >
          {t(expanded ? 'sar:export.blocked.show_less' : 'sar:export.blocked.show_more')}
        </Button>
      ) : null}

      {question.reason ? (
        <p className="text-xs text-grey-secondary">{t('sar:panel.questions.reason', { reason: question.reason })}</p>
      ) : null}
      {question.sources && question.sources.length > 0 ? (
        <SarCitations citations={question.sources} onJumpToObject={onJumpToObject} />
      ) : null}
      {question.objects && question.objects.length > 0 ? (
        <div className="flex flex-wrap items-center gap-xs text-xs text-grey-secondary">
          <span>{t('sar:panel.questions.objects')}</span>
          {question.objects.map((object) => (
            <button
              key={`${object.table}/${object.objectId}`}
              type="button"
              className="text-purple-primary max-w-full cursor-pointer truncate font-medium hover:underline"
              aria-label={t('sar:inputs.table.go_to', { table: object.table, id: object.objectId })}
              onClick={() => onJumpToObject(object)}
            >
              {object.table} · {object.objectId}
            </button>
          ))}
        </div>
      ) : null}

      {question.paths.length > 0 ? (
        <div className="flex flex-wrap items-center gap-xs text-xs text-grey-secondary">
          <span>{t('sar:panel.questions.fields')}</span>
          {question.paths.map((path) => {
            const label = schema ? sarPathLabel(schema, sar, path) : path;
            return (
              <button
                key={path}
                type="button"
                title={label}
                className="text-purple-primary max-w-full cursor-pointer truncate font-medium hover:underline"
                aria-label={t('sar:panel.questions.go_to_field', { label })}
                onClick={() => onJumpToField(path)}
              >
                {label}
              </button>
            );
          })}
        </div>
      ) : null}

      {question.options.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pt-2xs">
          {question.options.map((option, index) => {
            const destructiveness = questionOptionDestructiveness(option);
            const isRemove = destructiveness === 'remove';
            const isClearOnly = destructiveness === 'clear' && (option.fills?.length ?? 0) === 0;
            const replacedHuman = humanLabelReplacedBy(option);
            return (
              <Button
                key={option.label}
                variant={isRemove || isClearOnly ? 'secondary' : 'primary'}
                appearance={isRemove || isClearOnly ? 'filled' : 'stroked'}
                size="small"
                disabled={busy}
                className={cn(
                  'max-w-full min-w-0',
                  isRemove && 'border-red-primary text-red-primary enabled:hover:bg-red-background',
                  isClearOnly && 'border-orange-primary text-orange-primary enabled:hover:bg-orange-background',
                )}
                title={
                  replacedHuman
                    ? `${option.label} · ${t('sar:panel.questions.replaces_human', { label: replacedHuman })}`
                    : option.label
                }
                aria-description={
                  replacedHuman ? t('sar:panel.questions.replaces_human', { label: replacedHuman }) : undefined
                }
                aria-keyshortcuts={index < 9 ? String(index + 1) : undefined}
                data-sar-question-option
                onClick={() => void handleChoose(index)}
              >
                {isRemove ? <Icon icon="delete" className="size-3.5 shrink-0" aria-hidden /> : null}
                {replacedHuman ? (
                  <Icon icon="warning" className="size-3.5 shrink-0 text-orange-primary" aria-hidden />
                ) : null}
                <span className="truncate">{option.label}</span>
              </Button>
            );
          })}
        </div>
      ) : null}

      {answerablePaths.length > 0 ? (
        <form onSubmit={(event) => void handleAnswer(event)} className="flex flex-col gap-1.5 pt-2xs">
          {answerablePaths.length > 1 ? (
            <select
              aria-label={t('sar:panel.questions.fields')}
              value={targetPath ?? ''}
              disabled={busy}
              onChange={(event) => {
                setSelectedPath(event.target.value);
                setAnswer('');
              }}
              className="border-grey-border bg-surface-card text-grey-primary h-7 rounded-md border px-2 text-xs outline-none focus:border-purple-primary"
            >
              {answerablePaths.map((path) => (
                <option key={path} value={path}>
                  {schema ? sarPathLabel(schema, sar, path) : path}
                </option>
              ))}
            </select>
          ) : null}
          <div className="flex items-center gap-1.5">
            <div className="min-w-0 flex-1">
              {targetField ? (
                <SarFieldInput
                  id={`sar-question-answer-${question.id}`}
                  field={targetField}
                  value={answer}
                  invalid={false}
                  disabled={busy}
                  size="medium"
                  ariaLabel={t('sar:panel.questions.answer_input')}
                  placeholder={t('sar:panel.questions.answer_placeholder')}
                  refOptions={
                    targetField.type === 'ref' && schema
                      ? sarRefSelectOptions(schema, sar, targetField.refTargets)
                      : undefined
                  }
                  onChange={setAnswer}
                />
              ) : (
                <Input
                  size="medium"
                  aria-label={t('sar:panel.questions.answer_input')}
                  placeholder={t('sar:panel.questions.answer_placeholder')}
                  value={answer}
                  disabled={busy}
                  onChange={(event) => setAnswer(event.target.value)}
                />
              )}
            </div>
            <Button
              type="submit"
              variant="primary"
              appearance="filled"
              size="medium"
              className="shrink-0"
              disabled={busy || answer.trim() === ''}
            >
              {t('sar:panel.questions.answer_submit')}
            </Button>
          </div>
        </form>
      ) : null}

      <div className="flex items-center justify-between gap-xs">
        <Button
          variant="primary"
          appearance="link"
          size="small"
          className="underline underline-offset-2"
          disabled={busy}
          onClick={() => void handleDismiss()}
        >
          {t('sar:panel.questions.dismiss')}
        </Button>
        {canKeepWithReason && keepReason === null ? (
          <Button variant="secondary" appearance="link" size="small" disabled={busy} onClick={() => setKeepReason('')}>
            {t('sar:panel.questions.keep_mine')}
          </Button>
        ) : null}
        {onSkip ? (
          <Button variant="secondary" appearance="link" size="small" disabled={busy} onClick={onSkip}>
            {t('sar:panel.agent.guided.skip')}
          </Button>
        ) : null}
      </div>

      {canKeepWithReason && keepReason !== null ? (
        <form
          className="flex flex-col gap-1.5"
          onSubmit={(event) => {
            event.preventDefault();
            if (keepReason.trim()) void handleDismiss(keepReason.trim());
          }}
        >
          <TextArea
            rows={2}
            maxLength={2000}
            className="text-xs"
            aria-label={t('sar:panel.questions.keep_reason')}
            placeholder={t('sar:panel.questions.keep_reason')}
            value={keepReason}
            disabled={busy}
            onChange={(event) => setKeepReason(event.target.value)}
          />
          <div className="flex items-center gap-xs">
            <Button type="submit" variant="primary" size="small" disabled={busy || !keepReason.trim()}>
              {t('sar:panel.questions.keep_submit')}
            </Button>
            <Button variant="secondary" appearance="link" size="small" onClick={() => setKeepReason(null)}>
              {t('common:cancel')}
            </Button>
          </div>
        </form>
      ) : null}

      {dismissError ? (
        <p role="alert" className="text-xs text-red-primary">
          {dismissError}
        </p>
      ) : null}
    </article>
  );
}

function CaseSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-xs">
      <Typo variant="subtitle2">{title}</Typo>
      {children}
    </section>
  );
}

function CaseTab({
  caseDetail,
  caseClients,
  dataModel,
}: {
  caseDetail?: CaseDetail;
  caseClients?: CaseClient[];
  dataModel: DataModel;
}) {
  const { t } = useTranslation(['sar', 'cases']);
  const formatDateTime = useFormatDateTime();
  const [previewed, setPreviewed] = useState<SarObjectRef | null>(null);

  if (!caseDetail) {
    return <p className="text-xs text-grey-secondary">{t('sar:panel.case.unavailable')}</p>;
  }

  const clients = caseClients ?? [];
  const comments = caseDetail.events.filter((event) => event.eventType === 'comment_added');

  return (
    <div className="flex flex-col gap-md text-xs">
      <section className="flex flex-col gap-xs">
        <div className="flex items-start justify-between gap-sm">
          <Typo variant="subtitle1">{caseDetail.name}</Typo>
          <Link
            to="/cases/s/$caseId/principal"
            params={{ caseId: fromUUIDtoSUUID(caseDetail.id) }}
            className="text-xs text-purple-primary shrink-0 hover:underline"
          >
            {t('sar:panel.case.open_case')}
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-xs">
          <CaseStatusBadgeV2 status={caseDetail.status} outcome={caseDetail.outcome} variant="semi-full" />
          <span className="text-xs text-grey-secondary">
            {formatDateTime(caseDetail.createdAt, { dateStyle: 'medium' })}
          </span>
        </div>
      </section>

      {clients.length > 0 ? (
        <CaseSection title={t('sar:panel.case.clients')}>
          <ul className="flex flex-col gap-sm">
            {clients.map((client) => {
              const name = getObjectName(dataModel, client.tableName, client.object.data, client.objectId ?? '');
              const entries = Object.entries(client.object.data)
                .filter(
                  ([, value]) => value !== null && value !== undefined && value !== '' && typeof value !== 'object',
                )
                .slice(0, 6);
              return (
                <Card as="li" key={client.key} className="flex flex-col gap-xs p-sm">
                  <div className="flex items-center justify-between gap-xs">
                    <span className="font-medium">{name}</span>
                    {client.objectId ? (
                      <Button
                        variant="secondary"
                        mode="icon"
                        size="small"
                        aria-label={t('sar:draft.reference.preview', { label: name })}
                        onClick={() => setPreviewed({ table: client.tableName, objectId: client.objectId ?? '' })}
                      >
                        <Icon icon="eye" className="size-4" />
                      </Button>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-xs">
                    <Tag color="grey" size="xs">
                      {client.tableName}
                    </Tag>
                    {client.kind === 'pivot' ? (
                      <Tag color="purple" size="xs">
                        {t('sar:inputs.add.reason.pivot')}
                      </Tag>
                    ) : null}
                  </div>
                  {entries.length > 0 ? (
                    <dl className="grid grid-cols-[auto_1fr] gap-x-sm gap-y-2xs">
                      {entries.map(([field, value]) => (
                        <div key={field} className="contents">
                          <dt className="text-grey-secondary">{field}</dt>
                          <dd className="truncate">{String(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </Card>
              );
            })}
          </ul>
        </CaseSection>
      ) : null}

      <CaseSection title={t('sar:panel.case.alerts', { count: caseDetail.decisions.length })}>
        {caseDetail.decisions.length === 0 ? (
          <p className="text-grey-secondary">{t('cases:case_detail.alerts.no_alerts')}</p>
        ) : (
          <ul className="flex flex-col gap-xs">
            {caseDetail.decisions.map((decision) => (
              <Card as="li" key={decision.id} className="flex flex-col gap-2xs p-sm">
                <div className="flex items-center justify-between gap-xs">
                  <span className="font-medium">{decision.scenario.name}</span>
                  <Tag color="grey" size="xs">
                    {decision.outcome}
                  </Tag>
                </div>
                <span className="text-grey-secondary">
                  {formatDateTime(decision.createdAt, { dateStyle: 'short' })} · {decision.triggerObjectType}
                </span>
              </Card>
            ))}
          </ul>
        )}
      </CaseSection>

      {comments.length > 0 ? (
        <CaseSection title={t('sar:panel.case.notes')}>
          <ul className="flex flex-col gap-xs">
            {comments.map((event) => (
              <Card as="li" key={event.id} className="flex flex-col gap-2xs p-sm">
                {event.comment ? (
                  <ExpandableText text={event.comment} limit={180} className="whitespace-pre-wrap" />
                ) : null}
                <span className="text-2xs text-grey-secondary">
                  {formatDateTime(event.createdAt, { dateStyle: 'short', timeStyle: 'short' })}
                </span>
              </Card>
            ))}
          </ul>
        </CaseSection>
      ) : null}

      {caseDetail.files.length > 0 ? (
        <CaseSection title={t('sar:panel.case.files')}>
          <ul className="flex flex-col gap-xs">
            {caseDetail.files.map((file) => (
              <li key={file.id} className="flex items-center gap-xs">
                <Icon icon="attachment" className="size-3.5 text-grey-secondary shrink-0" />
                <span className="truncate">{file.fileName}</span>
              </li>
            ))}
          </ul>
        </CaseSection>
      ) : null}

      {previewed ? (
        <IngestedObjectDetailModal
          tableName={previewed.table}
          objectId={previewed.objectId}
          onClose={() => setPreviewed(null)}
        />
      ) : null}
    </div>
  );
}
