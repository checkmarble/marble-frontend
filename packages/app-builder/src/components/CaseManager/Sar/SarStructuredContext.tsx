import { Callout } from '@app-builder/components/Callout';
import {
  type Sar,
  type SarStructuredContext as SarStructuredContextData,
  type SarStructuredContextProposal,
  type SarStructuredContextSection,
  type SarStructuredContextSectionKey,
} from '@app-builder/models/sar';
import { isSarDraftReadOnly, sarValueStatus } from '@app-builder/models/sar-draft';
import { type SarSchemaField } from '@app-builder/models/sar-schema';
import { useMarkSarReviewedMutation } from '@app-builder/queries/sar/draft';
import { clearSarFailedWrite, SAR_INPUT_TEXT_WRITE_KEY } from '@app-builder/queries/sar/save-state';
import {
  sarStructuredContextWriteKey,
  useRewriteSarStructuredContextMutation,
  useUpdateSarStructuredContextMutation,
} from '@app-builder/queries/sar/structured-context';
import { useUpdateSarInputTextMutation } from '@app-builder/queries/sar/update-input-text';
import { useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useQueryClient } from '@tanstack/react-query';
import { isRedirect } from '@tanstack/react-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, Tag, type TagProps, TextArea } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { useSarEditGuard } from './useSarEditGuard';

export function SarStructuredContext({ sar, field }: { sar: Sar; field: SarSchemaField }) {
  const { structuredContext: enabled } = useSarCapabilities();
  if (enabled && sar.structuredContext) {
    return <TwoSectionStructuredContext sar={sar} field={field} structuredContext={sar.structuredContext} />;
  }
  return <SingleAnalysisFallback sar={sar} field={field} />;
}

function SingleAnalysisFallback({ sar, field }: { sar: Sar; field: SarSchemaField }) {
  const { t } = useTranslation(['sar', 'common']);
  const queryClient = useQueryClient();
  const save = useUpdateSarInputTextMutation(sar);
  const accept = useMarkSarReviewedMutation(sar);
  const value = sar.values[field.template];
  const saved = (sar.inputText.trim() ? sar.inputText : value?.value) || sar.narrativeDraft;
  const [edit, setEdit] = useState<string | null>(null);
  const prevSarIdRef = useRef(sar.id);

  useEffect(() => {
    if (prevSarIdRef.current !== sar.id) {
      prevSarIdRef.current = sar.id;
      setEdit(null);
    }
  }, [sar.id]);

  const text = edit ?? saved;
  const readOnly = isSarDraftReadOnly(sar);
  const isDirty = !readOnly && edit !== null && edit !== saved;
  const disabled = readOnly || save.isPending || accept.isPending;
  const issues = sar.issues.filter((issue) => issue.path === field.template);
  const status = sar.inputText.trim() ? 'human' : sarValueStatus(value ?? null);
  const tag: { color: TagProps['color']; label: string } | null =
    status === 'human'
      ? { color: 'grey', label: t('sar:draft.status.human') }
      : status === 'accepted'
        ? { color: 'green', label: t('sar:draft.status.accepted') }
        : saved
          ? { color: 'purple', label: t('sar:draft.by_case_agent') }
          : null;

  const editRef = useRef(edit);
  editRef.current = edit;
  const savedRef = useRef(saved);
  savedRef.current = saved;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  const saveDraft = useCallback(async (): Promise<boolean> => {
    if (readOnlyRef.current) return true;
    const currentEdit = editRef.current;
    if (currentEdit === null || currentEdit === savedRef.current) return true;
    try {
      const updated = await save.mutateAsync(currentEdit);
      if (!updated) return false;
      setEdit((latest) => (latest === currentEdit ? null : latest));
      return true;
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
      return false;
    }
  }, [save, t]);

  useSarEditGuard(isDirty, {
    sarId: sar.id,
    flush: saveDraft,
    outsideFacts: true,
  });

  const handleAccept = async () => {
    try {
      await accept.mutateAsync([field.template]);
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  };

  return (
    <section className="flex flex-col gap-md p-md">
      <Callout color="purple" icon="lightbulb">
        {t('sar:draft.context_help')}
      </Callout>
      <div className="flex flex-wrap items-center gap-sm">
        <label htmlFor="sar-summary" className="font-semibold">
          {t('sar:draft.analysis')}
        </label>
        {tag ? (
          <Tag color={tag.color} size="small">
            {tag.label}
          </Tag>
        ) : null}
        <div className="ms-auto flex gap-sm">
          {edit !== null && edit !== saved ? (
            <Button
              size="small"
              variant="primary"
              disabled={disabled}
              aria-busy={save.isPending || undefined}
              onClick={() => void saveDraft()}
            >
              {save.isPending ? <Icon icon="spinner" className="size-3.5 animate-spin" aria-hidden /> : null}
              {t('common:save')}
            </Button>
          ) : status === 'case_agent' ? (
            <Button size="small" variant="primary" disabled={disabled} onClick={() => void handleAccept()}>
              {t('sar:draft.value.accept')}
            </Button>
          ) : null}
        </div>
      </div>
      <div className="relative">
        <TextArea
          id="sar-summary"
          rows={14}
          className="pb-xl"
          value={text}
          disabled={disabled}
          maxLength={field.maxLength ?? undefined}
          onChange={(e) => {
            const next = e.target.value;
            setEdit(next);
            if (next === saved) {
              clearSarFailedWrite(queryClient, sar.id, SAR_INPUT_TEXT_WRITE_KEY);
            }
          }}
        />
        <span className="absolute end-md bottom-sm text-xs text-grey-secondary">
          {field.maxLength
            ? t('sar:draft.counter_max', { length: text.length, max: field.maxLength })
            : t('sar:draft.counter', { length: text.length })}
        </span>
      </div>
      {issues.map((issue) => (
        <Callout
          key={`${issue.path}/${issue.code}`}
          color={issue.severity === 'blocking' ? 'red' : 'orange'}
          icon="error"
        >
          {issue.message}
        </Callout>
      ))}
    </section>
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
  const { t } = useTranslation(['sar']);
  const legacyAnalysis =
    (sar.inputText.trim() ? sar.inputText : sar.values[field.template]?.value) || sar.narrativeDraft;
  const savedAnalysis = structuredContext.analysis.text || legacyAnalysis;
  const savedActions = structuredContext.actions.text;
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
          {t('sar:draft.structured_context.help')}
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

      <StructuredContextSectionEditor
        sar={sar}
        sectionKey="actions"
        inputId="sar-actions"
        title={t('sar:draft.actions')}
        hint={t('sar:draft.structured_context.actions_hint')}
        section={structuredContext.actions}
        saved={savedActions}
        rewriteSupported={structuredContext.rewriteSupported}
        onLengthChange={(len) => setLengths((prev) => ({ ...prev, actions: len }))}
      />

      {generalIssues.map((issue) => (
        <Callout
          key={`${issue.path}/${issue.code}`}
          color={issue.severity === 'blocking' ? 'red' : 'orange'}
          icon="error"
        >
          {issue.message}
        </Callout>
      ))}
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
}: {
  sar: Sar;
  sectionKey: SarStructuredContextSectionKey;
  inputId: string;
  title: string;
  hint: string;
  section: SarStructuredContextSection;
  saved: string;
  rewriteSupported: boolean;
  onLengthChange: (length: number | null) => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const queryClient = useQueryClient();
  const update = useUpdateSarStructuredContextMutation(sar);
  const rewrite = useRewriteSarStructuredContextMutation(sar);
  const [edit, setEdit] = useState<string | null>(null);
  const [proposal, setProposal] = useState<SarStructuredContextProposal | null>(null);
  const prevSarIdRef = useRef(sar.id);

  useEffect(() => {
    if (prevSarIdRef.current !== sar.id) {
      prevSarIdRef.current = sar.id;
      setEdit(null);
      setProposal(null);
    }
  }, [sar.id]);

  const text = edit ?? saved;
  const readOnly = isSarDraftReadOnly(sar);
  const isDirty = !readOnly && edit !== null && edit !== saved;
  const busy = readOnly || update.isPending;
  const sectionIssues = sar.issues.filter((issue) => issue.path === `structured_context.${sectionKey}`);

  const tag: { color: TagProps['color']; label: string } | null =
    section.origin === 'manual'
      ? { color: 'grey', label: t('sar:draft.status.human') }
      : section.reviewed
        ? { color: 'green', label: t('sar:draft.status.accepted') }
        : saved
          ? { color: 'purple', label: t('sar:draft.by_case_agent') }
          : null;
  const canAccept = !readOnly && !isDirty && section.origin === 'llm' && !section.reviewed && saved.trim() !== '';

  const editRef = useRef(edit);
  editRef.current = edit;
  const savedRef = useRef(saved);
  savedRef.current = saved;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  const saveDraft = useCallback(async (): Promise<boolean> => {
    if (readOnlyRef.current) return true;
    const currentEdit = editRef.current;
    if (currentEdit === null || currentEdit === savedRef.current) return true;
    try {
      const updated = await update.mutateAsync({ section: sectionKey, text: currentEdit });
      if (!updated) return false;
      setEdit((latest) => (latest === currentEdit ? null : latest));
      onLengthChange(null);
      return true;
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
      return false;
    }
  }, [onLengthChange, sectionKey, t, update]);

  useSarEditGuard(isDirty, {
    sarId: sar.id,
    flush: saveDraft,
    outsideFacts: true,
  });

  async function handleAccept() {
    if (busy || !canAccept) return;
    try {
      await update.mutateAsync({ section: sectionKey, accept: true });
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  }

  async function handleRewrite() {
    if (readOnly || rewrite.isPending) return;
    try {
      const nextProposal = await rewrite.mutateAsync({ section: sectionKey });
      if (nextProposal) setProposal(nextProposal);
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  }

  // A failed Apply stays queued for Retry: once dismissed, the proposal must not land later.
  function handleDismissProposal() {
    setProposal(null);
    if (!isDirty) clearSarFailedWrite(queryClient, sar.id, sarStructuredContextWriteKey(sectionKey));
  }

  async function handleApplyProposal() {
    if (!proposal || busy) return;
    try {
      const updated = await update.mutateAsync({ section: sectionKey, text: proposal.proposedText });
      if (!updated) return;
      setEdit(null);
      setProposal(null);
      onLengthChange(null);
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  }

  return (
    <div className="flex flex-col gap-sm" data-sar-context-section={sectionKey}>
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
          {isDirty ? (
            <Button
              size="small"
              variant="primary"
              disabled={busy}
              aria-busy={update.isPending || undefined}
              onClick={() => void saveDraft()}
            >
              {update.isPending ? <Icon icon="spinner" className="size-3.5 animate-spin" aria-hidden /> : null}
              {t('common:save')}
            </Button>
          ) : canAccept ? (
            <Button size="small" variant="primary" disabled={busy} onClick={() => void handleAccept()}>
              {t('sar:draft.value.accept')}
            </Button>
          ) : null}
        </div>
      </div>

      <p className="text-xs text-grey-secondary">{hint}</p>

      <div className="relative">
        <TextArea
          id={inputId}
          rows={sectionKey === 'analysis' ? 10 : 6}
          className="pb-xl"
          value={text}
          disabled={busy}
          maxLength={section.maxLength ?? undefined}
          onChange={(e) => {
            const next = e.target.value;
            setEdit(next);
            onLengthChange(next.length);
            if (next === saved) {
              clearSarFailedWrite(queryClient, sar.id, sarStructuredContextWriteKey(sectionKey));
            }
          }}
        />
        <span className="absolute end-md bottom-sm text-xs text-grey-secondary">
          {section.maxLength
            ? t('sar:draft.counter_max', { length: text.length, max: section.maxLength })
            : t('sar:draft.counter', { length: text.length })}
        </span>
      </div>

      {proposal ? (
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
              <Button size="small" variant="secondary" disabled={busy} onClick={handleDismissProposal}>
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
      ) : null}

      {sectionIssues.map((issue) => (
        <Callout
          key={`${issue.path}/${issue.code}`}
          color={issue.severity === 'blocking' ? 'red' : 'orange'}
          icon="error"
        >
          {issue.message}
        </Callout>
      ))}
    </div>
  );
}
