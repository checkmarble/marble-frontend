import { IngestedObjectDetailModal } from '@app-builder/components/Data/IngestedObjectDetailModal';
import { DockableSidePanel } from '@app-builder/components/DockableSidePanel';
import { Spinner } from '@app-builder/components/Spinner';
import { type CaseClient, type CaseDetail } from '@app-builder/models/cases';
import { type DataModel } from '@app-builder/models/data-model';
import {
  isSarGenerating,
  isSarLocked,
  type Sar,
  type SarObjectRef,
  type SarQuestion,
  type SarStep,
} from '@app-builder/models/sar';
import {
  buildSarDraft,
  type SarDraftReviewField,
  sarConfidenceSummary,
  sarDraftFieldPosition,
  sarDraftReviewFields,
  sarQuestionPendingPaths,
} from '@app-builder/models/sar-draft';
import { collectKnownObjects, sarQuestionPlainText } from '@app-builder/models/sar-question-text';
import { type SarSchema } from '@app-builder/models/sar-schema';
import { useSarQuestionsQuery } from '@app-builder/queries/sar/draft';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { useSarSelectionQuery } from '@app-builder/queries/sar/selection';
import { canDraftSarComplement, useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useFormatDateTime } from '@app-builder/utils/format';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { Link } from '@tanstack/react-router';
import { useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, cn, Tabs } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarAuditTrailTab, SarFoldedSteps } from './SarAuditTrail';
import {
  AnswerUndoBanner,
  DraftBriefingCard,
  FieldFocusCard,
  InputsReadyCard,
  IssuesTriageCard,
  type SarLastAnswerUndo,
  WorkingJobCard,
} from './SarCaseAgentCards';
import { SAR_CHAT_INPUT_ID, SarCaseAgentChat } from './SarCaseAgentChat';
import { CaseTab } from './SarCaseTab';
import { truncateAtWordBoundary } from './SarExpandableText';
import { SarDraftComplementAction, useFormatSarDate } from './SarLifecycle';
import { PanelQuestionCard, sarQuestionDomId } from './SarPanelQuestionCard';
import { PrefillCard } from './SarPrefillCard';
import { useSarReviewReadiness } from './SarShared';
import { isUndoStale } from './sarCaseAgentUndo';

export type SarSidePanelTab = 'questions' | 'case' | 'audit';

/** The backend may replace a Question with a new id once one of its fields is filled: `paths` find the new one. */
type ActiveQuestion = { id: string; paths: string[]; partialAnswer?: { sarVersion: number; nextId?: string } };

const toActive = ({ id, paths }: SarQuestion): ActiveQuestion => ({ id, paths });

/** While one is found, `active` must keep the first id: it keys the card, which holds what is typed. */
function findReplacement(
  questions: SarQuestion[],
  active: ActiveQuestion | null,
  schema: SarSchema | undefined,
  sar: Sar,
): SarQuestion | undefined {
  if (!active || questions.some((question) => question.id === active.id)) return undefined;
  const pendingPaths = sarQuestionPendingPaths(schema, sar, active.paths);
  return questions.find((question) => question.paths.some((path) => pendingPaths.includes(path)));
}

function questionPriority(question: SarQuestion): number {
  if (question.blocking) return 0;
  if (question.severity === 'major') return 1;
  if (question.severity === 'minor') return 3;
  return 2;
}

function orderQuestions(questions: SarQuestion[], draftFields: readonly SarDraftReviewField[] | null): SarQuestion[] {
  const position = (question: SarQuestion) => {
    if (!draftFields) return 0;
    const path = question.paths[0];
    const index = path ? sarDraftFieldPosition(draftFields, path) : -1;
    return index === -1 ? draftFields.length : index;
  };
  return questions
    .map((question) => ({ question, position: position(question), priority: questionPriority(question) }))
    .sort((a, b) => a.position - b.position || a.priority - b.priority)
    .map(({ question }) => question);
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

export function SarSidePanel(props: SarSidePanelProps) {
  const {
    sar,
    tab,
    onTabChange,
    onClose,
    onJumpToField,
    focusedQuestion,
    onFocusedQuestionHandled,
    caseDetail,
    caseClients,
    dataModel,
  } = props;
  const { t } = useTranslation(['sar']);
  const capabilities = useSarCapabilities();
  const tabsId = useId();
  const questionsQuery = useSarQuestionsQuery(sar);
  const schemaQuery = useSarSchemaQuery(sar.formatKey);
  const questionsEnabled =
    !isSarGenerating(sar) && (sar.generation !== null || (capabilities.prefill && sar.prefill !== null));
  const openQuestions = (questionsQuery.data ?? []).filter((question) => question.status === 'open');
  const [auditStep, setAuditStep] = useState<SarStep | null>(null);
  const shownTab = tab === 'audit' && !capabilities.auditTrail ? 'questions' : tab;
  const [guided, setGuided] = useState(true);
  const [active, setActive] = useState<ActiveQuestion | null>(null);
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
      if (active?.id !== target.id) setActive(toActive(target));
      return;
    }
    if (active?.id !== target.id && target !== findReplacement(openQuestions, active, schemaQuery.data, sar)) {
      setActive(toActive(target));
    }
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
    active,
    schemaQuery.data,
    sar,
    onFocusedQuestionHandled,
  ]);

  return (
    <DockableSidePanel
      data-test="sar-side-panel"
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
            data-test="sar-side-panel-hide"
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
            panel={props}
            schema={schemaQuery.data}
            questions={openQuestions}
            questionsEnabled={questionsEnabled}
            isPending={questionsEnabled && questionsQuery.isPending}
            isError={questionsQuery.isError}
            guided={guided}
            onGuidedChange={setGuided}
            active={active}
            onActiveChange={setActive}
            highlightedId={highlightedId}
            lastAnswerUndo={lastAnswerUndo}
            onLastAnswerUndoChange={setLastAnswerUndo}
            onShowStep={(targetStep) => {
              setAuditStep(targetStep);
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
  panel,
  schema,
  questions,
  questionsEnabled,
  isPending,
  isError,
  guided,
  onGuidedChange,
  active,
  onActiveChange,
  highlightedId,
  lastAnswerUndo,
  onLastAnswerUndoChange,
  onShowStep,
}: {
  panel: SarSidePanelProps;
  schema: SarSchema | undefined;
  questions: SarQuestion[];
  questionsEnabled: boolean;
  isPending: boolean;
  isError: boolean;
  guided: boolean;
  onGuidedChange: (guided: boolean) => void;
  active: ActiveQuestion | null;
  onActiveChange: (active: ActiveQuestion | null) => void;
  highlightedId: string | null;
  lastAnswerUndo: SarLastAnswerUndo | null;
  onLastAnswerUndoChange: (undo: SarLastAnswerUndo | null) => void;
  onShowStep: (step: SarStep) => void;
}) {
  const {
    sar,
    step,
    activeJobId,
    focusedFieldPath,
    onClearFocusedField,
    canEditFormatParameters,
    dataModel,
    caseClients,
    onJumpToField,
    onJumpToObject,
    onTriggerReviewAction,
    hasCurrentSar = false,
    onComplementCreated,
  } = panel;
  const { t } = useTranslation(['sar', 'common']);
  const capabilities = useSarCapabilities();
  const selectionQuery = useSarSelectionQuery(sar.id);
  const [previewed, setPreviewed] = useState<SarObjectRef | null>(null);
  const [chatUnscopedPath, setChatUnscopedPath] = useState<string | null>(null);
  const tableNames = dataModel.map((table) => table.name);
  const knownObjects = collectKnownObjects(sar, selectionQuery.data, caseClients);
  const beforeDraft = sar.generation === null;

  const draftFields = useMemo(
    () => (step === 'draft' && schema ? sarDraftReviewFields(buildSarDraft(schema, sar)) : null),
    [step, schema, sar],
  );
  const orderedQuestions = orderQuestions(questions, draftFields);
  const findQuestion = (id: string | undefined) => orderedQuestions.find((question) => question.id === id);
  const replacement = findReplacement(orderedQuestions, active, schema, sar);
  const activeQuestion =
    findQuestion(active?.id) ?? replacement ?? findQuestion(active?.partialAnswer?.nextId) ?? orderedQuestions[0];
  const activeIndex = activeQuestion ? orderedQuestions.findIndex((question) => question.id === activeQuestion.id) : 0;
  const visibleQuestions = guided && activeQuestion ? [activeQuestion] : orderedQuestions;
  const hasOpenQuestions = orderedQuestions.length > 0;

  const guideToQuestionField = (question: SarQuestion | undefined) => {
    const path = question && (sarQuestionPendingPaths(schema, sar, question.paths)[0] ?? question.paths[0]);
    if (step === 'draft' && path) {
      onJumpToField(path);
    } else if (step === 'inputs' && question?.objects?.[0]) {
      onJumpToObject(question.objects[0]);
    }
  };

  useEffect(() => {
    if (!active?.partialAnswer || !activeQuestion) return;
    if (activeQuestion.id === active.id || activeQuestion === replacement) return;
    onActiveChange(toActive(activeQuestion));
    // A later version means an edit in the Draft closed the Question: do not scroll the analyst away from it.
    if (guided && sar.version === active.partialAnswer.sarVersion) guideToQuestionField(activeQuestion);
  });

  const handleToggleGuided = () => {
    if (guided) {
      onGuidedChange(false);
      return;
    }
    const target = activeQuestion ?? orderedQuestions[0];
    onGuidedChange(true);
    if (target) {
      if (target.id !== active?.id && target !== replacement) onActiveChange(toActive(target));
      guideToQuestionField(target);
    }
  };

  const handleSelectQuestion = (nextId: string) => {
    const next = findQuestion(nextId);
    if (!next) return;
    onActiveChange(toActive(next));
    guideToQuestionField(next);
  };

  const handleSkipQuestion = () => {
    if (orderedQuestions.length <= 1) return;
    const next = orderedQuestions[(activeIndex + 1) % orderedQuestions.length];
    if (!next) return;
    onActiveChange(toActive(next));
    guideToQuestionField(next);
  };

  const handleTyping = (question: SarQuestion) => {
    if (question.id === active?.id || replacement) return;
    onActiveChange(toActive(question));
  };

  const questionAfter = (questionId: string) => {
    const currentIdx = orderedQuestions.findIndex((question) => question.id === questionId);
    const remaining = orderedQuestions.filter((question) => question.id !== questionId);
    return remaining[currentIdx] ?? remaining[0];
  };

  const handleQuestionResolved = (resolvedId: string) => {
    const next = questionAfter(resolvedId);
    onActiveChange(next ? toActive(next) : null);
    if (guided) guideToQuestionField(next);
  };

  const handleQuestionAnswered = (question: SarQuestion, pendingPaths: string[], sarVersion: number) => {
    const [nextPath] = pendingPaths;
    if (!nextPath) {
      handleQuestionResolved(question.id);
      return;
    }
    onActiveChange({
      ...toActive(question),
      partialAnswer: { sarVersion, nextId: questionAfter(question.id)?.id },
    });
    if (guided && step === 'draft') onJumpToField(nextPath);
  };

  return (
    <>
      {capabilities.auditTrail ? <SarFoldedSteps sar={sar} step={step} onShow={onShowStep} /> : null}
      {activeJobId ? <WorkingJobCard sar={sar} jobId={activeJobId} /> : null}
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
                  data-test="sar-questions-guided-toggle"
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
                data-test="sar-question-jump"
                aria-label={t('sar:panel.agent.guided.jump_to_question')}
                value={activeQuestion.id}
                onChange={(event) => handleSelectQuestion(event.target.value)}
                className="border-grey-border bg-surface-card text-grey-primary mt-1 h-7 w-full rounded-md border px-2 text-xs outline-none focus:border-purple-primary"
              >
                {orderedQuestions.map((question, index) => (
                  <option key={question.id} value={question.id}>
                    {`${index + 1}. ${question.blocking ? `[${t('sar:draft.question.blocking')}] ` : ''}${truncateAtWordBoundary(sarQuestionPlainText(schema, sar, question.text, { tableNames, knownObjects }), 70)}`}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          <div className="flex flex-col gap-sm">
            {visibleQuestions.map((question) => (
              <PanelQuestionCard
                key={active && question === replacement ? active.id : question.id}
                sar={sar}
                schema={schema}
                question={question}
                tableNames={tableNames}
                knownObjects={knownObjects}
                highlighted={highlightedId === question.id}
                onTyping={() => handleTyping(question)}
                onAnswered={(undo, pendingPaths) => {
                  onLastAnswerUndoChange(undo);
                  handleQuestionAnswered(question, pendingPaths, undo.afterVersion);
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
          schema={schema}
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
        <DraftBriefingCard sar={sar} schema={schema} defaultOpen={!hasOpenQuestions} onJumpToField={onJumpToField} />
      ) : null}

      {step === 'draft' && !isSarGenerating(sar) ? (
        <IssuesTriageCard sar={sar} schema={schema} defaultOpen={!hasOpenQuestions} onJumpToField={onJumpToField} />
      ) : null}

      {step === 'review' && capabilities.lifecycle ? (
        <ReviewReadinessPanelCard sar={sar} onTriggerReviewAction={onTriggerReviewAction} />
      ) : null}

      {step === 'review' ? (
        <FiledFollowUpCard sar={sar} hasCurrentSar={hasCurrentSar} onComplementCreated={onComplementCreated} />
      ) : null}

      {capabilities.chat ? (
        <SarCaseAgentChat
          sar={sar}
          schema={schema}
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
 * behind the same send and filing gates.
 */
function ReviewReadinessPanelCard({ sar, onTriggerReviewAction }: { sar: Sar; onTriggerReviewAction?: () => void }) {
  const { t } = useTranslation(['sar']);
  const capabilities = useSarCapabilities();
  const { latest, exporting, linkedDocumentsCount, canFile, latestFilingBlockers } = useSarReviewReadiness(sar);

  if (isSarLocked(sar)) return null;

  const actionBlocked = exporting || latestFilingBlockers.length > 0;
  const blockingCount = sar.issues.filter((issue) => issue.severity === 'blocking').length;
  const warningCount = sar.issues.filter(
    (issue) => issue.severity === 'warning' && !(capabilities.warningTriage && issue.ignored),
  ).length;
  const { humanCount } = sarConfidenceSummary(sar);
  const xsdCheck = capabilities.exportChecks && latest?.version === sar.version ? latest.xsdCheck : null;

  return (
    <Card as="section" color="purple" aria-label={t('sar:steps.review')} className="flex flex-col gap-sm p-2.5 text-xs">
      <span className="text-2xs text-purple-primary font-semibold uppercase">{t('sar:steps.review')}</span>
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
        {capabilities.documents && linkedDocumentsCount !== null && linkedDocumentsCount !== undefined ? (
          <li className="text-grey-secondary">{t('sar:documents.linked_count', { count: linkedDocumentsCount })}</li>
        ) : null}
        <li className="text-grey-secondary">{t('sar:panel.review.human_values', { count: humanCount })}</li>
      </ul>
      {canFile && onTriggerReviewAction ? (
        <Button
          variant="primary"
          size="small"
          className="self-start"
          disabled={actionBlocked}
          onClick={onTriggerReviewAction}
        >
          {t('sar:filing.mark_as_filed')}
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
    <Card as="section" aria-label={t('sar:status.filed')} className="flex flex-col gap-sm p-2.5 text-xs">
      <span className="text-2xs text-green-primary font-semibold uppercase">{t('sar:status.filed')}</span>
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
