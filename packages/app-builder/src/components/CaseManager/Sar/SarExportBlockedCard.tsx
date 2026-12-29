import { Callout } from '@app-builder/components/Callout';
import { isSarLocked, type Sar } from '@app-builder/models/sar';
import {
  buildSarDraft,
  groupSarExportBlockers,
  type SarExportBlocker,
  type SarExportBlockerGroup,
} from '@app-builder/models/sar-draft';
import { sarQuestionPlainText } from '@app-builder/models/sar-question-text';
import { useSarQuestionsQuery } from '@app-builder/queries/sar/draft';
import { type SarBlockedExport } from '@app-builder/queries/sar/exports';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';

const LONG_MESSAGE_LIMIT = 140;

type SarExportBlockedActions = {
  onFixField: (path: string) => void;
  onFixQuestion: (questionId: string) => void;
  onDismiss: () => void;
};

export function SarExportBlocked({
  sar,
  blocked,
  ...actions
}: { sar: Sar; blocked: SarBlockedExport | null } & SarExportBlockedActions) {
  const { data: schema } = useSarSchemaQuery(sar.formatKey);
  const { data: questions, isLoading: questionsLoading } = useSarQuestionsQuery(sar);
  const ref = useRef<HTMLDivElement>(null);
  const shownBefore = useRef(blocked);

  // One already shown on another step must not scroll: it would fight the scroll to the field its Fix link opens.
  useEffect(() => {
    if (blocked && blocked !== shownBefore.current) {
      ref.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    shownBefore.current = blocked;
  }, [blocked]);

  const groups = useMemo(
    () =>
      blocked && schema
        ? groupSarExportBlockers({
            draft: buildSarDraft(schema, sar),
            schema,
            sar,
            refusalIssues: blocked.version === sar.version ? blocked.issues : [],
            questions: questions ?? [],
          })
        : [],
    [blocked, questions, sar, schema],
  );

  const hidden =
    blocked !== null &&
    schema !== undefined &&
    groups.length === 0 &&
    (blocked.version !== sar.version || blocked.issues.some((issue) => issue.severity === 'blocking'));
  const resolved = hidden && !questionsLoading;
  const { onDismiss } = actions;
  useEffect(() => {
    if (resolved) onDismiss();
  }, [onDismiss, resolved]);

  if (!blocked || hidden || isSarLocked(sar)) return null;
  return (
    <div ref={ref}>
      <SarExportBlockedCard
        groups={groups}
        questionTextOf={(text) => sarQuestionPlainText(schema, sar, text)}
        {...actions}
      />
    </div>
  );
}

function SarExportBlockedCard({
  groups,
  questionTextOf,
  onFixField,
  onFixQuestion,
  onDismiss,
}: { groups: SarExportBlockerGroup[]; questionTextOf: (text: string) => string } & SarExportBlockedActions) {
  const { t } = useTranslation(['sar']);
  const total = groups.reduce((sum, group) => sum + group.blockers.length, 0);

  return (
    <Callout
      color="red"
      align="start"
      icon="error"
      iconColor="red"
      bordered
      role="alert"
      aria-label={t('sar:export.blocked.title')}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-md">
        <div className="flex items-start justify-between gap-sm">
          <div className="flex flex-col gap-2xs">
            <div className="flex items-center gap-xs">
              <Typo variant="subtitle1" className="text-red-primary">
                {t('sar:export.blocked.title')}
              </Typo>
              {total > 0 ? (
                <Tag color="red" size="small">
                  {total}
                </Tag>
              ) : null}
            </div>
            <p className="text-s text-grey-secondary">{t('sar:export.blocked.description')}</p>
          </div>
          <Button
            variant="secondary"
            appearance="link"
            mode="icon"
            size="small"
            aria-label={t('sar:export.blocked.close')}
            onClick={onDismiss}
          >
            <Icon icon="cross" className="size-4" />
          </Button>
        </div>

        {groups.length === 0 ? (
          <p className="text-s text-red-primary">{t('sar:refusal.sar_export_blocked')}</p>
        ) : (
          <div className="flex flex-col gap-sm">
            {groups.map((group) => (
              <Card key={group.key} className="flex flex-col gap-xs p-sm">
                <div className="flex items-center gap-xs">
                  <Typo variant="subtitle2">{group.label ?? t('sar:export.blocked.other_section')}</Typo>
                  <Tag color="red" size="xs">
                    {group.blockers.length}
                  </Tag>
                </div>
                <ul className="flex flex-col gap-xs">
                  {group.blockers.map((blocker) => (
                    <BlockerRow
                      key={blocker.key}
                      blocker={blocker}
                      message={blocker.kind === 'question' ? questionTextOf(blocker.message) : blocker.message}
                      onFixField={onFixField}
                      onFixQuestion={onFixQuestion}
                    />
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Callout>
  );
}

function BlockerRow({
  blocker,
  message,
  onFixField,
  onFixQuestion,
}: {
  blocker: SarExportBlocker;
  message: string;
  onFixField: (path: string) => void;
  onFixQuestion: (questionId: string) => void;
}) {
  const { t } = useTranslation(['sar']);
  const [expanded, setExpanded] = useState(false);
  const isLong = message.length > LONG_MESSAGE_LIMIT;
  const shownMessage = isLong && !expanded ? `${message.slice(0, LONG_MESSAGE_LIMIT).trimEnd()}…` : message;

  return (
    <li className="border-grey-border flex items-start justify-between gap-md border-t pt-xs first:border-t-0 first:pt-0">
      <div className="flex min-w-0 flex-1 flex-col gap-2xs text-xs">
        <div className="flex flex-wrap items-center gap-xs">
          {blocker.kind === 'question' ? (
            <Tag color="purple" size="small">
              {t('sar:draft.question.label')}
            </Tag>
          ) : (
            <span className="font-medium">{blocker.label}</span>
          )}
        </div>
        <p
          className="text-grey-secondary break-words"
          title={message === blocker.message ? undefined : blocker.message}
        >
          {shownMessage}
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
      </div>
      <Button
        variant="primary"
        appearance="link"
        size="small"
        className="shrink-0"
        onClick={() => {
          if (blocker.kind === 'issue') onFixField(blocker.path);
          else onFixQuestion(blocker.questionId);
        }}
      >
        {t('sar:export.blocked.fix')}
      </Button>
    </li>
  );
}
