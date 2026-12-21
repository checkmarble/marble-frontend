import { Callout } from '@app-builder/components/Callout';
import { IngestedObjectDetailModal } from '@app-builder/components/Data/IngestedObjectDetailModal';
import { ShortcutButton } from '@app-builder/components/Shortcuts/ShortcutButton';
import { useShortcuts } from '@app-builder/components/Shortcuts/shortcuts';
import { Spinner } from '@app-builder/components/Spinner';
import { isSarLocked, type Sar, type SarDraftTab, type SarIssue, type SarObjectRef } from '@app-builder/models/sar';
import {
  buildSarDraft,
  findSarDraftRows,
  groupSarExportBlockers,
  isSarDraftReadOnly,
  isSarValueReviewable,
  isSarValueUnreviewed,
  type SarDraft,
  type SarDraftReviewField,
  type SarDraftSection,
  sarDraftReviewFields,
  sarPathContains,
  sarPathFromTemplate,
  sarTemplateOf,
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
import { useCreateSarExportMutation } from '@app-builder/queries/sar/exports';
import { useStartSarReviewCheckMutation } from '@app-builder/queries/sar/generate';
import { sarQueryKey } from '@app-builder/queries/sar/sar';
import { dropFailedSarFieldWrites, dropFailedSarItemAdd, hasDirtySarFields } from '@app-builder/queries/sar/save-state';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { type SarFieldWrite } from '@app-builder/server/sar';
import { useQueryClient } from '@tanstack/react-query';
import { isRedirect } from '@tanstack/react-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, cn, Input, Switch, Tabs, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { SarCollapsible } from './SarCollapsible';
import { type SarDraftActions, SarDraftContext, sarDraftDomId } from './SarDraftContext';
import { SarDraftNodeView } from './SarDraftNodes';
import { SarExportBlockedCard } from './SarExportBlockedCard';
import { SarGenerationStatus } from './SarGenerationStatus';
import { SarLeaveGuard, SarSaveStatusIndicator } from './SarSaveStatus';
import { SarStructuredContext } from './SarStructuredContext';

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
  onFixQuestion: (questionId: string) => void;
  onFocusField: (path: string) => void;
  toReviewOnly: boolean;
  onToReviewOnlyChange: (only: boolean) => void;
  jobId: string | null;
  onReviewJobStarted: (jobId: string) => void;
  pendingFieldJump: { path: string; nonce: number } | null;
  onFieldJumpHandled: () => void;
};

export function SarDraftStep({
  sar,
  tab,
  onTabChange,
  onBack,
  onExported,
  onFixQuestion,
  onFocusField,
  toReviewOnly,
  onToReviewOnlyChange,
  jobId,
  onReviewJobStarted,
  pendingFieldJump,
  onFieldJumpHandled,
}: DraftStepProps) {
  const { t } = useTranslation(['sar', 'common']);
  const schemaQuery = useSarSchemaQuery(sar.formatKey);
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
      onFixQuestion={onFixQuestion}
      onFocusField={onFocusField}
      toReviewOnly={toReviewOnly}
      onToReviewOnlyChange={onToReviewOnlyChange}
      jobId={jobId}
      onReviewJobStarted={onReviewJobStarted}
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
  onFixQuestion,
  onFocusField,
  toReviewOnly,
  onToReviewOnlyChange,
  jobId,
  onReviewJobStarted,
  pendingFieldJump,
  onFieldJumpHandled,
}: DraftStepProps & { schema: SarSchema }) {
  const { t } = useTranslation(['sar', 'common']);
  const draft = useMemo(() => buildSarDraft(schema, sar), [schema, sar]);
  const narrative = sarInputTextField(schema);
  const showContext = tab === 'context' && narrative !== null;
  const readOnly = isSarDraftReadOnly(sar);
  const [exportBlocked, setExportBlocked] = useState<{ version: number; issues: SarIssue[] } | null>(null);
  const [localJump, setLocalJump] = useState<{ path: string; nonce: number } | null>(null);

  const startReviewCheck = useStartSarReviewCheckMutation(sar);
  const createExport = useCreateSarExportMutation(sar);
  const questionsQuery = useSarQuestionsQuery(sar);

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
        onReviewJobStarted(job.id);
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
        setExportBlocked({ version: result.version, issues: result.issues });
        return;
      }
      setExportBlocked(null);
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

  const blockerGroups = useMemo(
    () =>
      exportBlocked
        ? groupSarExportBlockers({
            draft,
            schema,
            sar,
            refusalIssues: exportBlocked.version === sar.version ? exportBlocked.issues : [],
            questions: questionsQuery.data ?? [],
          })
        : [],
    [draft, exportBlocked, questionsQuery.data, sar, schema],
  );

  return (
    <div data-sar-draft className="flex min-h-0 flex-1 flex-col">
      <SarLeaveGuard sarId={sar.id} />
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
          {jobId ? <SarGenerationStatus sar={sar} jobId={jobId} /> : null}
          {exportBlocked ? (
            <SarExportBlockedCard
              groups={blockerGroups}
              onFixField={handleFixField}
              onFixQuestion={onFixQuestion}
              onDismiss={() => setExportBlocked(null)}
            />
          ) : null}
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
          <Button variant="secondary" aria-keyshortcuts="Meta+ArrowLeft Control+ArrowLeft" onClick={onBack}>
            {t('sar:draft.back')}
          </Button>
          <SarSaveStatusIndicator sarId={sar.id} readOnly={readOnly} />
        </div>
        <div className="flex flex-wrap items-center gap-sm">
          <Button
            variant="secondary"
            disabled={readOnly || startReviewCheck.isPending || createExport.isPending}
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

type SarDraftIssueFilter = SarDraftActions['issueFilter'];

type SarDraftViewState = {
  collapsed: ReadonlySet<string>;
  activeField: string | null;
};

type SarDraftFindItem = {
  path: string;
  label: string;
  name: string;
  sectionLabel: string;
  searchText: string;
};

const SAR_DRAFT_WRITE_CHUNK_SIZE = 500;
const viewKey = (sarId: string) => ['sar', 'draft-view', sarId] as const;

function defaultCollapsedSections(draft: SarDraft): ReadonlySet<string> {
  const first =
    draft.sections.find((s) => s.blocking > 0) ?? draft.sections.find((s) => s.toReview > 0) ?? draft.sections[0];
  return new Set(draft.sections.filter((section) => section !== first).map((section) => section.node.path));
}

function chunked<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function isReviewableRow(row: SarDraft['rows'][number]): boolean {
  return isSarValueReviewable(row.value);
}

function reviewablePrecisionOf(row: SarDraft['rows'][number]): string[] {
  return row.precision?.field.editable && isSarValueReviewable(row.precision.value) ? [row.precision.path] : [];
}

function isHighConfidenceSuggestion(value: SarDraft['rows'][number]['value']): boolean {
  return isSarValueUnreviewed(value) && value?.confidence === 'high';
}

function collectFieldIssues(draft: SarDraft): Map<string, SarIssue[]> {
  const map = new Map<string, SarIssue[]>();
  const visit = (node: SarDraftSection['node']) => {
    if (node.kind === 'group') {
      for (const child of node.children) visit(child);
    } else if (node.kind === 'list') {
      for (const item of node.items) for (const child of item.children) visit(child);
    } else if (node.field.repeatable && node.field.codeList) {
      map.set(node.path, [...node.issues, ...node.rows.flatMap((row) => row.issues)]);
    } else {
      for (const row of node.rows) {
        map.set(row.path, row.issues);
      }
    }
  };
  for (const section of draft.sections) visit(section.node);
  return map;
}

function buildDraftFindItems(draft: SarDraft, schema: SarSchema): SarDraftFindItem[] {
  const items: SarDraftFindItem[] = [];
  const seen = new Set<string>();
  const addItem = (item: Omit<SarDraftFindItem, 'searchText'> & { extra?: string }) => {
    if (seen.has(item.path)) return;
    seen.add(item.path);
    items.push({
      path: item.path,
      label: item.label,
      name: item.name,
      sectionLabel: item.sectionLabel,
      searchText: normalizeSearch([item.label, item.name, item.path, item.sectionLabel, item.extra ?? ''].join(' ')),
    });
  };

  const addPrecision = (
    otherPrecision: string | null,
    contextPath: string,
    sectionLabel: string,
    parentLabel: string,
  ) => {
    if (!otherPrecision) return;
    const precisionNode = schema.nodes[otherPrecision];
    if (precisionNode?.kind !== 'field') return;
    const precisionPath = sarPathFromTemplate(precisionNode.template, contextPath);
    addItem({
      path: precisionPath,
      label: precisionNode.label,
      name: precisionNode.name,
      sectionLabel,
      extra: parentLabel,
    });
  };

  const visit = (node: SarDraftSection['node'], sectionLabel: string) => {
    if (node.kind === 'group') {
      for (const child of node.children) visit(child, sectionLabel);
    } else if (node.kind === 'list') {
      for (const item of node.items) for (const child of item.children) visit(child, sectionLabel);
    } else if (node.field.repeatable && node.field.codeList) {
      addItem({
        path: node.path,
        label: node.field.label,
        name: node.field.name,
        sectionLabel,
        extra: node.rows.map((r) => r.path).join(' '),
      });
      addPrecision(node.field.otherPrecision, node.path, sectionLabel, node.field.label);
    } else if (node.rows.length === 0) {
      addItem({
        path: node.path,
        label: node.field.label,
        name: node.field.name,
        sectionLabel,
      });
    } else {
      for (const row of node.rows) {
        addItem({
          path: row.path,
          label: row.field.label,
          name: row.field.name,
          sectionLabel,
        });
        addPrecision(row.field.otherPrecision, row.path, sectionLabel, row.field.label);
      }
    }
  };

  for (const section of draft.sections) visit(section.node, section.label);
  return items;
}

type ResolvedDraftJump = {
  fieldPath: string;
  controlId?: string;
  field?: SarDraftReviewField;
};

function resolveDraftJumpTarget(
  allFields: readonly SarDraftReviewField[],
  schema: SarSchema,
  path: string,
): ResolvedDraftJump {
  const exact = allFields.find((field) => field.path === path);
  if (exact) {
    return {
      fieldPath: exact.path,
      controlId: exact.multiSelect ? `sar-draft-input-${exact.path}` : undefined,
      field: exact,
    };
  }

  // Concrete item path of a repeatable multi-select (e.g. context.natureSoupcon.natureSoupconPenale[id-1]).
  const multiMatch = allFields.find((field) => field.multiSelect && field.rows.some((row) => row.path === path));
  if (multiMatch) {
    return {
      fieldPath: multiMatch.path,
      controlId: `sar-draft-input-${multiMatch.path}`,
      field: multiMatch,
    };
  }
  const containerOfIndexed = path.replace(/\[[^\]]*\]$/, '');
  if (containerOfIndexed !== path) {
    const multiContainer = allFields.find((field) => field.multiSelect && field.path === containerOfIndexed);
    if (multiContainer) {
      return {
        fieldPath: multiContainer.path,
        controlId: `sar-draft-input-${multiContainer.path}`,
        field: multiContainer,
      };
    }
  }

  const singlePrecisionOwner = allFields.find(
    (field) => !field.multiSelect && field.rows.some((row) => row.precision?.path === path),
  );
  if (singlePrecisionOwner) {
    return {
      fieldPath: singlePrecisionOwner.path,
      controlId: `sar-draft-precision-${path}`,
      field: singlePrecisionOwner,
    };
  }

  // Schema-linked precision path (covers repeatable multi-select precisions even when 0 items exist).
  const schemaNode = schema.nodes[sarTemplateOf(path)];
  if (schemaNode?.kind === 'field' && schemaNode.precisionOf) {
    const ownerTemplate = schemaNode.precisionOf.endsWith('[]')
      ? schemaNode.precisionOf.slice(0, -2)
      : schemaNode.precisionOf;
    const ownerPath = sarPathFromTemplate(ownerTemplate, path);
    const ownerField = allFields.find((field) => field.path === ownerPath);
    return {
      fieldPath: ownerField?.path ?? ownerPath,
      controlId: `sar-draft-precision-${path}`,
      field: ownerField,
    };
  }

  return { fieldPath: path };
}

function matchesFieldIssueFilter(issues: readonly SarIssue[], filter: SarDraftIssueFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'blocking') return issues.some((issue) => issue.severity === 'blocking');
  return issues.some((issue) => issue.severity === 'warning');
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
  const [history, setHistory] = useState<ReadonlyMap<string, string>>(new Map());
  const [resetCounts, setResetCounts] = useState<ReadonlyMap<string, number>>(new Map());
  const [previewed, setPreviewed] = useState<SarObjectRef | null>(null);
  const [pendingFocus, setPendingFocus] = useState<{ path: string; controlId?: string; mode: 'jump' | 'field' } | null>(
    null,
  );
  const [activeField, setActiveField] = useState<string | null>(
    () => client.getQueryData<SarDraftViewState>(viewKey(sar.id))?.activeField ?? null,
  );
  const [selectedFields, setSelectedFields] = useState<ReadonlySet<string>>(new Set());
  // J and K go on from here when the active field leaves the list, as an accepted one under "To review".
  const lastIndex = useRef(0);
  const sarRef = useRef(sar);
  sarRef.current = sar;

  useEffect(() => {
    client.setQueryData<SarDraftViewState>(viewKey(sar.id), { collapsed, activeField });
  }, [activeField, collapsed, client, sar.id]);

  const updateFields = useUpdateSarFieldsMutation(sar);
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
      if (toReviewOnly && !target.field?.toReview) onToReviewOnlyChange(false);
      if (issueFilter !== 'all' && !matchesFieldIssueFilter(targetIssues, issueFilter)) setIssueFilter('all');
      openAncestors(target.fieldPath);
      if (target.field) setActiveField(target.field.path);
      setPendingFocus({ path: target.fieldPath, controlId: target.controlId, mode: 'jump' });
    },
    [allFields, fieldIssuesByPath, issueFilter, onToReviewOnlyChange, openAncestors, schema, toReviewOnly],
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

  const failed = () => toast.error(t('common:errors.unknown'));

  const bumpResetCounts = (paths: readonly string[]) => {
    if (paths.length === 0) return;
    setResetCounts((counts) => {
      const next = new Map(counts);
      for (const path of paths) next.set(path, (next.get(path) ?? 0) + 1);
      return next;
    });
  };

  async function write(writes: SarFieldWrite[]): Promise<boolean> {
    if (writes.length === 0) return true;
    let latest = sarRef.current;
    for (const chunk of chunked(writes, SAR_DRAFT_WRITE_CHUNK_SIZE)) {
      const previous = chunk.map((w) => [w.path, latest.values[w.path]?.value ?? ''] as const);
      const updated = await updateFields.mutateAsync(chunk).catch((error: unknown) => {
        if (isRedirect(error)) throw error;
        failed();
        return null;
      });
      if (!updated) return false;
      latest = updated;
      setHistory((h) => new Map([...h, ...previous.filter(([path]) => !path.includes('[+'))]));
    }
    return true;
  }

  // The cache, not the last render: a removal or write may have landed since.
  const latestSar = () => client.getQueryData<Sar>(sarQueryKey(sar.id)) ?? sarRef.current;

  function withPrecisions(paths: string[], highOnly: boolean): string[] {
    const all = new Set(paths);
    for (const path of paths) {
      const precision = rowsByPath.get(path)?.precision;
      if (!precision || !precision.field.editable) continue;
      const value = latestSar().values[precision.path] ?? null;
      if (highOnly ? isHighConfidenceSuggestion(value) : isSarValueReviewable(value)) all.add(precision.path);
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
      const updated = await removeSarItem.mutateAsync(item).catch((error: unknown) => {
        if (isRedirect(error)) throw error;
        failed();
        return null;
      });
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
    try {
      return (await markReviewed.mutateAsync(paths)) !== null;
    } catch (error) {
      if (isRedirect(error)) throw error;
      failed();
      return false;
    }
  }

  // Provisional keys (`list[+v0]`) make the backend create items and fill them all-or-nothing.
  async function addValues(container: string, values: string[], extraWrites: SarFieldWrite[] = []): Promise<boolean> {
    const itemWrites = values.map((value, index) => ({ path: `${container}[+v${index}]`, value }));
    return write([...itemWrites, ...extraWrites]);
  }

  const fields = useMemo(
    () =>
      allFields.filter((field) => {
        if (toReviewOnly && !field.toReview) return false;
        return matchesFieldIssueFilter(fieldIssuesByPath.get(field.path) ?? [], issueFilter);
      }),
    [allFields, fieldIssuesByPath, issueFilter, toReviewOnly],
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
    toReviewOnly,
    issueFilter,
    history,
    resetCounts,
    write,
    accept: (paths) => accept(paths),
    reject: async (paths) => {
      if (paths.length === 0) return true;
      const clears = orphanedPrecisionClears(paths);
      const ok = await write([...paths.map((path) => ({ path, value: '' })), ...clears]);
      if (ok) bumpResetCounts([...paths, ...clears.map((clear) => clear.path)]);
      return ok;
    },
    undo: async (paths) => {
      const writes = paths.flatMap((path) => {
        const value = history.get(path);
        return value === undefined ? [] : [{ path, value }];
      });
      if (writes.length === 0) return true;
      for (const chunk of chunked(writes, SAR_DRAFT_WRITE_CHUNK_SIZE)) {
        const updated = await updateFields.mutateAsync(chunk).catch((error: unknown) => {
          if (isRedirect(error)) throw error;
          failed();
          return null;
        });
        if (!updated) return false;
        const undone = new Set(chunk.map((item) => item.path));
        setHistory((h) => new Map([...h].filter(([path]) => !undone.has(path))));
        bumpResetCounts([...undone]);
      }
      return true;
    },
    addItem: async (container) => {
      const updated = await addSarItem.mutateAsync(container).catch((error: unknown) => {
        if (isRedirect(error)) throw error;
        failed();
        return null;
      });
      return updated !== null;
    },
    addValue: (container, value, extraWrites) => addValues(container, [value], extraWrites),
    addValues,
    removeValues,
    dropFailedAdd: (container, value) => dropFailedSarItemAdd(client, sar.id, container, value),
    dropFailedWrites: (paths) => dropFailedSarFieldWrites(client, sar.id, paths),
    removeItem: async (item) => {
      const updated = await removeSarItem.mutateAsync(item).catch((error: unknown) => {
        if (isRedirect(error)) throw error;
        failed();
        return null;
      });
      return updated !== null;
    },
    questions,
    chooseOption: async (questionId, optionIndex) => {
      await chooseQuestionOption.mutateAsync({ questionId, optionIndex }).catch((error: unknown) => {
        if (isRedirect(error)) throw error;
        failed();
      });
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
const SAR_DRAFT_FIND_ID = 'sar-draft-find';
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

function DraftToolbar({
  draft,
  findItems,
  readyCount,
  totalCount,
  selectedCount,
  onAcceptSelection,
  onClearSelection,
  toReviewOnly,
  onToReviewOnlyChange,
  issueFilter,
  onToggleIssueFilter,
  highConfidenceCount,
  onAcceptHighConfidence,
  unreviewed,
  onAcceptAll,
  bulkBusy,
  readOnly,
  onJump,
}: {
  draft: SarDraft;
  findItems: readonly SarDraftFindItem[];
  readyCount: number;
  totalCount: number;
  selectedCount: number;
  onAcceptSelection: () => void;
  onClearSelection: () => void;
  toReviewOnly: boolean;
  onToReviewOnlyChange: (value: boolean) => void;
  issueFilter: SarDraftIssueFilter;
  onToggleIssueFilter: (filter: Exclude<SarDraftIssueFilter, 'all'>) => void;
  highConfidenceCount: number;
  onAcceptHighConfidence: () => void;
  unreviewed: number;
  onAcceptAll: () => void;
  bulkBusy: boolean;
  readOnly: boolean;
  onJump: (path: string) => void;
}) {
  const { t } = useTranslation(['sar']);
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const matches = useMemo(() => {
    const trimmed = query.trim();
    if (trimmed === '') return [];
    const normalized = normalizeSearch(trimmed);
    const directRowPaths = new Set(findSarDraftRows(draft.rows, trimmed).map((row) => row.path));
    return findItems
      .filter((item) => item.searchText.includes(normalized) || directRowPaths.has(item.path))
      .slice(0, 10);
  }, [draft.rows, findItems, query]);

  const activeHighlight = matches.length === 0 ? 0 : Math.min(highlightedIndex, matches.length - 1);
  const showResults = dropdownOpen && query.trim() !== '';

  const selectMatch = (path: string) => {
    setQuery('');
    setDropdownOpen(false);
    setHighlightedIndex(0);
    onJump(path);
  };

  const factsBlocking = draft.sections.reduce((sum, section) => sum + section.blocking, 0);
  const factsWarnings = draft.sections.reduce((sum, section) => sum + section.warnings, 0);

  return (
    <div className="border-purple-background bg-purple-background-light flex flex-col gap-sm rounded-lg border p-sm">
      <div className="flex flex-wrap items-center gap-sm">
        <span className="text-s text-purple-primary font-medium">
          {t('sar:draft.summary_ready', { ready: readyCount, total: totalCount })}
        </span>
        <div className="flex flex-wrap items-center gap-xs">
          <button
            type="button"
            aria-pressed={issueFilter === 'blocking'}
            onClick={() => onToggleIssueFilter('blocking')}
            className={cn(
              'rounded-full border px-sm py-0.5 text-xs font-medium transition-colors',
              issueFilter === 'blocking'
                ? 'border-red-primary bg-red-primary text-white'
                : factsBlocking > 0
                  ? 'border-red-primary bg-surface-card text-red-primary hover:bg-red-background'
                  : 'border-grey-border bg-surface-card text-grey-secondary hover:border-purple-border',
            )}
          >
            {t('sar:draft.filter.blocking', { count: factsBlocking })}
          </button>
          <button
            type="button"
            aria-pressed={issueFilter === 'warnings'}
            onClick={() => onToggleIssueFilter('warnings')}
            className={cn(
              'rounded-full border px-sm py-0.5 text-xs font-medium transition-colors',
              issueFilter === 'warnings'
                ? 'border-orange-primary bg-orange-primary text-white'
                : factsWarnings > 0
                  ? 'border-orange-primary bg-surface-card text-orange-primary hover:bg-orange-background'
                  : 'border-grey-border bg-surface-card text-grey-secondary hover:border-purple-border',
            )}
          >
            {t('sar:draft.filter.warnings', { count: factsWarnings })}
          </button>
        </div>
        <div className="flex items-center gap-xs">
          <label className="flex items-center gap-xs text-s">
            <Switch checked={toReviewOnly} onCheckedChange={onToReviewOnlyChange} />
            {t('sar:draft.to_review_filter')}
          </label>
          {draft.toReview > 0 ? <span className="text-xs text-grey-secondary">({draft.toReview})</span> : null}
        </div>
        {!readOnly && unreviewed > 0 ? (
          <div className="ms-auto flex flex-wrap items-center gap-xs">
            {highConfidenceCount > 0 ? (
              <Button variant="primary" size="small" disabled={bulkBusy} onClick={onAcceptHighConfidence}>
                <Icon icon="tick" className="size-4" />
                {t('sar:draft.bulk.accept_high', { count: highConfidenceCount })}
              </Button>
            ) : null}
            <Button variant="secondary" size="small" disabled={bulkBusy} onClick={onAcceptAll}>
              <Icon icon="tick" className="size-4" />
              {t('sar:draft.bulk.accept_all', { count: unreviewed })}
            </Button>
          </div>
        ) : null}
      </div>
      {selectedCount > 0 ? (
        <div className="flex flex-wrap items-center gap-sm">
          <span className="text-s font-medium">{t('sar:draft.selection.count', { count: selectedCount })}</span>
          <ShortcutButton
            tone="primary"
            size="small"
            hotkeys={['Enter']}
            aria-keyshortcuts="Enter"
            disabled={bulkBusy}
            onClick={onAcceptSelection}
          >
            <Icon icon="tick" className="size-4" />
            {t('sar:draft.selection.accept')}
          </ShortcutButton>
          <ShortcutButton
            tone="neutral"
            size="small"
            hotkeys={['Shift+A']}
            aria-keyshortcuts="Shift+A"
            onClick={onClearSelection}
          >
            {t('sar:draft.selection.clear')}
          </ShortcutButton>
        </div>
      ) : null}
      <div
        ref={searchContainerRef}
        className="relative"
        onBlur={(event) => {
          if (!searchContainerRef.current?.contains(event.relatedTarget)) {
            setDropdownOpen(false);
          }
        }}
      >
        <Input
          id={SAR_DRAFT_FIND_ID}
          size="medium"
          type="search"
          aria-keyshortcuts="/"
          aria-label={t('sar:draft.find.label')}
          aria-expanded={showResults}
          placeholder={t('sar:draft.find.placeholder')}
          startAdornment="search"
          value={query}
          onFocus={() => {
            if (query.trim() !== '') setDropdownOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setDropdownOpen(true);
            setHighlightedIndex(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && showResults && matches.length > 0) {
              e.preventDefault();
              e.stopPropagation();
              setHighlightedIndex((index) => (index + 1) % matches.length);
            } else if (e.key === 'ArrowUp' && showResults && matches.length > 0) {
              e.preventDefault();
              e.stopPropagation();
              setHighlightedIndex((index) => (index - 1 + matches.length) % matches.length);
            } else if (e.key === 'Enter' && showResults && matches.length > 0) {
              e.preventDefault();
              e.stopPropagation();
              const selectedMatch = matches[activeHighlight];
              if (selectedMatch) selectMatch(selectedMatch.path);
            } else if (e.key === 'Escape' && (query !== '' || dropdownOpen)) {
              e.preventDefault();
              e.stopPropagation();
              setQuery('');
              setDropdownOpen(false);
              setHighlightedIndex(0);
            }
          }}
        />
        {showResults ? (
          <ul
            aria-label={t('sar:draft.find.results')}
            className="border-grey-border bg-surface-card absolute inset-x-0 top-full z-10 mt-xs flex max-h-80 flex-col overflow-y-auto rounded-md border p-xs shadow-md"
          >
            {matches.length === 0 ? (
              <li className="text-s text-grey-secondary p-sm">{t('sar:draft.find.none')}</li>
            ) : (
              matches.map((item, index) => (
                <li key={item.path}>
                  <button
                    type="button"
                    data-highlighted={index === activeHighlight ? 'true' : undefined}
                    className={cn(
                      'hover:bg-purple-background-light flex w-full flex-col items-start rounded-sm p-sm text-start',
                      index === activeHighlight && 'bg-purple-background-light',
                    )}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => selectMatch(item.path)}
                  >
                    <span className="text-s">{item.label}</span>
                    <span className="text-2xs text-grey-secondary">
                      {item.sectionLabel} · {item.path}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>
    </div>
  );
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
