import { type SarIssue, type SarTodo, type SarValue } from '@app-builder/models/sar';
import { sarPathLabel } from '@app-builder/models/sar-draft';
import { sarQuestionPlainText } from '@app-builder/models/sar-question-text';
import { type ParseKeys } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, cn, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { useSarDraft } from './SarDraftContext';
import { sarConfidenceLabelKey } from './SarShared';

export function ValueDetails({ value }: { value: SarValue }) {
  const { t } = useTranslation(['sar']);
  return (
    <dl className="bg-grey-background-light grid grid-cols-[auto_1fr] gap-x-md gap-y-xs rounded-md p-sm text-xs">
      <dt className="text-grey-secondary">{t('sar:draft.details.origin')}</dt>
      <dd>{t(originKey[value.origin])}</dd>
      {value.confidence ? (
        <>
          <dt className="text-grey-secondary">{t('sar:draft.details.confidence')}</dt>
          <dd>{t(sarConfidenceLabelKey[value.confidence])}</dd>
        </>
      ) : null}
      {value.justification ? (
        <>
          <dt className="text-grey-secondary">{t('sar:draft.details.justification')}</dt>
          <dd>{value.justification}</dd>
        </>
      ) : null}
      {value.sources.length > 0 ? (
        <>
          <dt className="text-grey-secondary">{t('sar:draft.details.sources')}</dt>
          <dd>
            <ul className="flex flex-col">
              {value.sources.map((s) => (
                <li key={`${s.table}/${s.objectId}/${s.field}`}>
                  {t('sar:draft.details.source', {
                    table: s.table,
                    id: s.objectId,
                    field: s.field,
                    raw: s.rawValue,
                  })}
                </li>
              ))}
            </ul>
          </dd>
        </>
      ) : null}
      {value.computation ? (
        <>
          <dt className="text-grey-secondary">{t('sar:draft.details.computation')}</dt>
          <dd>{value.computation.name}</dd>
        </>
      ) : null}
    </dl>
  );
}

export function IssueList({ issues, editAt = [] }: { issues: SarIssue[]; editAt?: string[] }) {
  const { t } = useTranslation(['sar']);
  const { schema, sar, jumpTo } = useSarDraft();
  if (issues.length === 0) return null;
  return (
    <ul className="flex flex-col gap-xs">
      {issues.map((issue) => (
        <li
          key={`${issue.path}/${issue.code}`}
          className={cn('text-xs', issue.severity === 'blocking' ? 'text-red-primary' : 'text-orange-primary')}
        >
          <span className="font-medium">
            {issue.severity === 'blocking' ? t('sar:draft.issue.blocking') : t('sar:draft.issue.warning')}
          </span>{' '}
          {issue.message}
          {editAt.length > 0 ? (
            <span className="ms-xs inline-flex flex-wrap items-center gap-x-xs">
              <span className="text-grey-secondary">{t('sar:draft.issue.edit_in')}</span>
              {editAt.map((path) => {
                const label = sarPathLabel(schema, sar, path);
                return (
                  <button
                    key={path}
                    type="button"
                    className="font-medium text-purple-primary hover:underline"
                    aria-label={t('sar:draft.reference.go_to', { label })}
                    onClick={() => jumpTo(path)}
                  >
                    {label}
                  </button>
                );
              })}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function TodoList({ todos }: { todos: SarTodo[] }) {
  if (todos.length === 0) return null;
  return (
    <ul className="flex flex-col gap-xs">
      {todos.map((todo) =>
        todo.questionId !== null ? (
          <QuestionCard key={todo.questionId} todo={todo} questionId={todo.questionId} />
        ) : (
          <li key={`${todo.kind}/${todo.message}`} className="text-xs text-purple-primary">
            {todo.message}
          </li>
        ),
      )}
    </ul>
  );
}

/** A Case Agent Question, answered by choosing one of its ready-made options. */
function QuestionCard({ todo, questionId }: { todo: SarTodo; questionId: string }) {
  const { t } = useTranslation(['sar']);
  const { schema, sar, questions, readOnly, chooseOption } = useSarDraft();
  const [choosing, setChoosing] = useState(false);
  const question = questions.get(questionId);
  const rawText = question?.text ?? todo.message;
  const text = sarQuestionPlainText(schema, sar, rawText);
  const blocking = question?.blocking ?? todo.severity === 'blocking';

  return (
    <li
      aria-label={t('sar:draft.question.label')}
      data-sar-question
      className="border-purple-primary bg-purple-background-light flex flex-col gap-sm rounded-md border p-sm"
    >
      <div className="flex items-center gap-xs">
        <Tag color="purple" size="small">
          <Icon icon="helpcenter" className="size-3.5" />
          {t('sar:draft.question.label')}
        </Tag>
        {blocking ? (
          <Tag color="red" size="small">
            {t('sar:draft.question.blocking')}
          </Tag>
        ) : null}
      </div>
      <p className="text-s" title={text === rawText ? undefined : rawText}>
        {text}
      </p>
      {question && question.options.length > 0 ? (
        <div className="flex flex-wrap gap-xs">
          {question.options.map((option, index) => {
            const optionLabel = sarQuestionPlainText(schema, sar, option.label);
            return (
              <Button
                key={option.label}
                variant="primary"
                appearance="stroked"
                size="small"
                disabled={readOnly || choosing}
                className="max-w-full min-w-0"
                title={optionLabel}
                aria-keyshortcuts={index < 9 ? String(index + 1) : undefined}
                data-sar-question-option
                onClick={() => {
                  setChoosing(true);
                  void chooseOption(questionId, index).finally(() => setChoosing(false));
                }}
              >
                <span className="truncate">{optionLabel}</span>
              </Button>
            );
          })}
        </div>
      ) : null}
    </li>
  );
}

const originKey = {
  llm: 'sar:draft.origin.llm',
  org_setting: 'sar:draft.origin.org_setting',
  computed: 'sar:draft.origin.computed',
  manual: 'sar:draft.origin.manual',
} as const satisfies Record<SarValue['origin'], ParseKeys<['sar']>>;
