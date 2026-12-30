import { Callout } from '@app-builder/components/Callout';
import { IngestedObjectDetailModal } from '@app-builder/components/Data/IngestedObjectDetailModal';
import { ShortcutButton } from '@app-builder/components/Shortcuts/ShortcutButton';
import { useShortcuts } from '@app-builder/components/Shortcuts/shortcuts';
import { Spinner } from '@app-builder/components/Spinner';
import { isSarGenerating, isSarLocked, type Sar, type SarDraftTab, type SarObjectRef } from '@app-builder/models/sar';
import {
  buildSarDraft,
  isSarDraftReadOnly,
  isSarValueUnreviewed,
  type SarDraft,
  type SarDraftReviewField,
  type SarDraftSection,
  sarDraftReviewFields,
  sarDraftToReviewPaths,
  sarPathContains,
} from '@app-builder/models/sar-draft';
import { type SarSchema, sarInputTextField } from '@app-builder/models/sar-schema';
import {
  useAddSarItemMutation,
  useChooseSarQuestionOptionMutation,
  useMarkSarReviewedMutation,
  useRemoveSarItemMutation,
  useSarQuestionsQuery,
  useUpdateSarFieldsMutation,
} from '@app-builder/queries/sar/draft';
import { type SarBlockedExport, useCreateSarExportMutation } from '@app-builder/queries/sar/exports';
import { useStartSarReviewCheckMutation } from '@app-builder/queries/sar/generate';
import { sarQueryKey } from '@app-builder/queries/sar/sar';
import {
  dropFailedSarFieldWrites,
  dropFailedSarItemAdd,
  hasDirtySarFields,
  isSarFieldWritePending,
} from '@app-builder/queries/sar/save-state';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { type SarFieldWrite } from '@app-builder/server/sar';
import { useQueryClient } from '@tanstack/react-query';
import { isRedirect } from '@tanstack/react-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, cn, Tabs, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarCollapsible } from './SarCollapsible';
import { type SarDraftActions, SarDraftContext, type SarDraftIssueFilter, sarDraftDomId } from './SarDraftContext';
import { SarDraftNodeView } from './SarDraftNodes';
import { DraftToolbar, SAR_DRAFT_FIND_ID } from './SarDraftToolbar';
import { SarExportBlocked } from './SarExportBlockedCard';
import { SarGenerationStatus } from './SarGenerationStatus';
import { SarSaveStatusIndicator } from './SarSaveStatus';
import { SarStructuredContext } from './SarStructuredContext';
import {
  buildDraftFindItems,
  chunked,
  collectFieldIssues,
  defaultCollapsedSections,
  isHighConfidenceSuggestion,
  isReviewableRow,
  matchesFieldIssueFilter,
  resolveDraftJumpTarget,
  reviewablePrecisionOf,
  SAR_DRAFT_WRITE_CHUNK_SIZE,
  type SarDraftViewState,
  viewKey,
} from './sarDraftReview';
import { useSarInputs } from './useSarInputs';
import { useSarUndoHistory } from './useSarUndoHistory';

/** Filtering or collapsing would unmount a field editor holding unsaved text: refuse and say why. */
export function useCanHideSarFields(sarId: string): () => boolean {
  const { t } = useTranslation(['sar']);
  const client = useQueryClient();
  return useCallback(() => {
    if (!hasDirtySarFields(client, sarId)) return true;
    toast.error(t('sar:save.blocked_by_unsaved'), { id: `sar-edit-${sarId}` });
    return false;
  }, [client, sarId, t]);
}

type DraftStepProps = {
  sar: Sar;
  tab: SarDraftTab;
  onTabChange: (tab: SarDraftTab) => void;
  onBack: () => void;
  onExported: () => void;
  exportBlocked: SarBlockedExport | null;
  onExportBlockedChange: (blocked: SarBlockedExport | null) => void;
  onFixQuestion: (questionId: string) => void;
  onFocusField: (path: string) => void;
  toReviewOnly: boolean;
  onToReviewOnlyChange: (only: boolean) => void;
  jobId: string | null;
  reviewResultReady: boolean;
  onReviewJobChange: (jobId: string | null) => void;
  pendingFieldJump: { path: string; nonce: number } | null;
  onFieldJumpHandled: () => void;
};

export function SarDraftStep({
  sar,
  tab,
  onTabChange,
  onBack,
  onExported,
  exportBlocked,
  onExportBlockedChange,
  onFixQuestion,
  onFocusField,
  toReviewOnly,
  onToReviewOnlyChange,
  jobId,
  reviewResultReady,
  onReviewJobChange,
  pendingFieldJump,
  onFieldJumpHandled,
}: DraftStepProps) {
  const { t } = useTranslation(['sar', 'common']);
  const schemaQuery = useSarSchemaQuery(sar.formatKey);
  if (isSarGenerating(sar)) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto p-md">
          <SarGenerationStatus sar={sar} jobId={jobId} />
        </div>
        <footer className="border-grey-border flex shrink-0 items-center border-t px-md py-sm">
          <Button variant="secondary" onClick={onBack}>
            {t('sar:draft.back')}
          </Button>
        </footer>
      </div>
    );
  }
  if (schemaQuery.isPending) return <Spinner className="m-md size-6" />;
  if (schemaQuery.isError) return <p className="text-grey-secondary p-md">{t('common:global_error')}</p>;
  return (
    <SarDraftStepReady
      sar={sar}
      schema={schemaQuery.data}
      tab={tab}
      onTabChange={onTabChange}
      onBack={onBack}
      onExported={onExported}
      exportBlocked={exportBlocked}
      onExportBlockedChange={onExportBlockedChange}
      onFixQuestion={onFixQuestion}
      onFocusField={onFocusField}
      toReviewOnly={toReviewOnly}
      onToReviewOnlyChange={onToReviewOnlyChange}
      jobId={jobId}
      reviewResultReady={reviewResultReady}
      onReviewJobChange={onReviewJobChange}
      pendingFieldJump={pendingFieldJump}
      onFieldJumpHandled={onFieldJumpHandled}
    />
  );
}

function SarDraftStepReady({
  sar,
  schema,
  tab,
  onTabChange,
  onBack,
  onExported,
  exportBlocked,
  onExportBlockedChange,
  onFixQuestion,
  onFocusField,
  toReviewOnly,
  onToReviewOnlyChange,
  jobId,
  reviewResultReady,
  onReviewJobChange,
  pendingFieldJump,
  onFieldJumpHandled,
}: DraftStepProps & { schema: SarSchema }) {
  const { t } = useTranslation(['sar', 'common']);
  const draft = useMemo(() => buildSarDraft(schema, sar), [schema, sar]);
  const narrative = sarInputTextField(schema);
  const showContext = tab === 'context' && narrative !== null;
  const readOnly = isSarDraftReadOnly(sar);
  const [localJump, setLocalJump] = useState<{ path: string; nonce: number } | null>(null);

  const { aiAvailable } = useSarInputs();
  const startReviewCheck = useStartSarReviewCheckMutation(sar);
  const createExport = useCreateSarExportMutation(sar);

  const effectiveJump = pendingFieldJump ?? localJump;

  const isContextPath = useCallback(
    (path: string) =>
      (narrative !== null && path === narrative.template) ||
      path === 'structured_context' ||
      path === 'structured_context.analysis' ||
      path === 'structured_context.actions',
    [narrative],
  );

  useEffect(() => {
    if (!effectiveJump || isContextPath(effectiveJump.path)) return;
    if (tab !== 'facts') onTabChange('facts');
  }, [effectiveJump, isContextPath, onTabChange, tab]);

  useEffect(() => {
    if (!effectiveJump || !narrative || !isContextPath(effectiveJump.path)) return;
    if (tab !== 'context') {
      onTabChange('context');
      return;
    }
    const targetId = effectiveJump.path === 'structured_context.actions' ? 'sar-actions' : 'sar-summary';
    const textarea = document.getElementById(targetId) ?? document.getElementById('sar-summary');
    if (textarea) {
      textarea.scrollIntoView({ block: 'center', behavior: 'smooth' });
      textarea.focus();
    }
    if (pendingFieldJump) onFieldJumpHandled();
    else setLocalJump(null);
  }, [effectiveJump, isContextPath, narrative, onFieldJumpHandled, onTabChange, pendingFieldJump, tab]);

  const handleRecheck = async () => {
    try {
      const job = await startReviewCheck.mutateAsync();
      if (job) {
        onReviewJobChange(job.id);
      }
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  };

  const canGenerateReport = !readOnly && !createExport.isPending && !startReviewCheck.isPending;
  const handleGenerateReport = async () => {
    if (!canGenerateReport) return;
    try {
      const result = await createExport.mutateAsync();
      if (!result) return;
      if (result.kind === 'blocked') {
        onExportBlockedChange(result);
        return;
      }
      onExportBlockedChange(null);
      onExported();
    } catch (error) {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
    }
  };

  useShortcuts([{ hotkey: 'Mod+Enter', action: () => void handleGenerateReport(), enabled: canGenerateReport }]);

  const handleFixField = useCallback(
    (path: string) => {
      if (isContextPath(path)) {
        onTabChange('context');
      } else if (tab !== 'facts') {
        onTabChange('facts');
      }
      setLocalJump({ path, nonce: Date.now() });
    },
    [isContextPath, onTabChange, tab],
  );

  return (
    <div data-sar-draft className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
        <div className="flex flex-col gap-md px-md pt-md">
          {narrative ? (
            <Tabs
              variant="pills"
              value={showContext ? 'context' : 'facts'}
              onValueChange={(next) => onTabChange(next === 'context' ? 'context' : 'facts')}
            >
              <Tabs.Button value="facts">{t('sar:draft.facts')}</Tabs.Button>
              <Tabs.Button value="context">{t('sar:draft.context')}</Tabs.Button>
            </Tabs>
          ) : null}
          {jobId ? (
            <SarGenerationStatus
              sar={sar}
              jobId={jobId}
              reviewResultReady={reviewResultReady}
              onShowQuestion={onFixQuestion}
              onDismiss={() => onReviewJobChange(null)}
            />
          ) : null}
          <SarExportBlocked
            sar={sar}
            blocked={exportBlocked}
            onFixField={handleFixField}
            onFixQuestion={onFixQuestion}
            onDismiss={() => onExportBlockedChange(null)}
          />
        </div>
        <div hidden={showContext}>
          <SarDraftEditor
            sar={sar}
            schema={schema}
            draft={draft}
            shown={!showContext}
            onFocusField={onFocusField}
            toReviewOnly={toReviewOnly}
            onToReviewOnlyChange={onToReviewOnlyChange}
            pendingJump={
              !showContext && effectiveJump && !(narrative && isContextPath(effectiveJump.path)) ? effectiveJump : null
            }
            onJumpHandled={() => {
              if (pendingFieldJump) onFieldJumpHandled();
              else setLocalJump(null);
            }}
          />
        </div>
        {narrative ? (
          <div hidden={!showContext}>
            <SarStructuredContext sar={sar} field={narrative} />
          </div>
        ) : null}
      </div>
      <footer className="border-grey-border flex shrink-0 flex-wrap items-center justify-between gap-sm border-t px-md py-sm">
        <div className="flex flex-wrap items-center gap-md">
          <Button
            data-test="sar-draft-back"
            variant="secondary"
            aria-keyshortcuts="Meta+ArrowLeft Control+ArrowLeft"
            onClick={onBack}
          >
            {t('sar:draft.back')}
          </Button>
          <SarSaveStatusIndicator sarId={sar.id} readOnly={readOnly} />
        </div>
        <div className="flex flex-wrap items-center gap-sm">
          <Button
            data-test="sar-recheck"
            variant="secondary"
            disabled={!aiAvailable || readOnly || startReviewCheck.isPending || createExport.isPending}
            title={aiAvailable ? undefined : t('sar:refusal.sar_ai_unavailable')}
            aria-busy={startReviewCheck.isPending || undefined}
            onClick={() => void handleRecheck()}
          >
            <Icon
              icon={startReviewCheck.isPending ? 'spinner' : 'ai-review'}
              className={cn('size-4', startReviewCheck.isPending && 'animate-spin')}
              aria-hidden
            />
            {t('sar:recheck.button')}
          </Button>
          <ShortcutButton
            data-test="sar-export-generate"
            tone="primary"
            hotkeys={['Mod+Enter']}
            aria-label={createExport.isPending ? t('sar:export.generating') : t('sar:export.generate')}
            aria-keyshortcuts="Meta+Enter Control+Enter"
            disabled={!canGenerateReport}
            aria-busy={createExport.isPending || undefined}
            onClick={() => void handleGenerateReport()}
          >
            {createExport.isPending ? <Icon icon="spinner" className="size-4 animate-spin" aria-hidden /> : null}
            {createExport.isPending ? t('sar:export.generating') : t('sar:export.generate')}
          </ShortcutButton>
        </div>
      </footer>
    </div>
  );
}

/** Only grows while the filter is on, so that a field stays in place once edited or accepted. */
function useReviewPaths(draft: SarDraft, enabled: boolean): ReadonlySet<string> | null {
  const toReview = useMemo(() => sarDraftToReviewPaths(draft), [draft]);
  const [listed, setListed] = useState<ReadonlySet<string> | null>(null);
  if (!enabled) {
    if (listed) setListed(null);
    return null;
  }
  if (listed && [...toReview].every((path) => listed.has(path))) return listed;
  const next = new Set([...(listed ?? []), ...toReview]);
  setListed(next);
  return next;
}

function SarDraftEditor({
  sar,
  schema,
  draft,
  shown,
  onFocusField,
  toReviewOnly,
  onToReviewOnlyChange,
  pendingJump,
  onJumpHandled,
}: {
  sar: Sar;
  schema: SarSchema;
  draft: SarDraft;
  shown: boolean;
  onFocusField: (path: string) => void;
  toReviewOnly: boolean;
  onToReviewOnlyChange: (only: boolean) => void;
  pendingJump: { path: string; nonce: number } | null;
  onJumpHandled: () => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const readOnly = isSarDraftReadOnly(sar);
  const client = useQueryClient();
  const [issueFilter, setIssueFilter] = useState<SarDraftIssueFilter>('all');
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(
    () => client.getQueryData<SarDraftViewState>(viewKey(sar.id))?.collapsed ?? defaultCollapsedSections(draft),
  );
  const [history, setHistory] = useSarUndoHistory(sar.id);
  const [resetCounts, setResetCounts] = useState<ReadonlyMap<string, number>>(new Map());
  const [previewed, setPreviewed] = useState<SarObjectRef | null>(null);
  const [pendingFocus, setPendingFocus] = useState<{ path: string; controlId?: string; mode: 'jump' | 'field' } | null>(
    null,
  );
  const [activeField, setActiveField] = useState<string | null>(
    () => client.getQueryData<SarDraftViewState>(viewKey(sar.id))?.activeField ?? null,
  );
  const [selectedFields, setSelectedFields] = useState<ReadonlySet<string>>(new Set());
  // J and K go on from here when the active field leaves the list, as a fixed one under "Blocking".
  const lastIndex = useRef(0);
  const sarRef = useRef(sar);
  sarRef.current = sar;

  useEffect(() => {
    client.setQueryData<SarDraftViewState>(viewKey(sar.id), { collapsed, activeField });
  }, [activeField, collapsed, client, sar.id]);

  const updateFields = useUpdateSarFieldsMutation(sar, {
    onSaved: (fields, before) => {
      const valueBefore = (path: string) => before.values[path]?.value ?? '';
      if (fields.every(({ path, value }) => valueBefore(path) === value)) return;
      const previous = fields
        .filter(({ path }) => !path.includes('[+'))
        .flatMap(({ path }) => {
          const precision = rowsByPath.get(path)?.precision;
          return precision ? [path, precision.path] : [path];
        })
        .map((path) => [path, valueBefore(path)] as const);
      setHistory((h) => new Map([...h, ...previous]));
    },
  });
  const forgetHistory = (paths: string[]) =>
    setHistory((h) => new Map([...h].filter(([path]) => !paths.includes(path))));
  const undoFields = useUpdateSarFieldsMutation(sar, {
    onSaved: (fields) => forgetHistory(fields.map((field) => field.path)),
  });
  const markReviewed = useMarkSarReviewedMutation(sar);
  const addSarItem = useAddSarItemMutation(sar);
  const removeSarItem = useRemoveSarItemMutation(sar);
  const chooseQuestionOption = useChooseSarQuestionOptionMutation(sar);
  const questionsQuery = useSarQuestionsQuery(sar);
  const questions = useMemo(
    () => new Map((questionsQuery.data ?? []).map((question) => [question.id, question])),
    [questionsQuery.data],
  );

  const allFields = useMemo(() => sarDraftReviewFields(draft), [draft]);
  const reviewPaths = useReviewPaths(draft, toReviewOnly);
  const rowsByPath = useMemo(() => new Map(draft.rows.map((row) => [row.path, row])), [draft]);
  const fieldIssuesByPath = useMemo(() => collectFieldIssues(draft), [draft]);
  const findItems = useMemo(() => buildDraftFindItems(draft, schema), [draft, schema]);

  const canHideFields = useCanHideSarFields(sar.id);

  const setNodeOpen = useCallback(
    (path: string, open: boolean) => {
      if (!open && !canHideFields()) return;
      setCollapsed((paths) => {
        if (open ? !paths.has(path) : paths.has(path)) return paths;
        const next = new Set(paths);
        if (open) next.delete(path);
        else next.add(path);
        return next;
      });
      if (!open) {
        setActiveField((currentActive) =>
          currentActive && sarPathContains(path, currentActive) ? null : currentActive,
        );
      }
    },
    [canHideFields],
  );

  const openAncestors = useCallback((targetPath: string) => {
    setCollapsed((paths) => {
      const next = new Set([...paths].filter((path) => !sarPathContains(path, targetPath)));
      return next.size === paths.size ? paths : next;
    });
  }, []);

  function handleToggleIssueFilter(target: Exclude<SarDraftIssueFilter, 'all'>) {
    if (issueFilter === target) {
      setIssueFilter('all');
      return;
    }
    if (!canHideFields()) return;
    setIssueFilter(target);
    setCollapsed((paths) => {
      const updated = new Set(paths);
      for (const section of draft.sections) {
        const matches = target === 'blocking' ? section.blocking > 0 : section.warnings > 0;
        if (!matches) continue;
        for (const path of paths) {
          if (sarPathContains(section.node.path, path)) updated.delete(path);
        }
      }
      return updated;
    });
  }

  const jumpTo = useCallback(
    (path: string) => {
      const target = resolveDraftJumpTarget(allFields, schema, path);
      const targetIssues = fieldIssuesByPath.get(target.fieldPath) ?? [];
      if (reviewPaths && !(target.field && reviewPaths.has(target.field.path))) onToReviewOnlyChange(false);
      if (issueFilter !== 'all' && !matchesFieldIssueFilter(targetIssues, issueFilter)) setIssueFilter('all');
      openAncestors(target.fieldPath);
      if (target.field) setActiveField(target.field.path);
      setPendingFocus({ path: target.fieldPath, controlId: target.controlId, mode: 'jump' });
    },
    [allFields, fieldIssuesByPath, issueFilter, onToReviewOnlyChange, openAncestors, reviewPaths, schema],
  );

  useEffect(() => {
    if (!pendingJump) return;
    jumpTo(pendingJump.path);
    onJumpHandled();
  }, [jumpTo, onJumpHandled, pendingJump]);

  useEffect(() => {
    if (!pendingFocus || !shown) return;
    let cancelled = false;
    let frame = 0;
    let attempts = 0;

    const focusTarget = (element: HTMLElement | null, control: HTMLElement | null) => {
      if (pendingFocus.mode === 'jump') {
        if (element) {
          element.scrollIntoView({ block: element.tagName === 'SECTION' ? 'start' : 'center', behavior: 'smooth' });
        }
        if (control && !control.hasAttribute('disabled')) {
          if (!element) control.scrollIntoView({ block: 'center', behavior: 'smooth' });
          control.focus({ preventScroll: true });
        } else if (element) {
          const focusable = element.querySelector<HTMLElement>(FIELD_CONTROL);
          if (focusable) focusable.focus({ preventScroll: true });
          else if (element.hasAttribute('tabindex')) element.focus({ preventScroll: true });
        }
      } else if (element) {
        element.focus({ preventScroll: true });
        element.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
      setPendingFocus(null);
    };

    // Radix restarts an opening collapsible's animation a render later, cancelling the first one:
    // wait until none is left, or the scroll lands short.
    const focusOnceOpen = (target: HTMLElement, element: HTMLElement | null, control: HTMLElement | null) => {
      if (cancelled) return;
      const opening = openingAnimationsAround(target);
      if (opening.length === 0) {
        focusTarget(element, control);
        return;
      }
      void Promise.allSettled(opening.map((animation) => animation.finished)).then(() =>
        focusOnceOpen(target, element, control),
      );
    };

    // Radix mounts an opened collapsible's content a render later, then slides it open: scrolling earlier lands short.
    const attempt = () => {
      if (cancelled) return;
      const element = document.getElementById(sarDraftDomId(pendingFocus.path));
      const controlNode = pendingFocus.controlId ? document.getElementById(pendingFocus.controlId) : null;
      const control = controlNode instanceof HTMLElement ? controlNode : null;
      const target = element ?? control;
      if (!target && attempts++ < MAX_FOCUS_ATTEMPTS) {
        frame = requestAnimationFrame(attempt);
        return;
      }
      if (target) focusOnceOpen(target, element, control);
      else focusTarget(element, control);
    };
    attempt();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [pendingFocus, shown]);

  // A failed write toasts and resolves to null; a redirect still navigates.
  const orToast = <T,>(pending: Promise<T>): Promise<T | null> =>
    pending.catch((error: unknown) => {
      if (isRedirect(error)) throw error;
      toast.error(t('common:errors.unknown'));
      return null;
    });

  const bumpResetCounts = (paths: readonly string[]) => {
    if (paths.length === 0) return;
    setResetCounts((counts) => {
      const next = new Map(counts);
      for (const path of paths) next.set(path, (next.get(path) ?? 0) + 1);
      return next;
    });
  };

  async function write(writes: SarFieldWrite[]): Promise<boolean> {
    for (const chunk of chunked(writes, SAR_DRAFT_WRITE_CHUNK_SIZE)) {
      if (!(await orToast(updateFields.mutateAsync(chunk)))) return false;
    }
    return true;
  }

  // The cache, not the last render: a removal or write may have landed since.
  const latestSar = () => client.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sarRef.current;

  const isSaved = (path: string, value: string) =>
    (latestSar().values[path]?.value ?? '') === value && !isSarFieldWritePending(client, sar.id, path);

  function withPrecisions(paths: string[], highOnly: boolean): string[] {
    const all = new Set(paths);
    for (const path of paths) {
      const precision = rowsByPath.get(path)?.precision;
      if (!precision || !precision.field.editable) continue;
      const value = latestSar().values[precision.path] ?? null;
      if (highOnly ? isHighConfidenceSuggestion(value) : isSarValueUnreviewed(value)) all.add(precision.path);
    }
    return [...all];
  }

  // A precision left without its "other" code raises a blocking issue the analyst can no longer reach.
  function orphanedPrecisionClears(gone: readonly string[]): SarFieldWrite[] {
    const goneSet = new Set(gone);
    const clears = new Map<string, SarFieldWrite>();
    for (const path of gone) {
      const precision = rowsByPath.get(path)?.precision;
      if (!precision || clears.has(precision.path)) continue;
      const latest = latestSar();
      if ((latest.values[precision.path]?.value ?? '') === '') continue;
      const stillOther = draft.rows.some(
        (row) =>
          row.precision?.path === precision.path &&
          !goneSet.has(row.path) &&
          (row.field.codeList?.otherCodes ?? []).includes(latest.values[row.path]?.value ?? ''),
      );
      if (!stillOther) clears.set(precision.path, { path: precision.path, value: '' });
    }
    return [...clears.values()];
  }

  async function removeValues(items: string[]): Promise<boolean> {
    const removed: string[] = [];
    for (const item of items) {
      const updated = await orToast(removeSarItem.mutateAsync(item));
      if (!updated) break;
      removed.push(item);
    }
    const ok = removed.length === items.length;
    const clears = orphanedPrecisionClears(removed);
    return (clears.length === 0 || (await write(clears))) && ok;
  }

  async function accept(requested: string[], highOnly = false): Promise<boolean> {
    if (requested.length === 0) return true;
    const paths = withPrecisions(requested, highOnly);
    return (await orToast(markReviewed.mutateAsync(paths))) !== null;
  }

  // Provisional keys (`list[+v0]`) make the backend create items and fill them all-or-nothing.
  async function addValues(container: string, values: string[], extraWrites: SarFieldWrite[] = []): Promise<boolean> {
    const itemWrites = values.map((value, index) => ({ path: `${container}[+v${index}]`, value }));
    return write([...itemWrites, ...extraWrites]);
  }

  const fields = useMemo(
    () =>
      allFields.filter((field) => {
        if (reviewPaths && !reviewPaths.has(field.path)) return false;
        return matchesFieldIssueFilter(fieldIssuesByPath.get(field.path) ?? [], issueFilter);
      }),
    [allFields, fieldIssuesByPath, issueFilter, reviewPaths],
  );
  const activeIndex = fields.findIndex((f) => f.path === activeField);
  if (activeIndex >= 0) lastIndex.current = activeIndex;
  const active = fields[activeIndex];
  const visibleActive =
    active && ![...collapsed].some((path) => sarPathContains(path, active.path)) ? active : undefined;

  const unreviewedOf = (field: SarDraftReviewField) =>
    readOnly || !field.editable
      ? []
      : [...new Set(field.rows.flatMap((r) => [...(isReviewableRow(r) ? [r.path] : []), ...reviewablePrecisionOf(r)]))];
  const activeUnreviewed = visibleActive ? unreviewedOf(visibleActive) : [];
  // A selection outlives the "To review" filter, so it counts every field.
  const selected = allFields.filter((f) => selectedFields.has(f.path) && unreviewedOf(f).length > 0);
  const undoRow =
    visibleActive && !visibleActive.multiSelect && !readOnly && visibleActive.editable
      ? visibleActive.rows.find((row) => !isReviewableRow(row) && history.has(row.path))
      : undefined;

  const actions: SarDraftActions = {
    schema,
    sar,
    readOnly,
    reviewPaths,
    issueFilter,
    history,
    resetCounts,
    isSaved,
    write,
    accept: (paths) => accept(paths),
    reject: async (paths) => {
      if (paths.length === 0) return true;
      const clears = orphanedPrecisionClears(paths);
      bumpResetCounts([...paths, ...clears.map((clear) => clear.path)]);
      return write([...paths.map((path) => ({ path, value: '' })), ...clears]);
    },
    undo: async (paths) => {
      const writes = paths.flatMap((path) => {
        const value = history.get(path);
        return value === undefined || isSaved(path, value) ? [] : [{ path, value }];
      });
      // Before the write: an edit made while it is saving is newer, and must stay.
      bumpResetCounts(paths);
      if (writes.length > 0 && !(await orToast(undoFields.mutateAsync(writes)))) return false;
      forgetHistory(paths);
      return true;
    },
    addItem: async (container) => {
      const updated = await orToast(addSarItem.mutateAsync(container));
      return updated !== null;
    },
    addValue: (container, value, extraWrites) => addValues(container, [value], extraWrites),
    addValues,
    removeValues,
    dropFailedAdd: (container, value) => dropFailedSarItemAdd(client, sar.id, container, value),
    dropFailedWrites: (paths) => dropFailedSarFieldWrites(client, sar.id, paths),
    removeItem: async (item) => {
      const updated = await orToast(removeSarItem.mutateAsync(item));
      return updated !== null;
    },
    questions,
    chooseOption: async (questionId, optionIndex) => {
      await orToast(chooseQuestionOption.mutateAsync({ questionId, optionIndex }));
    },
    jumpTo,
    focusField: onFocusField,
    preview: setPreviewed,
    activeField,
    setActiveField,
    selectedFields: new Set(selected.map((f) => f.path)),
    collapsed,
    setNodeOpen,
  };

  // Mapped values count as to review, so Accept all takes them too; Accept high leaves them out.
  const unreviewed = [
    ...new Set(
      draft.rows.flatMap((r) => [
        ...(r.field.editable && isReviewableRow(r) ? [r.path] : []),
        ...reviewablePrecisionOf(r),
      ]),
    ),
  ];
  const highConfidence = [
    ...new Set(
      draft.rows.flatMap((r) => [
        ...(r.field.editable && isHighConfidenceSuggestion(r.value) ? [r.path] : []),
        ...(r.precision?.field.editable && isHighConfidenceSuggestion(r.precision.value) ? [r.precision.path] : []),
      ]),
    ),
  ];
  const totalFields = allFields.length;
  const readyFields = allFields.filter((f) => !f.toReview).length;

  const visibleSections = useMemo(
    () =>
      draft.sections.filter((section) => {
        if (issueFilter === 'blocking') return section.blocking > 0;
        if (issueFilter === 'warnings') return section.warnings > 0;
        return true;
      }),
    [draft.sections, issueFilter],
  );

  const moveTo = (target: SarDraftReviewField | undefined) => {
    if (!target) return;
    openAncestors(target.path);
    setActiveField(target.path);
    setPendingFocus({ path: target.path, mode: 'field' });
  };
  const move = (delta: 1 | -1) => {
    if (active) moveTo(fields[activeIndex + delta]);
    else moveTo(fields[Math.max(0, Math.min(lastIndex.current + (delta < 0 ? -1 : 0), fields.length - 1))]);
  };
  const moveSection = (delta: 1 | -1) => {
    if (!active) return moveTo(fields[0]);
    const section =
      delta > 0
        ? fields.find((f) => f.section > active.section)?.section
        : fields.findLast((f) => f.section < active.section)?.section;
    moveTo(fields.find((f) => f.section === section));
  };
  const clearSelection = () => setSelectedFields(new Set());
  const acceptSelection = async () => {
    const paths = selected.flatMap(unreviewedOf);
    if (paths.length === 0) return;
    const ok = await actions.accept(paths);
    if (ok) clearSelection();
  };

  useShortcuts(
    [
      { hotkey: 'J', action: () => move(1) },
      { hotkey: 'ArrowDown', action: () => move(1) },
      { hotkey: 'K', action: () => move(-1) },
      { hotkey: 'ArrowUp', action: () => move(-1) },
      { hotkey: 'Shift+J', action: () => moveSection(1) },
      { hotkey: 'Shift+K', action: () => moveSection(-1) },
      {
        hotkey: 'Enter',
        action: () => (selected.length > 0 ? void acceptSelection() : void actions.accept(activeUnreviewed)),
        enabled: selected.length > 0 || activeUnreviewed.length > 0,
        yieldToControls: true,
      },
      {
        hotkey: 'R',
        action: () => {
          if (visibleActive?.multiSelect) {
            void actions.removeValues(visibleActive.rows.filter(isReviewableRow).map((row) => row.path));
          } else {
            void actions.reject(activeUnreviewed);
          }
        },
        enabled: activeUnreviewed.length > 0,
      },
      {
        hotkey: 'E',
        action: () =>
          visibleActive &&
          document
            .getElementById(sarDraftDomId(visibleActive.path))
            ?.querySelector<HTMLElement>(FIELD_CONTROL)
            ?.focus(),
        enabled: !!visibleActive && !readOnly && visibleActive.editable,
      },
      {
        hotkey: 'U',
        action: () =>
          undoRow && void actions.undo(undoRow.precision ? [undoRow.path, undoRow.precision.path] : [undoRow.path]),
        enabled: !!undoRow,
      },
      {
        hotkey: 'X',
        action: () => visibleActive && setSelectedFields((paths) => toggled(paths, visibleActive.path)),
        enabled: activeUnreviewed.length > 0,
      },
      {
        hotkey: 'A',
        action: () =>
          visibleActive &&
          setSelectedFields(
            (paths) =>
              new Set([
                ...paths,
                ...fields
                  .filter((f) => f.section === visibleActive.section && unreviewedOf(f).length > 0)
                  .map((f) => f.path),
              ]),
          ),
        enabled: !!visibleActive,
      },
      { hotkey: 'Shift+A', action: clearSelection, enabled: selected.length > 0 },
      { hotkey: 'T', action: () => onToReviewOnlyChange(!toReviewOnly) },
      { hotkey: { key: '/' }, action: () => document.getElementById(SAR_DRAFT_FIND_ID)?.focus() },
    ],
    shown,
  );

  return (
    <SarDraftContext.Provider value={actions}>
      <div className="@container/draft flex flex-col gap-md p-md">
        {readOnly && !isSarLocked(sar) ? (
          <Callout color="purple" icon="lock" bordered>
            {t('sar:draft.read_only')}
          </Callout>
        ) : null}
        <DraftToolbar
          draft={draft}
          findItems={findItems}
          readyCount={readyFields}
          totalCount={totalFields}
          selectedCount={selected.length}
          onAcceptSelection={() => void acceptSelection()}
          onClearSelection={clearSelection}
          toReviewOnly={toReviewOnly}
          onToReviewOnlyChange={onToReviewOnlyChange}
          issueFilter={issueFilter}
          onToggleIssueFilter={handleToggleIssueFilter}
          highConfidenceCount={highConfidence.length}
          onAcceptHighConfidence={() => void accept(highConfidence, true)}
          unreviewed={unreviewed.length}
          onAcceptAll={() => void actions.accept(unreviewed)}
          bulkBusy={markReviewed.isPending}
          readOnly={readOnly}
          onJump={actions.jumpTo}
        />
        {draft.otherIssues.length > 0 ? (
          <Callout color="red" icon="error" bordered>
            <ul className="flex flex-col gap-xs">
              {draft.otherIssues.map((issue) => (
                <li key={`${issue.path}/${issue.code}`}>
                  <span className="font-medium">{issue.path}</span> {issue.message}
                </li>
              ))}
            </ul>
          </Callout>
        ) : null}
        {visibleSections.length === 0 && issueFilter !== 'all' ? (
          <div className="border-grey-border flex flex-wrap items-center justify-between gap-sm rounded-md border p-md text-s">
            <span className="text-grey-secondary">
              {t(issueFilter === 'blocking' ? 'sar:draft.filter.empty_blocking' : 'sar:draft.filter.empty_warnings')}
            </span>
            <Button variant="secondary" size="small" onClick={() => setIssueFilter('all')}>
              {t('sar:draft.filter.show_all')}
            </Button>
          </div>
        ) : (
          visibleSections.map((section) => (
            <DraftSectionCard
              key={section.node.path}
              section={section}
              open={!collapsed.has(section.node.path)}
              onOpenChange={(open) => setNodeOpen(section.node.path, open)}
            />
          ))
        )}
      </div>
      {previewed ? (
        <IngestedObjectDetailModal
          tableName={previewed.table}
          objectId={previewed.objectId}
          onClose={() => setPreviewed(null)}
        />
      ) : null}
    </SarDraftContext.Provider>
  );
}

const FIELD_CONTROL =
  'input:not(:disabled), textarea:not(:disabled), button[aria-haspopup]:not(:disabled), button[role="radio"]:not(:disabled), [role="combobox"]:not(:disabled)';
const MAX_FOCUS_ATTEMPTS = 10;

function openingAnimationsAround(target: HTMLElement): Animation[] {
  if (typeof document.getAnimations !== 'function') return [];
  return document.getAnimations().filter((animation) => {
    const effect = animation.effect;
    if (!(effect instanceof KeyframeEffect) || animation.playState !== 'running') return false;
    if (effect.getComputedTiming().endTime === Number.POSITIVE_INFINITY) return false;
    return effect.target !== null && effect.target !== target && effect.target.contains(target);
  });
}

function toggled(paths: ReadonlySet<string>, path: string): ReadonlySet<string> {
  const next = new Set(paths);
  if (!next.delete(path)) next.add(path);
  return next;
}

function DraftSectionCard({
  section,
  open,
  onOpenChange,
}: {
  section: SarDraftSection;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation(['sar']);
  const contentId = `${sarDraftDomId(section.node.path)}-content`;
  return (
    <SarCollapsible
      variant="default"
      sticky
      as="section"
      ariaLabel={section.label}
      toggleId={`${contentId}-toggle`}
      contentId={contentId}
      open={open}
      onOpenChange={onOpenChange}
      title={section.label}
      headerActions={
        <>
          {section.blocking > 0 ? (
            <Tag color="red" size="small">
              {t('sar:draft.section.blocking', { count: section.blocking })}
            </Tag>
          ) : null}
          {section.warnings > 0 ? (
            <Tag color="orange" size="small">
              {t('sar:draft.section.warnings', { count: section.warnings })}
            </Tag>
          ) : null}
          <Tag color={section.toReview > 0 ? 'purple' : 'green'} size="small">
            {section.toReview
              ? t('sar:draft.section.to_review', { count: section.toReview })
              : t('sar:draft.section.ready')}
          </Tag>
        </>
      }
    >
      <SarDraftNodeView node={section.node} depth={0} />
    </SarCollapsible>
  );
}
