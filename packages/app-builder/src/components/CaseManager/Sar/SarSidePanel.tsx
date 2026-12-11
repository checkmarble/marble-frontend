import { CaseStatusBadgeV2 } from '@app-builder/components/Cases/CaseStatus';
import { IngestedObjectDetailModal } from '@app-builder/components/Data/IngestedObjectDetailModal';
import { DockableSidePanel } from '@app-builder/components/DockableSidePanel';
import { Spinner } from '@app-builder/components/Spinner';
import { type CaseClient, type CaseDetail } from '@app-builder/models/cases';
import { type DataModel, getObjectName } from '@app-builder/models/data-model';
import { type Sar, type SarObjectRef, type SarQuestion, type SarStep } from '@app-builder/models/sar';
import {
  isSarDraftReadOnly,
  sarFieldAtPath,
  sarPathLabel,
  sarQuestionAnswerablePaths,
  sarRefSelectOptions,
} from '@app-builder/models/sar-draft';
import { type SarSchema } from '@app-builder/models/sar-schema';
import {
  useAnswerSarQuestionMutation,
  useChooseSarQuestionOptionMutation,
  useDismissSarQuestionMutation,
  useSarQuestionsQuery,
} from '@app-builder/queries/sar/draft';
import { sarRefusalMessageKey } from '@app-builder/queries/sar/sar-write';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { useSarSelectionQuery } from '@app-builder/queries/sar/selection';
import { useFormatDateTime } from '@app-builder/utils/format';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useEffect, useId, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, cn, Input, Tabs, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import {
  AnswerUndoBanner,
  BeforeSendCard,
  DraftBriefingCard,
  FieldFocusCard,
  InputsReadyCard,
  IssuesTriageCard,
  type SarLastAnswerUndo,
  WorkingJobCard,
} from './SarAgentCards';
import { SarFieldInput } from './SarFieldInput';

export type SarSidePanelTab = 'questions' | 'case';

function sarQuestionDomId(questionId: string): string {
  return `sar-question-${questionId}`;
}

type SarSidePanelProps = {
  sar: Sar;
  step: SarStep;
  activeJobId: string | null;
  tab: SarSidePanelTab;
  onTabChange: (tab: SarSidePanelTab) => void;
  onClose: () => void;
  onGenerated: () => void;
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
};

const PANEL_TAB_BUTTON_CLASS = 'h-6 rounded-md px-sm text-xs';

export function SarSidePanel({
  sar,
  step,
  activeJobId,
  tab,
  onTabChange,
  onClose,
  onGenerated,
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
}: SarSidePanelProps) {
  const { t } = useTranslation(['sar']);
  const tabsId = useId();
  const questionsQuery = useSarQuestionsQuery(sar);
  const openQuestions = (questionsQuery.data ?? []).filter((question) => question.status === 'open');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  useEffect(() => {
    if (!focusedQuestion || tab !== 'questions') return;
    const element = document.getElementById(sarQuestionDomId(focusedQuestion.id));
    if (!element) return;
    setHighlightedId(focusedQuestion.id);
    element.scrollIntoView({ block: 'center', behavior: 'smooth' });
    (element.querySelector<HTMLElement>('button, input') ?? element).focus();
    onFocusedQuestionHandled();
  }, [focusedQuestion, tab, openQuestions, onFocusedQuestionHandled]);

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
            value={tab}
            onValueChange={(next) => onTabChange(next === 'case' ? 'case' : 'questions')}
          >
            <Tabs.Button value="case" className={PANEL_TAB_BUTTON_CLASS}>
              {t('sar:panel.tabs.case')}
            </Tabs.Button>
            <Tabs.Button value="questions" className={PANEL_TAB_BUTTON_CLASS}>
              {t('sar:panel.tabs.questions')}
              {openQuestions.length > 0 ? <Tabs.Count>{openQuestions.length}</Tabs.Count> : null}
            </Tabs.Button>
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
        value={tab}
        className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-y-contain p-3"
      >
        {tab === 'questions' ? (
          <QuestionsTab
            sar={sar}
            step={step}
            activeJobId={activeJobId}
            questions={openQuestions}
            isPending={sar.generation !== null && questionsQuery.isPending}
            isError={questionsQuery.isError}
            highlightedId={highlightedId}
            focusedFieldPath={focusedFieldPath}
            onClearFocusedField={onClearFocusedField}
            canEditFormatParameters={canEditFormatParameters}
            dataModel={dataModel}
            caseClients={caseClients}
            onGenerated={onGenerated}
            onJumpToField={onJumpToField}
            onJumpToObject={onJumpToObject}
          />
        ) : (
          <CaseTab caseDetail={caseDetail} caseClients={caseClients} dataModel={dataModel} />
        )}
      </Tabs.Panel>
    </DockableSidePanel>
  );
}

function QuestionsTab({
  sar,
  step,
  activeJobId,
  questions,
  isPending,
  isError,
  highlightedId,
  focusedFieldPath,
  onClearFocusedField,
  canEditFormatParameters,
  dataModel,
  caseClients,
  onGenerated,
  onJumpToField,
  onJumpToObject,
}: {
  sar: Sar;
  step: SarStep;
  activeJobId: string | null;
  questions: SarQuestion[];
  isPending: boolean;
  isError: boolean;
  highlightedId: string | null;
  focusedFieldPath: string | null;
  onClearFocusedField: () => void;
  canEditFormatParameters: boolean;
  dataModel: DataModel;
  caseClients?: CaseClient[];
  onGenerated: () => void;
  onJumpToField: (path: string) => void;
  onJumpToObject: (object: SarObjectRef) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const schemaQuery = useSarSchemaQuery(sar.formatKey);
  const selectionQuery = useSarSelectionQuery(sar.id);
  const [guided, setGuided] = useState(false);
  const [guidedIndex, setGuidedIndex] = useState(0);
  const [lastAnswerUndo, setLastAnswerUndo] = useState<SarLastAnswerUndo | null>(null);
  const [previewed, setPreviewed] = useState<SarObjectRef | null>(null);
  const tableNames = dataModel.map((table) => table.name);
  const knownObjects = collectKnownObjects(sar, selectionQuery.data, caseClients);

  if (sar.generation === null) {
    return (
      <>
        <InputsReadyCard sar={sar} canEditFormatParameters={canEditFormatParameters} onGenerated={onGenerated} />
        <p className="text-xs text-grey-secondary">{t('sar:panel.questions.before_draft')}</p>
      </>
    );
  }

  const orderedQuestions = [...questions].sort((a, b) => Number(b.blocking) - Number(a.blocking));
  const activeGuidedIndex = orderedQuestions.length > 0 ? guidedIndex % orderedQuestions.length : 0;
  const visibleQuestions =
    guided && orderedQuestions.length > 0
      ? orderedQuestions.slice(activeGuidedIndex, activeGuidedIndex + 1)
      : orderedQuestions;

  return (
    <>
      {activeJobId ? <WorkingJobCard sar={sar} schema={schemaQuery.data} jobId={activeJobId} /> : null}
      {step === 'review' ? <BeforeSendCard sar={sar} /> : null}
      {step === 'draft' && focusedFieldPath ? (
        <FieldFocusCard
          sar={sar}
          schema={schemaQuery.data}
          path={focusedFieldPath}
          onClose={onClearFocusedField}
          onPreviewObject={setPreviewed}
        />
      ) : null}
      {lastAnswerUndo ? (
        <AnswerUndoBanner sar={sar} undo={lastAnswerUndo} onDone={() => setLastAnswerUndo(null)} />
      ) : null}
      {step === 'draft' && !activeJobId ? (
        <DraftBriefingCard sar={sar} schema={schemaQuery.data} onJumpToField={onJumpToField} />
      ) : null}

      {isPending ? (
        <Spinner className="size-5" />
      ) : isError ? (
        <p className="text-xs text-red-primary">{t('common:global_error')}</p>
      ) : orderedQuestions.length === 0 ? (
        <p className="text-xs text-grey-secondary">{t('sar:panel.questions.empty')}</p>
      ) : (
        <Card color="purple" className="flex flex-col gap-sm p-2.5">
          <div className="flex flex-col gap-2xs">
            <div className="flex items-center justify-between gap-xs">
              <div className="flex items-center gap-xs text-xs font-medium text-purple-primary">
                <Icon icon="ai-stars" className="size-3.5 shrink-0" aria-hidden />
                <span>
                  {guided
                    ? t('sar:panel.agent.guided.next_up', {
                        current: activeGuidedIndex + 1,
                        total: orderedQuestions.length,
                      })
                    : t('sar:panel.questions.heading', { count: orderedQuestions.length })}
                </span>
              </div>
              {orderedQuestions.length > 1 ? (
                <Button
                  variant="primary"
                  appearance="link"
                  size="small"
                  onClick={() => {
                    setGuided((prev) => !prev);
                    setGuidedIndex(0);
                  }}
                >
                  {guided
                    ? t('sar:panel.agent.guided.show_all')
                    : t('sar:panel.agent.guided.start', { count: orderedQuestions.length })}
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-grey-secondary">{t('sar:panel.questions.human_values_hint')}</p>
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
                onAnswered={setLastAnswerUndo}
                onSkip={
                  guided && orderedQuestions.length > 1
                    ? () => setGuidedIndex((index) => (index + 1) % orderedQuestions.length)
                    : undefined
                }
                onJumpToField={onJumpToField}
                onJumpToObject={onJumpToObject}
              />
            ))}
          </div>
        </Card>
      )}

      {step === 'draft' ? <IssuesTriageCard sar={sar} schema={schemaQuery.data} onJumpToField={onJumpToField} /> : null}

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
  onSkip?: () => void;
  onJumpToField: (path: string) => void;
  onJumpToObject: (object: SarObjectRef) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const readOnly = isSarDraftReadOnly(sar);
  const chooseOption = useChooseSarQuestionOptionMutation(sar);
  const answerQuestion = useAnswerSarQuestionMutation(sar);
  const dismissQuestion = useDismissSarQuestionMutation(sar);
  const answerablePaths = sarQuestionAnswerablePaths(schema, question.paths);
  const [answer, setAnswer] = useState('');
  const [selectedPath, setSelectedPath] = useState<string | undefined>(answerablePaths[0]);
  const [dismissError, setDismissError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const busy = readOnly || chooseOption.isPending || answerQuestion.isPending || dismissQuestion.isPending;
  const targetPath = selectedPath && answerablePaths.includes(selectedPath) ? selectedPath : answerablePaths[0];
  const targetField = targetPath ? sarFieldAtPath(schema, targetPath) : null;
  const isLong = question.text.length > LONG_QUESTION_LIMIT;
  const shownText = isLong && !expanded ? `${question.text.slice(0, LONG_QUESTION_LIMIT).trimEnd()}…` : question.text;

  const failed = () => {
    toast.error(t('common:errors.unknown'));
  };

  async function handleChoose(optionIndex: number) {
    setDismissError(null);
    let updated: Sar | null;
    try {
      updated = await chooseOption.mutateAsync({ questionId: question.id, optionIndex });
    } catch {
      failed();
      return;
    }
    if (!updated) return;
    const optionLabel = question.options[optionIndex]?.label ?? '';
    const previousWrites = Object.keys(updated.values)
      .filter((path) => {
        if (updated.values[path]?.value === sar.values[path]?.value) return false;
        const field = sarFieldAtPath(schema, path);
        return field !== null && field.editable && !field.repeatable;
      })
      .map((path) => ({ path, value: sar.values[path]?.value ?? '' }));
    const firstPath = previousWrites[0]?.path ?? question.paths[0];
    const label = firstPath && schema ? sarPathLabel(schema, sar, firstPath) : (firstPath ?? question.text);
    onAnswered({ label, value: optionLabel, previousWrites });
  }

  async function handleAnswer(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = answer.trim();
    if (!trimmed || !targetPath) return;
    setDismissError(null);
    const previousValue = sar.values[targetPath]?.value ?? '';
    let updated: Sar | null;
    try {
      updated = await answerQuestion.mutateAsync({ questionId: question.id, value: trimmed, path: targetPath });
    } catch {
      failed();
      return;
    }
    if (updated) {
      setAnswer('');
      onAnswered({
        label: schema ? sarPathLabel(schema, sar, targetPath) : targetPath,
        value: trimmed,
        previousWrites: [{ path: targetPath, value: previousValue }],
      });
    }
  }

  async function handleDismiss() {
    setDismissError(null);
    try {
      const result = await dismissQuestion.mutateAsync(question.id);
      if (!result.ok && result.refusal) {
        const message =
          result.refusal.error === 'sar_question_blocking' ||
          (question.blocking && result.refusal.error === 'sar_invalid_request')
            ? t('sar:panel.questions.dismiss_blocking_refused')
            : t(sarRefusalMessageKey[result.refusal.error]);
        setDismissError(message);
        toast.error(message);
      }
    } catch {
      failed();
    }
  }

  const hasStatusTags =
    question.kind === 'review_finding' ||
    question.blocking ||
    question.severity === 'important' ||
    question.severity === 'mineur';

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
          ) : question.severity === 'important' ? (
            <Tag color="orange" size="xs">
              {t('sar:panel.questions.severity.important')}
            </Tag>
          ) : question.severity === 'mineur' ? (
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
          {question.options.map((option, index) => (
            <Button
              key={option.label}
              variant="primary"
              appearance="stroked"
              size="small"
              disabled={busy}
              className="max-w-full min-w-0"
              title={option.label}
              aria-keyshortcuts={index < 9 ? String(index + 1) : undefined}
              data-sar-question-option
              onClick={() => void handleChoose(index)}
            >
              <span className="truncate">{option.label}</span>
            </Button>
          ))}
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
        {onSkip ? (
          <Button variant="secondary" appearance="link" size="small" disabled={busy} onClick={onSkip}>
            {t('sar:panel.agent.guided.skip')}
          </Button>
        ) : null}
      </div>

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
                <p className="whitespace-pre-wrap">{event.comment}</p>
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
