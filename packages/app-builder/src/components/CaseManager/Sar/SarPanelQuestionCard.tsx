import { type Sar, type SarObjectRef, type SarQuestion } from '@app-builder/models/sar';
import {
  isSarDraftReadOnly,
  sarFieldAtPath,
  sarParentItemsLabel,
  sarPathLabel,
  sarQuestionAnswerablePaths,
  sarQuestionPendingPaths,
  sarRefSelectOptions,
} from '@app-builder/models/sar-draft';
import {
  type SarQuestionTextPart,
  sarPlainText,
  sarQuestionPlainText,
  sarQuestionTextParts,
} from '@app-builder/models/sar-question-text';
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
import * as R from 'remeda';
import { Button, cn, Input, Tag, TextArea } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { type SarLastAnswerUndo } from './SarCaseAgentCards';
import { SarCitations } from './SarCaseAgentChat';
import { truncateAtWordBoundary } from './SarExpandableText';
import { SarFieldInput } from './SarFieldInput';
import { buildQuestionAnswerUndo, buildQuestionOptionUndo, questionOptionDestructiveness } from './sarCaseAgentUndo';

const LONG_QUESTION_LIMIT = 180;

function truncateTextParts(parts: SarQuestionTextPart[], limit: number): SarQuestionTextPart[] | null {
  let left = limit;
  for (const [index, part] of parts.entries()) {
    if (part.kind === 'text' && part.text.length > left) {
      return [...parts.slice(0, index), { kind: 'text', text: truncateAtWordBoundary(part.text, left) }];
    }
    left = Math.max(0, left - part.text.length);
  }
  return null;
}

export function PanelQuestionCard({
  sar,
  schema,
  question,
  tableNames,
  knownObjects,
  highlighted,
  onTyping,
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
  onTyping: () => void;
  onAnswered: (undo: SarLastAnswerUndo, pendingPaths: string[]) => void;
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
  const allAnswerablePaths = sarQuestionAnswerablePaths(schema, question.paths);
  const pendingPaths = sarQuestionPendingPaths(schema, sar, question.paths);
  // An open Question with nothing pending contests the values it has: all its fields can be answered again.
  const answerablePaths = pendingPaths.length > 0 ? pendingPaths : allAnswerablePaths;
  const shownPaths = question.paths.filter(
    (path) => answerablePaths.includes(path) || !allAnswerablePaths.includes(path),
  );
  const [draftAnswer, setDraftAnswer] = useState<{ path: string; value: string } | null>(null);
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
    return fill ? fullLabelOf(fill.path) : null;
  };
  const labelOf = (path: string) => (schema ? sarPathLabel(schema, sar, path) : path);
  const parentItemsOf = (path: string) => (schema && sarParentItemsLabel(schema, sar, path)) || '';
  const pathsByItem = Object.entries(R.groupBy(shownPaths, parentItemsOf));
  const spansItems = new Set(question.paths.map(parentItemsOf)).size > 1;
  const fullLabelOf = (path: string) => {
    const item = spansItems ? parentItemsOf(path) : '';
    return item ? `${item} · ${labelOf(path)}` : labelOf(path);
  };
  const busy = readOnly || chooseOption.isPending || answerQuestion.isPending || dismissQuestion.isPending;
  const currentDraft = draftAnswer && answerablePaths.includes(draftAnswer.path) ? draftAnswer : null;
  const targetPath = currentDraft?.path ?? answerablePaths[0];
  const answer = currentDraft?.value ?? '';
  const setAnswer = (value: string) => {
    setDraftAnswer(targetPath ? { path: targetPath, value } : null);
    onTyping();
  };
  const targetField = targetPath ? sarFieldAtPath(schema, targetPath) : null;
  const textParts = sarQuestionTextParts({ text: question.text, sar, schema, tableNames, knownObjects });
  const plainText = sarPlainText(textParts);
  const clippedParts = truncateTextParts(textParts, LONG_QUESTION_LIMIT);
  const shownParts = expanded ? textParts : (clippedParts ?? textParts);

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
      [],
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
      setDraftAnswer(null);
      onAnswered(
        buildQuestionAnswerUndo({
          sarBefore,
          sarAfter: updated,
          schema,
          questionId: question.id,
          targetPath,
          answer: trimmed,
        }),
        sarQuestionPendingPaths(schema, updated, question.paths),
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
      aria-label={plainText}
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

      <p
        className="text-xs leading-snug text-grey-primary"
        title={plainText === question.text ? undefined : question.text}
      >
        {shownParts.map((part, index) =>
          part.kind === 'text' ? (
            part.text
          ) : (
            <button
              key={`${part.text}-${index}`}
              type="button"
              className="text-purple-primary inline cursor-pointer font-medium hover:underline"
              title={part.rawText}
              aria-label={
                part.text === part.rawText
                  ? t('sar:inputs.table.go_to', { table: part.ref.table, id: part.ref.objectId })
                  : t('sar:draft.reference.go_to', { label: part.text })
              }
              onClick={() => {
                if (part.itemPath) onJumpToField(part.itemPath);
                else onJumpToObject(part.ref);
              }}
            >
              {part.text}
            </button>
          ),
        )}
      </p>
      {clippedParts ? (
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
        <p className="text-xs text-grey-secondary">
          {t('sar:panel.questions.reason', {
            reason: sarQuestionPlainText(schema, sar, question.reason, { tableNames, knownObjects }),
          })}
        </p>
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

      {shownPaths.length > 0 ? (
        <div className="flex flex-col gap-xs text-xs text-grey-secondary">
          {spansItems ? <span>{t('sar:panel.questions.fields')}</span> : null}
          {pathsByItem.map(([item, paths]) => (
            <div key={item} className="flex flex-wrap items-center gap-xs">
              {spansItems ? (
                item ? (
                  <span className="text-grey-primary font-medium">{item}</span>
                ) : null
              ) : (
                <span>{t('sar:panel.questions.fields')}</span>
              )}
              {paths.map((path) => (
                <button
                  data-test="sar-question-field"
                  data-sar-path={path}
                  key={path}
                  type="button"
                  title={fullLabelOf(path)}
                  className="text-purple-primary max-w-full cursor-pointer truncate font-medium hover:underline"
                  aria-label={t('sar:panel.questions.go_to_field', { label: fullLabelOf(path) })}
                  onClick={() => onJumpToField(path)}
                >
                  {labelOf(path)}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}

      {question.options.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pt-2xs">
          {question.options.map((option, index) => {
            const destructiveness = questionOptionDestructiveness(option);
            const isRemove = destructiveness === 'remove';
            const isClearOnly = destructiveness === 'clear' && (option.fills?.length ?? 0) === 0;
            const replacedHuman = humanLabelReplacedBy(option);
            const optionLabel = sarQuestionPlainText(schema, sar, option.label, { tableNames, knownObjects });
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
                    ? `${optionLabel} · ${t('sar:panel.questions.replaces_human', { label: replacedHuman })}`
                    : optionLabel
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
                <span className="truncate">{optionLabel}</span>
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
              onChange={(event) => setDraftAnswer({ path: event.target.value, value: '' })}
              className="border-grey-border bg-surface-card text-grey-primary h-7 rounded-md border px-2 text-xs outline-none focus:border-purple-primary"
            >
              {answerablePaths.map((path) => (
                <option key={path} value={path}>
                  {fullLabelOf(path)}
                </option>
              ))}
            </select>
          ) : null}
          <div className="flex items-center gap-1.5">
            <div className="min-w-0 flex-1">
              {targetField ? (
                <SarFieldInput
                  // A dropdown keeps its search text: start each field with a new one.
                  key={targetPath}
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
                  data-test="sar-field-input"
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
              data-test="sar-question-answer"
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
          <Button
            data-test="sar-question-keep"
            variant="secondary"
            appearance="link"
            size="small"
            disabled={busy}
            onClick={() => setKeepReason('')}
          >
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
            data-test="sar-question-keep-reason"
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
            <Button
              data-test="sar-question-keep-submit"
              type="submit"
              variant="primary"
              size="small"
              disabled={busy || !keepReason.trim()}
            >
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
