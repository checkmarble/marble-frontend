import { type CaseClient } from '@app-builder/models/cases';
import { type Sar, type SarObjectRef, type SarQuestion } from '@app-builder/models/sar';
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
} from '@app-builder/queries/sar/draft';
import { sarRefusalMessageKey, useSarAction } from '@app-builder/queries/sar/sar-write';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, cn, Input, Tag, TextArea } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { type SarLastAnswerUndo } from './SarCaseAgentCards';
import { SarCitations } from './SarCaseAgentChat';
import { truncateAtWordBoundary } from './SarExpandableText';
import { SarFieldInput } from './SarFieldInput';
import { buildQuestionAnswerUndo, buildQuestionOptionUndo, questionOptionDestructiveness } from './sarCaseAgentUndo';

type QuestionTextPart = { kind: 'text'; text: string } | { kind: 'object'; text: string; ref: SarObjectRef };

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function collectKnownObjects(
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

export function PanelQuestionCard({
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

  const runAction = useSarAction();

  async function handleChoose(optionIndex: number) {
    setDismissError(null);
    let sarBefore = sar;
    const updated = await runAction(() =>
      chooseOption.mutateAsync({
        questionId: question.id,
        optionIndex,
        onSend: (current) => {
          sarBefore = current;
        },
      }),
    );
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
    let sarBefore = sar;
    const updated = await runAction(() =>
      answerQuestion.mutateAsync({
        questionId: question.id,
        value: trimmed,
        path: targetPath,
        onSend: (current) => {
          sarBefore = current;
        },
      }),
    );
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
    const result = await runAction(() =>
      dismissQuestion.mutateAsync(reason ? { questionId: question.id, reason } : question.id),
    );
    if (!result) return;
    if (result.ok) {
      setKeepReason(null);
      onDismissed();
      return;
    }
    if (result.refusal) {
      const message =
        result.refusal.error === 'sar_question_not_dismissable' ||
        (question.blocking && result.refusal.error === 'sar_invalid_request')
          ? t('sar:panel.questions.dismiss_blocking_refused')
          : t(sarRefusalMessageKey[result.refusal.error]);
      setDismissError(message);
      toast.error(message);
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

export function sarQuestionDomId(questionId: string): string {
  return `sar-question-${questionId}`;
}
