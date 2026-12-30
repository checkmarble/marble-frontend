import { Callout } from '@app-builder/components/Callout';
import {
  type Sar,
  type SarIssue,
  type SarStructuredContextProposal,
  type SarStructuredContextSection,
  type SarStructuredContextSectionKey,
  sarAnalysisText,
} from '@app-builder/models/sar';
import { isSarDraftReadOnly } from '@app-builder/models/sar-draft';
import { type SarSchemaField } from '@app-builder/models/sar-schema';
import { useSarAction } from '@app-builder/queries/sar/sar-write';
import { clearSarFailedWrite } from '@app-builder/queries/sar/save-state';
import {
  sarStructuredContextWriteKey,
  useRewriteSarStructuredContextMutation,
  useUpdateSarStructuredContextMutation,
} from '@app-builder/queries/sar/structured-context';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Tag, type TagProps } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { useSarEditGuard } from './useSarEditGuard';

function SarIssueCallouts({ issues }: { issues: SarIssue[] }) {
  return (
    <>
      {issues.map((issue) => (
        <Callout
          key={`${issue.path}/${issue.code}`}
          color={issue.severity === 'blocking' ? 'red' : 'orange'}
          icon="error"
        >
          {issue.message}
        </Callout>
      ))}
    </>
  );
}

export function SarAnalysisEditor({ sar, actions }: { sar: Sar; actions: ReactNode }) {
  const { t } = useTranslation(['sar']);
  return (
    <StructuredContextSectionEditor
      sar={sar}
      sectionKey="analysis"
      inputId="sar-inputs-analysis"
      title={t('sar:draft.analysis')}
      hint={t('sar:inputs.analysis.hint')}
      section={sar.structuredContext.analysis}
      saved={sarAnalysisText(sar)}
      rewriteSupported={sar.structuredContext.rewriteSupported}
      actions={actions}
    />
  );
}

export function SarStructuredContext({ sar, field }: { sar: Sar; field: SarSchemaField }) {
  const { t } = useTranslation(['sar', 'common']);
  const { structuredContext } = sar;
  const savedAnalysis = structuredContext.analysis.text;
  const actionsSection = structuredContext.actions;
  const savedActions = actionsSection?.text ?? '';
  const [lengths, setLengths] = useState<{ analysis: number | null; actions: number | null }>({
    analysis: null,
    actions: null,
  });

  const composedMax = structuredContext.composedMaxLength ?? field.maxLength;
  const liveLength =
    lengths.analysis === null && lengths.actions === null && structuredContext.composedLength !== null
      ? structuredContext.composedLength
      : (lengths.analysis ?? savedAnalysis.length) + (lengths.actions ?? savedActions.length);
  const composedOverLimit = composedMax !== null && liveLength > composedMax;

  const generalIssues = sar.issues.filter(
    (issue) => issue.path === field.template || issue.path === 'structured_context',
  );

  return (
    <section className="flex flex-col gap-lg p-md">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <Callout color="purple" icon="lightbulb" className="flex-1">
          {actionsSection
            ? t('sar:draft.structured_context.help')
            : t('sar:draft.structured_context.help_analysis_only')}
        </Callout>
        {composedMax !== null ? (
          <Tag color={composedOverLimit ? 'red' : 'grey'} size="small">
            {t('sar:draft.structured_context.composed_counter', { length: liveLength, max: composedMax })}
          </Tag>
        ) : null}
      </div>

      {composedOverLimit ? (
        <Callout color="red" icon="error" iconColor="red" bordered role="alert">
          {t('sar:draft.structured_context.over_limit', { length: liveLength, max: composedMax })}
        </Callout>
      ) : null}

      <StructuredContextSectionEditor
        sar={sar}
        sectionKey="analysis"
        inputId="sar-summary"
        title={t('sar:draft.analysis')}
        hint={t('sar:draft.structured_context.analysis_hint')}
        section={structuredContext.analysis}
        saved={savedAnalysis}
        rewriteSupported={structuredContext.rewriteSupported}
        onLengthChange={(len) => setLengths((prev) => ({ ...prev, analysis: len }))}
      />

      {actionsSection ? (
        <StructuredContextSectionEditor
          sar={sar}
          sectionKey="actions"
          inputId="sar-actions"
          title={t('common:actions')}
          hint={t('sar:draft.structured_context.actions_hint')}
          section={actionsSection}
          saved={savedActions}
          rewriteSupported={structuredContext.rewriteSupported}
          onLengthChange={(len) => setLengths((prev) => ({ ...prev, actions: len }))}
        />
      ) : null}

      <SarIssueCallouts issues={generalIssues} />
    </section>
  );
}

function StructuredContextSectionEditor({
  sar,
  sectionKey,
  inputId,
  title,
  hint,
  section,
  saved,
  rewriteSupported,
  onLengthChange,
  actions,
}: {
  sar: Sar;
  sectionKey: SarStructuredContextSectionKey;
  inputId: string;
  title: string;
  hint: string;
  section: SarStructuredContextSection;
  saved: string;
  rewriteSupported: boolean;
  onLengthChange?: (length: number | null) => void;
  actions?: ReactNode;
}) {
  const { t } = useTranslation(['sar']);
  const queryClient = useQueryClient();
  const runAction = useSarAction();
  const update = useUpdateSarStructuredContextMutation(sar);
  // Apart from the text saves: a blur starts one, and must not disable the control being clicked.
  const decide = useUpdateSarStructuredContextMutation(sar);
  const rewrite = useRewriteSarStructuredContextMutation(sar);
  const [proposal, setProposal] = useState<SarStructuredContextProposal | null>(null);
  const [resetVersion, setResetVersion] = useState(0);
  const prevSarIdRef = useRef(sar.id);

  useEffect(() => {
    if (prevSarIdRef.current !== sar.id) {
      prevSarIdRef.current = sar.id;
      setProposal(null);
    }
  }, [sar.id]);

  const readOnly = isSarDraftReadOnly(sar);
  const busy = readOnly || decide.isPending;
  const writeKey = sarStructuredContextWriteKey(sectionKey);
  const tag: { color: TagProps['color']; label: string } | null = !saved
    ? null
    : section.origin === 'manual'
      ? { color: 'grey', label: t('sar:draft.status.human') }
      : section.reviewed
        ? { color: 'green', label: t('sar:draft.status.accepted') }
        : { color: 'purple', label: t('sar:draft.by_case_agent') };

  async function handleRewrite() {
    if (readOnly || rewrite.isPending) return;
    const nextProposal = await runAction(() => rewrite.mutateAsync({ section: sectionKey }));
    if (nextProposal) setProposal(nextProposal);
  }

  async function handleApplyProposal() {
    if (!proposal || busy) return;
    const updated = await runAction(() => decide.mutateAsync({ section: sectionKey, text: proposal.proposedText }));
    if (!updated) return;
    setProposal(null);
    setResetVersion((v) => v + 1);
    onLengthChange?.(null);
  }

  return (
    <ContextTextSection
      sar={sar}
      dataSection={sectionKey}
      inputId={inputId}
      title={title}
      hint={hint}
      rows={sectionKey === 'analysis' ? 10 : 6}
      saved={saved}
      maxLength={section.maxLength}
      writeKey={writeKey}
      resetVersion={resetVersion}
      tag={tag}
      canAccept={!readOnly && section.origin === 'llm' && !section.reviewed && saved.trim() !== ''}
      saving={update.isPending}
      busy={decide.isPending}
      issues={sar.issues.filter((issue) => issue.path === `structured_context.${sectionKey}`)}
      onSave={(text, isObsolete) => update.mutateAsync({ section: sectionKey, text, isObsolete })}
      onAccept={() => decide.mutateAsync({ section: sectionKey, accept: true })}
      onLengthChange={onLengthChange}
      headerExtra={
        <>
          {actions}
          {rewriteSupported && !readOnly ? (
            <Button
              data-test="sar-context-rewrite"
              size="small"
              variant="secondary"
              disabled={busy || rewrite.isPending}
              aria-busy={rewrite.isPending || undefined}
              onClick={() => void handleRewrite()}
            >
              <Icon
                icon={rewrite.isPending ? 'spinner' : 'ai-stars'}
                className={rewrite.isPending ? 'size-3.5 animate-spin' : 'size-3.5'}
                aria-hidden
              />
              {t('sar:draft.structured_context.revise')}
            </Button>
          ) : null}
        </>
      }
      afterTextarea={(isDirty) =>
        proposal ? (
          <Card
            as="section"
            color="purple"
            aria-label={t('sar:draft.structured_context.proposal_title', { section: title })}
            className="flex flex-col gap-sm p-md text-s"
          >
            <div className="flex flex-wrap items-center justify-between gap-sm">
              <span className="flex items-center gap-xs font-medium text-purple-primary">
                <Icon icon="ai-stars" className="size-4" aria-hidden />
                {t('sar:draft.structured_context.proposal_title', { section: title })}
              </span>
              <div className="flex items-center gap-sm">
                <Button
                  size="small"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    // A failed Apply stays queued for Retry: once dismissed, the proposal must not land later.
                    setProposal(null);
                    if (!isDirty) clearSarFailedWrite(queryClient, sar.id, writeKey);
                  }}
                >
                  {t('sar:draft.structured_context.dismiss_proposal')}
                </Button>
                <Button
                  data-test="sar-context-apply-proposal"
                  size="small"
                  variant="primary"
                  disabled={busy}
                  onClick={() => void handleApplyProposal()}
                >
                  {t('sar:draft.structured_context.apply_proposal')}
                </Button>
              </div>
            </div>
            {proposal.rationale ? <p className="text-xs text-grey-secondary">{proposal.rationale}</p> : null}
            <p dir="auto" className="bg-surface-card rounded-md p-sm text-s whitespace-pre-wrap break-words">
              {proposal.proposedText}
            </p>
          </Card>
        ) : null
      }
    />
  );
}

function ContextTextSection({
  sar,
  dataSection,
  inputId,
  title,
  hint,
  rows,
  saved,
  maxLength,
  writeKey,
  resetVersion = 0,
  tag,
  canAccept,
  saving,
  busy,
  issues,
  onSave,
  onAccept,
  onLengthChange,
  headerExtra,
  afterTextarea,
}: {
  sar: Sar;
  dataSection: SarStructuredContextSectionKey;
  inputId: string;
  title: string;
  hint?: string;
  rows: number;
  saved: string;
  maxLength: number | null;
  writeKey: string;
  resetVersion?: number;
  tag: { color: TagProps['color']; label: string } | null;
  canAccept: boolean;
  saving: boolean;
  busy: boolean;
  issues: SarIssue[];
  onSave: (next: string, isObsolete: (savedText: string) => boolean) => Promise<Sar | null>;
  onAccept: () => Promise<Sar | null>;
  onLengthChange?: (length: number | null) => void;
  headerExtra?: ReactNode;
  afterTextarea?: (isDirty: boolean) => ReactNode;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const queryClient = useQueryClient();
  const runAction = useSarAction();
  const [edit, setEditState] = useState<string | null>(null);
  const latestEdit = useRef<string | null>(null);
  const savesInFlight = useRef<{ text: string; result: Promise<boolean> }[]>([]);
  // Texts whose save threw: each may have landed, so the cached text is not trusted until a save is answered.
  const unconfirmed = useRef<string[]>([]);
  const prevResetRef = useRef({ sarId: sar.id, resetVersion });

  function setEdit(next: string | null) {
    latestEdit.current = next;
    setEditState(next);
  }

  function dropEdit() {
    setEdit(null);
    onLengthChange?.(null);
  }

  useEffect(() => {
    if (prevResetRef.current.sarId !== sar.id || prevResetRef.current.resetVersion !== resetVersion) {
      prevResetRef.current = { sarId: sar.id, resetVersion };
      setEdit(null);
    }
  }, [sar.id, resetVersion]);

  const text = edit ?? saved;
  const readOnly = isSarDraftReadOnly(sar);
  const isDirty = !readOnly && edit !== null;
  const disabled = readOnly || busy;

  function saveDraft(): Promise<boolean> {
    const next = latestEdit.current;
    if (readOnly || next === null) return Promise.resolve(true);
    const newest = savesInFlight.current.at(-1);
    if (newest?.text === next) return newest.result;
    if (next === saved && !newest && unconfirmed.current.length === 0) {
      dropEdit();
      clearSarFailedWrite(queryClient, sar.id, writeKey);
      return Promise.resolve(true);
    }
    // Back to the saved text: only needed if one of the saves it takes back has landed.
    const takenBack =
      next === saved ? [...unconfirmed.current, ...savesInFlight.current.map((save) => save.text)] : null;
    const save = { text: next, result: Promise.resolve(false) };
    savesInFlight.current.push(save);
    save.result = sendDraft(save, takenBack);
    return save.result;
  }

  async function sendDraft(save: { text: string }, takenBack: string[] | null): Promise<boolean> {
    let savedText = saved;
    const updated = await runAction(() =>
      onSave(save.text, (current) => {
        savedText = current;
        return takenBack !== null && (current === save.text || !takenBack.includes(current));
      }),
    );
    const isNewest = savesInFlight.current.at(-1) === save;
    savesInFlight.current = savesInFlight.current.filter((other) => other !== save);
    if (updated === undefined) {
      unconfirmed.current.push(save.text);
      return false;
    }
    unconfirmed.current = [];
    if (isNewest && latestEdit.current === (updated ? save.text : savedText)) dropEdit();
    return updated !== null;
  }

  useSarEditGuard(isDirty, {
    sarId: sar.id,
    flush: saveDraft,
    onDiscard: (discarded) => {
      if (discarded.has(writeKey)) dropEdit();
    },
    outsideFacts: true,
  });

  return (
    <div className="flex flex-col gap-sm" data-sar-context-section={dataSection}>
      <div className="flex flex-wrap items-center gap-sm">
        <label htmlFor={inputId} className="font-semibold">
          {title}
        </label>
        {tag ? (
          <Tag color={tag.color} size="small">
            {tag.label}
          </Tag>
        ) : null}
        <div className="ms-auto flex flex-wrap items-center gap-sm">
          {headerExtra}
          {isDirty ? (
            <Button
              data-test="sar-context-save"
              size="small"
              variant="primary"
              disabled={disabled || saving}
              aria-busy={saving || undefined}
              onClick={() => void saveDraft()}
            >
              {saving ? <Icon icon="spinner" className="size-3.5 animate-spin" aria-hidden /> : null}
              {t('common:save')}
            </Button>
          ) : canAccept ? (
            <Button
              data-test="sar-context-accept"
              size="small"
              variant="primary"
              disabled={disabled}
              onClick={() => void runAction(() => onAccept())}
            >
              {t('sar:draft.value.accept')}
            </Button>
          ) : null}
        </div>
      </div>

      {hint ? <p className="text-xs text-grey-secondary">{hint}</p> : null}

      <div className="relative">
        <textarea
          id={inputId}
          data-test={`sar-context-${dataSection}`}
          style={{ minHeight: `${rows}lh` }}
          className="field-sizing-content text-s text-grey-primary disabled:bg-grey-background border-grey-border focus:border-purple-primary block max-h-[60vh] w-full resize-none overflow-y-auto rounded-sm border p-sm pb-xl font-medium outline-hidden"
          value={text}
          disabled={disabled}
          maxLength={maxLength ?? undefined}
          onChange={(e) => {
            const next = e.target.value;
            if (next === saved) clearSarFailedWrite(queryClient, sar.id, writeKey);
            if (next === saved && savesInFlight.current.length === 0 && unconfirmed.current.length === 0) {
              dropEdit();
              return;
            }
            setEdit(next);
            onLengthChange?.(next.length);
          }}
          onBlur={() => void saveDraft()}
        />
        <span className="absolute end-md bottom-sm text-xs text-grey-secondary">
          {maxLength
            ? t('sar:draft.counter_max', { length: text.length, max: maxLength })
            : t('sar:draft.counter', { length: text.length })}
        </span>
      </div>

      {afterTextarea?.(isDirty)}
      <SarIssueCallouts issues={issues} />
    </div>
  );
}
