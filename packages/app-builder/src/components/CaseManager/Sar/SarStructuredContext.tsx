import { Callout } from '@app-builder/components/Callout';
import {
  type Sar,
  type SarIssue,
  type SarStructuredContext as SarStructuredContextData,
  type SarStructuredContextProposal,
  type SarStructuredContextSection,
  type SarStructuredContextSectionKey,
  sarAnalysisText,
} from '@app-builder/models/sar';
import { isSarDraftReadOnly, sarValueStatus } from '@app-builder/models/sar-draft';
import { type SarSchemaField } from '@app-builder/models/sar-schema';
import { useMarkSarReviewedMutation } from '@app-builder/queries/sar/draft';
import { useSarAction } from '@app-builder/queries/sar/sar-write';
import { clearSarFailedWrite, SAR_INPUT_TEXT_WRITE_KEY } from '@app-builder/queries/sar/save-state';
import {
  sarStructuredContextWriteKey,
  useRewriteSarStructuredContextMutation,
  useUpdateSarStructuredContextMutation,
} from '@app-builder/queries/sar/structured-context';
import { useUpdateSarInputTextMutation } from '@app-builder/queries/sar/update-input-text';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Tag, type TagProps } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { useSarEditGuard } from './useSarEditGuard';

export function SarStructuredContext({ sar, field }: { sar: Sar; field: SarSchemaField }) {
  const { structuredContext: enabled } = useSarCapabilities();
  if (enabled && sar.structuredContext) {
    return <TwoSectionStructuredContext sar={sar} field={field} structuredContext={sar.structuredContext} />;
  }
  return <SingleAnalysisFallback sar={sar} field={field} />;
}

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

export function SarAnalysisEditor({ sar, field, actions }: { sar: Sar; field: SarSchemaField; actions: ReactNode }) {
  const { t } = useTranslation(['sar']);
  const { structuredContext: enabled } = useSarCapabilities();
  if (enabled && sar.structuredContext) {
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
  return (
    <SingleAnalysisSection
      sar={sar}
      field={field}
      inputId="sar-inputs-analysis"
      hint={t('sar:inputs.analysis.hint')}
      actions={actions}
    />
  );
}

function SingleAnalysisFallback({ sar, field }: { sar: Sar; field: SarSchemaField }) {
  const { t } = useTranslation(['sar']);
  return (
    <section className="flex flex-col gap-md p-md">
      <Callout color="purple" icon="lightbulb">
        {t('sar:draft.context_help')}
      </Callout>
      <SingleAnalysisSection sar={sar} field={field} inputId="sar-summary" />
    </section>
  );
}

function SingleAnalysisSection({
  sar,
  field,
  inputId,
  hint,
  actions,
}: {
  sar: Sar;
  field: SarSchemaField;
  inputId: string;
  hint?: string;
  actions?: ReactNode;
}) {
  const { t } = useTranslation(['sar']);
  const save = useUpdateSarInputTextMutation(sar);
  const accept = useMarkSarReviewedMutation(sar);
  const value = sar.values[field.template];
  const saved = (sar.inputText.trim() ? sar.inputText : value?.value) || sar.narrativeDraft;
  const status = sar.inputText.trim() ? 'human' : sarValueStatus(value ?? null);
  const tag: { color: TagProps['color']; label: string } | null =
    status === 'human'
      ? { color: 'grey', label: t('sar:draft.status.human') }
      : status === 'accepted'
        ? { color: 'green', label: t('sar:draft.status.accepted') }
        : saved
          ? { color: 'purple', label: t('sar:draft.by_case_agent') }
          : null;

  return (
    <ContextTextSection
      sar={sar}
      inputId={inputId}
      title={t('sar:draft.analysis')}
      hint={hint}
      rows={14}
      saved={saved}
      maxLength={field.maxLength}
      writeKey={SAR_INPUT_TEXT_WRITE_KEY}
      tag={tag}
      canAccept={status === 'case_agent'}
      saving={save.isPending}
      busy={save.isPending || accept.isPending}
      issues={sar.issues.filter((issue) => issue.path === field.template)}
      onSave={(next) => save.mutateAsync(next)}
      onAccept={() => accept.mutateAsync([field.template])}
      headerExtra={actions}
    />
  );
}

function TwoSectionStructuredContext({
  sar,
  field,
  structuredContext,
}: {
  sar: Sar;
  field: SarSchemaField;
  structuredContext: SarStructuredContextData;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const legacyAnalysis =
    (sar.inputText.trim() ? sar.inputText : sar.values[field.template]?.value) || sar.narrativeDraft;
  const savedAnalysis = structuredContext.analysis.text || legacyAnalysis;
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
  const busy = readOnly || update.isPending;
  const writeKey = sarStructuredContextWriteKey(sectionKey);
  const tag: { color: TagProps['color']; label: string } | null =
    section.origin === 'manual'
      ? { color: 'grey', label: t('sar:draft.status.human') }
      : section.reviewed
        ? { color: 'green', label: t('sar:draft.status.accepted') }
        : saved
          ? { color: 'purple', label: t('sar:draft.by_case_agent') }
          : null;

  async function handleRewrite() {
    if (readOnly || rewrite.isPending) return;
    const nextProposal = await runAction(() => rewrite.mutateAsync({ section: sectionKey }));
    if (nextProposal) setProposal(nextProposal);
  }

  async function handleApplyProposal() {
    if (!proposal || busy) return;
    const updated = await runAction(() => update.mutateAsync({ section: sectionKey, text: proposal.proposedText }));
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
      busy={update.isPending}
      issues={sar.issues.filter((issue) => issue.path === `structured_context.${sectionKey}`)}
      onSave={async (next) => {
        const updated = await update.mutateAsync({ section: sectionKey, text: next });
        if (updated) onLengthChange?.(null);
        return updated;
      }}
      onAccept={() => update.mutateAsync({ section: sectionKey, accept: true })}
      onLengthChange={onLengthChange}
      headerExtra={
        <>
          {actions}
          {rewriteSupported && !readOnly ? (
            <Button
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
                <Button size="small" variant="primary" disabled={busy} onClick={() => void handleApplyProposal()}>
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
  dataSection?: SarStructuredContextSectionKey;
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
  onSave: (next: string) => Promise<Sar | null>;
  onAccept: () => Promise<Sar | null>;
  onLengthChange?: (length: number | null) => void;
  headerExtra?: ReactNode;
  afterTextarea?: (isDirty: boolean) => ReactNode;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const queryClient = useQueryClient();
  const runAction = useSarAction();
  const [edit, setEdit] = useState<string | null>(null);
  const prevResetRef = useRef({ sarId: sar.id, resetVersion });

  useEffect(() => {
    if (prevResetRef.current.sarId !== sar.id || prevResetRef.current.resetVersion !== resetVersion) {
      prevResetRef.current = { sarId: sar.id, resetVersion };
      setEdit(null);
    }
  }, [sar.id, resetVersion]);

  const text = edit ?? saved;
  const readOnly = isSarDraftReadOnly(sar);
  const isDirty = !readOnly && edit !== null && edit !== saved;
  const disabled = readOnly || busy;

  async function saveDraft(): Promise<boolean> {
    if (readOnly || edit === null || edit === saved) return true;
    const currentEdit = edit;
    const updated = await runAction(() => onSave(currentEdit));
    if (!updated) return false;
    setEdit((latest) => (latest === currentEdit ? null : latest));
    return true;
  }

  useSarEditGuard(isDirty, { sarId: sar.id, flush: saveDraft, outsideFacts: true });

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
              size="small"
              variant="primary"
              disabled={disabled}
              aria-busy={saving || undefined}
              onClick={() => void saveDraft()}
            >
              {saving ? <Icon icon="spinner" className="size-3.5 animate-spin" aria-hidden /> : null}
              {t('common:save')}
            </Button>
          ) : canAccept ? (
            <Button size="small" variant="primary" disabled={disabled} onClick={() => void runAction(() => onAccept())}>
              {t('sar:draft.value.accept')}
            </Button>
          ) : null}
        </div>
      </div>

      {hint ? <p className="text-xs text-grey-secondary">{hint}</p> : null}

      <div className="relative">
        <textarea
          id={inputId}
          style={{ minHeight: `${rows}lh` }}
          className="field-sizing-content text-s text-grey-primary disabled:bg-grey-background border-grey-border focus:border-purple-primary block max-h-[60vh] w-full resize-none overflow-y-auto rounded-sm border p-sm pb-xl font-medium outline-hidden"
          value={text}
          disabled={disabled}
          maxLength={maxLength ?? undefined}
          onChange={(e) => {
            const next = e.target.value;
            setEdit(next);
            onLengthChange?.(next.length);
            if (next === saved) clearSarFailedWrite(queryClient, sar.id, writeKey);
          }}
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
