import { Callout } from '@app-builder/components/Callout';
import { IngestedObjectDetailModal } from '@app-builder/components/Data/IngestedObjectDetailModal';
import { ShortcutButton } from '@app-builder/components/Shortcuts/ShortcutButton';
import { useShortcuts } from '@app-builder/components/Shortcuts/shortcuts';
import { Spinner } from '@app-builder/components/Spinner';
import { type Sar, type SarDraftTab, type SarIssue, type SarObjectRef } from '@app-builder/models/sar';
import {
  buildSarDraft,
  findSarDraftRows,
  groupSarExportBlockers,
  isSarDraftReadOnly,
  isSarValueUnreviewed,
  type SarDraft,
  type SarDraftReviewField,
  type SarDraftSection,
  sarDraftReviewFields,
  sarDraftSectionOf,
  sarValueStatus,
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
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { type SarFieldWrite } from '@app-builder/server/sar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, cn, Input, Switch, Tabs, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { type SarDraftActions, SarDraftContext, sarDraftDomId } from './SarDraftContext';
import { SarDraftNodeView } from './SarDraftNodes';
import { SarExportBlockedCard } from './SarExportBlockedCard';
import { SarGenerationStatus } from './SarGenerationStatus';
import { SarStructuredContext } from './SarStructuredContext';

type DraftStepProps = {
  sar: Sar;
  tab: SarDraftTab;
  onTabChange: (tab: SarDraftTab) => void;
  onBack: () => void;
  onExported: () => void;
  onFixQuestion: (questionId: string) => void;
  onFocusField: (path: string) => void;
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
  onReviewJobStarted,
  pendingFieldJump,
  onFieldJumpHandled,
}: DraftStepProps & { schema: SarSchema }) {
  const { t } = useTranslation(['sar', 'common']);
  const draft = useMemo(() => buildSarDraft(schema, sar), [schema, sar]);
  const narrative = sarInputTextField(schema);
  const showContext = tab === 'context' && narrative !== null;
  const readOnly = isSarDraftReadOnly(sar);
  const [reviewJobId, setReviewJobId] = useState<string | null>(null);
  const [exportBlocked, setExportBlocked] = useState<{ version: number; issues: SarIssue[] } | null>(null);
  const [localJump, setLocalJump] = useState<{ path: string; nonce: number } | null>(null);

  const startReviewCheck = useStartSarReviewCheckMutation(sar);
  const createExport = useCreateSarExportMutation(sar);
  const questionsQuery = useSarQuestionsQuery(sar);

  const activeJobId =
    sar.activeJobId ??
    reviewJobId ??
    (sar.generation && sar.generation.status !== 'done' ? sar.generation.jobId : null);

  const effectiveJump = pendingFieldJump ?? localJump;

  useEffect(() => {
    if (!effectiveJump || !narrative || effectiveJump.path !== narrative.template) return;
    if (tab !== 'context') {
      onTabChange('context');
      return;
    }
    const textarea = document.getElementById('sar-summary');
    if (textarea) {
      textarea.scrollIntoView({ block: 'center', behavior: 'smooth' });
      textarea.focus();
    }
    if (pendingFieldJump) onFieldJumpHandled();
    else setLocalJump(null);
  }, [effectiveJump, narrative, onFieldJumpHandled, onTabChange, pendingFieldJump, tab]);

  const handleRecheck = async () => {
    try {
      const job = await startReviewCheck.mutateAsync();
      if (job) {
        setReviewJobId(job.id);
        onReviewJobStarted(job.id);
      }
    } catch {
      toast.error(t('common:errors.unknown'));
    }
  };

  const canGenerateReport = !readOnly && !createExport.isPending;
  const handleGenerateReport = async () => {
    if (!canGenerateReport) return;
    try {
      const result = await createExport.mutateAsync();
      if (!result) return;
      if (result.kind === 'blocked') {
        setExportBlocked({ version: sar.version, issues: result.issues });
        return;
      }
      setExportBlocked(null);
      onExported();
    } catch {
      toast.error(t('common:errors.unknown'));
    }
  };

  useShortcuts([{ hotkey: 'Mod+Enter', action: () => void handleGenerateReport(), enabled: canGenerateReport }]);

  const handleFixField = useCallback(
    (path: string) => {
      if (narrative && path === narrative.template) {
        onTabChange('context');
      } else if (tab !== 'facts') {
        onTabChange('facts');
      }
      setLocalJump({ path, nonce: Date.now() });
    },
    [narrative, onTabChange, tab],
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
    <div className="flex min-h-0 flex-1 flex-col">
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
          {activeJobId ? <SarGenerationStatus sar={sar} jobId={activeJobId} /> : null}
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
            pendingJump={
              effectiveJump && (!narrative || effectiveJump.path !== narrative.template) ? effectiveJump : null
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
        <Button variant="secondary" aria-keyshortcuts="Meta+ArrowLeft Control+ArrowLeft" onClick={onBack}>
          {t('sar:draft.back')}
        </Button>
        <div className="flex flex-wrap items-center gap-sm">
          <Button
            variant="secondary"
            disabled={readOnly || startReviewCheck.isPending}
            onClick={() => void handleRecheck()}
          >
            <Icon icon="ai-review" className="size-4" />
            {t('sar:recheck.button')}
          </Button>
          <Button
            variant="primary"
            aria-keyshortcuts="Meta+Enter Control+Enter"
            disabled={!canGenerateReport}
            onClick={() => void handleGenerateReport()}
          >
            {t('sar:export.generate')}
          </Button>
        </div>
      </footer>
    </div>
  );
}

function SarDraftEditor({
  sar,
  schema,
  draft,
  shown,
  onFocusField,
  pendingJump,
  onJumpHandled,
}: {
  sar: Sar;
  schema: SarSchema;
  draft: SarDraft;
  shown: boolean;
  onFocusField: (path: string) => void;
  pendingJump: { path: string; nonce: number } | null;
  onJumpHandled: () => void;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const readOnly = isSarDraftReadOnly(sar);
  const [toReviewOnly, setToReviewOnly] = useState(false);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => {
    const first =
      draft.sections.find((s) => s.blocking > 0) ?? draft.sections.find((s) => s.toReview > 0) ?? draft.sections[0];
    return new Set(draft.sections.filter((section) => section !== first).map((section) => section.node.path));
  });
  const [history, setHistory] = useState<ReadonlyMap<string, string>>(new Map());
  const [previewed, setPreviewed] = useState<SarObjectRef | null>(null);
  const [pendingFocus, setPendingFocus] = useState<{ path: string; mode: 'jump' | 'field' } | null>(null);
  const [activeField, setActiveField] = useState<string | null>(null);
  const [selectedFields, setSelectedFields] = useState<ReadonlySet<string>>(new Set());
  // J and K go on from here when the active field leaves the list, as an accepted one under "To review".
  const lastIndex = useRef(0);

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

  const setSectionOpen = useCallback((path: string, open: boolean) => {
    setCollapsed((paths) => {
      if (open ? !paths.has(path) : paths.has(path)) return paths;
      const next = new Set(paths);
      if (open) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const jumpTo = useCallback(
    (path: string) => {
      const row = draft.rows.find((r) => r.path === path);
      if (toReviewOnly && !row?.toReview) setToReviewOnly(false);
      const section = draft.sections[sarDraftSectionOf(draft, path)];
      if (section) setSectionOpen(section.node.path, true);
      setPendingFocus({ path, mode: 'jump' });
    },
    [draft, setSectionOpen, toReviewOnly],
  );

  useEffect(() => {
    if (!pendingJump) return;
    jumpTo(pendingJump.path);
    onJumpHandled();
  }, [jumpTo, onJumpHandled, pendingJump]);

  useEffect(() => {
    if (!pendingFocus) return;
    const element = document.getElementById(sarDraftDomId(pendingFocus.path));
    if (element) {
      if (pendingFocus.mode === 'jump') {
        element.scrollIntoView({ block: element.tagName === 'SECTION' ? 'start' : 'center', behavior: 'smooth' });
        element.querySelector<HTMLElement>(FIELD_CONTROL)?.focus({ preventScroll: true });
      } else {
        element.focus({ preventScroll: true });
        element.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
    setPendingFocus(null);
  }, [pendingFocus]);

  const failed = () => toast.error(t('common:errors.unknown'));

  async function write(writes: SarFieldWrite[]) {
    const previous = writes.map((w) => [w.path, sar.values[w.path]?.value ?? ''] as const);
    const updated = await updateFields.mutateAsync(writes).catch(failed);
    if (!updated) return;
    setHistory((h) => new Map([...h, ...previous]));
  }

  const allFields = useMemo(() => sarDraftReviewFields(draft), [draft]);
  const fields = useMemo(
    () => (toReviewOnly ? allFields.filter((f) => f.toReview) : allFields),
    [allFields, toReviewOnly],
  );
  const activeIndex = fields.findIndex((f) => f.path === activeField);
  if (activeIndex >= 0) lastIndex.current = activeIndex;
  const active = fields[activeIndex];
  const unreviewedOf = (field: SarDraftReviewField) =>
    readOnly || !field.editable ? [] : field.rows.filter((r) => isSarValueUnreviewed(r.value)).map((r) => r.path);
  const activeUnreviewed = active ? unreviewedOf(active) : [];
  // A selection outlives the "To review" filter, so it counts every field.
  const selected = allFields.filter((f) => selectedFields.has(f.path) && unreviewedOf(f).length > 0);
  const undoRow =
    active && !active.multiSelect && !readOnly && active.editable
      ? active.rows.find((row) => sarValueStatus(row.value) !== 'case_agent' && history.has(row.path))
      : undefined;

  const actions: SarDraftActions = {
    schema,
    sar,
    readOnly,
    toReviewOnly,
    history,
    write,
    accept: async (paths) => {
      if (paths.length > 0) await markReviewed.mutateAsync(paths).catch(failed);
    },
    reject: async (paths) => {
      if (paths.length > 0) await write(paths.map((path) => ({ path, value: '' })));
    },
    undo: async (paths) => {
      const writes = paths.flatMap((path) => {
        const value = history.get(path);
        return value === undefined ? [] : [{ path, value }];
      });
      if (writes.length === 0) return;
      const updated = await updateFields.mutateAsync(writes).catch(failed);
      if (!updated) return;
      setHistory((h) => new Map([...h].filter(([path]) => !paths.includes(path))));
    },
    addItem: async (container) => {
      await addSarItem.mutateAsync(container).catch(failed);
    },
    addValue: async (container, value) => {
      const before = new Set(sar.items[container] ?? []);
      const updated = await addSarItem.mutateAsync(container).catch(() => {
        failed();
        return null;
      });
      const key = (updated?.items[container] ?? []).filter((k) => !before.has(k)).at(-1);
      if (key === undefined) return;
      await updateFields.mutateAsync([{ path: `${container}[${key}]`, value }]).catch(failed);
    },
    removeItem: async (item) => {
      await removeSarItem.mutateAsync(item).catch(failed);
    },
    questions,
    chooseOption: async (questionId, optionIndex) => {
      await chooseQuestionOption.mutateAsync({ questionId, optionIndex }).catch(failed);
    },
    jumpTo,
    focusField: onFocusField,
    preview: setPreviewed,
    activeField,
    setActiveField,
    selectedFields: new Set(selected.map((f) => f.path)),
  };

  const unreviewed = draft.rows.filter((r) => isSarValueUnreviewed(r.value)).map((r) => r.path);

  const moveTo = (target: SarDraftReviewField | undefined) => {
    if (!target) return;
    const section = draft.sections[target.section];
    if (section) setSectionOpen(section.node.path, true);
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
  const acceptSelection = () => {
    void actions.accept(selected.flatMap(unreviewedOf));
    clearSelection();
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
        action: () => (selected.length > 0 ? acceptSelection() : void actions.accept(activeUnreviewed)),
        enabled: selected.length > 0 || activeUnreviewed.length > 0,
        yieldToControls: true,
      },
      {
        hotkey: 'R',
        action: () => {
          if (active?.multiSelect) for (const path of activeUnreviewed) void actions.removeItem(path);
          else void actions.reject(activeUnreviewed);
        },
        enabled: activeUnreviewed.length > 0,
      },
      {
        hotkey: 'E',
        action: () =>
          active &&
          document.getElementById(sarDraftDomId(active.path))?.querySelector<HTMLElement>(FIELD_CONTROL)?.focus(),
        enabled: !!active && !readOnly && active.editable,
      },
      {
        hotkey: 'U',
        action: () =>
          undoRow && void actions.undo(undoRow.precision ? [undoRow.path, undoRow.precision.path] : [undoRow.path]),
        enabled: !!undoRow,
      },
      {
        hotkey: 'X',
        action: () => active && setSelectedFields((paths) => toggled(paths, active.path)),
        enabled: activeUnreviewed.length > 0,
      },
      {
        hotkey: 'A',
        action: () =>
          active &&
          setSelectedFields(
            (paths) =>
              new Set([
                ...paths,
                ...fields.filter((f) => f.section === active.section && unreviewedOf(f).length > 0).map((f) => f.path),
              ]),
          ),
        enabled: !!active,
      },
      { hotkey: 'Shift+A', action: clearSelection, enabled: selected.length > 0 },
      { hotkey: 'T', action: () => setToReviewOnly((only) => !only) },
      { hotkey: { key: '/' }, action: () => document.getElementById(SAR_DRAFT_FIND_ID)?.focus() },
    ],
    shown,
  );

  return (
    <SarDraftContext.Provider value={actions}>
      <div className="flex flex-col gap-md p-md">
        {readOnly ? (
          <Callout color="purple" icon="lock" bordered>
            {t('sar:draft.read_only')}
          </Callout>
        ) : null}
        <DraftToolbar
          draft={draft}
          selectedCount={selected.length}
          onAcceptSelection={acceptSelection}
          onClearSelection={clearSelection}
          toReviewOnly={toReviewOnly}
          onToReviewOnlyChange={setToReviewOnly}
          unreviewed={unreviewed.length}
          onAcceptAll={() => void actions.accept(unreviewed)}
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
        {draft.sections.map((section) => (
          <DraftSectionCard
            key={section.node.path}
            section={section}
            open={!collapsed.has(section.node.path)}
            onOpenChange={(open) => setSectionOpen(section.node.path, open)}
          />
        ))}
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

const FIELD_CONTROL = 'input, textarea, button[aria-haspopup], button[role="radio"], [role="combobox"]';
const SAR_DRAFT_FIND_ID = 'sar-draft-find';

function toggled(paths: ReadonlySet<string>, path: string): ReadonlySet<string> {
  const next = new Set(paths);
  if (!next.delete(path)) next.add(path);
  return next;
}

function DraftToolbar({
  draft,
  selectedCount,
  onAcceptSelection,
  onClearSelection,
  toReviewOnly,
  onToReviewOnlyChange,
  unreviewed,
  onAcceptAll,
  readOnly,
  onJump,
}: {
  draft: SarDraft;
  selectedCount: number;
  onAcceptSelection: () => void;
  onClearSelection: () => void;
  toReviewOnly: boolean;
  onToReviewOnlyChange: (value: boolean) => void;
  unreviewed: number;
  onAcceptAll: () => void;
  readOnly: boolean;
  onJump: (path: string) => void;
}) {
  const { t } = useTranslation(['sar']);
  const [query, setQuery] = useState('');
  const matches = findSarDraftRows(draft.rows, query).slice(0, 10);

  return (
    <div className="border-purple-background bg-purple-background-light flex flex-col gap-sm rounded-lg border p-md">
      <div className="flex flex-wrap items-center gap-md">
        <span className="text-s text-purple-primary font-medium">
          {t('sar:draft.summary', { toReview: draft.toReview, blocking: draft.blocking, warnings: draft.warnings })}
        </span>
        <label className="flex items-center gap-sm text-s">
          <Switch checked={toReviewOnly} onCheckedChange={onToReviewOnlyChange} />
          {t('sar:draft.to_review_filter')}
        </label>
        {!readOnly && unreviewed > 0 ? (
          <Button variant="secondary" size="small" className="ms-auto" onClick={onAcceptAll}>
            <Icon icon="tick" className="size-4" />
            {t('sar:draft.bulk.accept_all', { count: unreviewed })}
          </Button>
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
      <div className="relative">
        <Input
          id={SAR_DRAFT_FIND_ID}
          type="search"
          aria-keyshortcuts="/"
          aria-label={t('sar:draft.find.label')}
          placeholder={t('sar:draft.find.placeholder')}
          startAdornment="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query.trim() !== '' ? (
          <ul
            aria-label={t('sar:draft.find.results')}
            className="border-grey-border bg-surface-card absolute inset-x-0 top-full z-10 mt-xs flex max-h-80 flex-col overflow-y-auto rounded-md border p-xs shadow-md"
          >
            {matches.length === 0 ? (
              <li className="text-s text-grey-secondary p-sm">{t('sar:draft.find.none')}</li>
            ) : (
              matches.map((row) => (
                <li key={row.path}>
                  <button
                    type="button"
                    className="hover:bg-purple-background-light flex w-full flex-col items-start rounded-sm p-sm text-start"
                    onClick={() => {
                      setQuery('');
                      onJump(row.path);
                    }}
                  >
                    <span className="text-s">{row.field.label}</span>
                    <span className="text-2xs text-grey-secondary">{row.path}</span>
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
    <section aria-label={section.label} className="border-grey-border rounded-md border">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        id={`${contentId}-toggle`}
        className="flex w-full items-center gap-sm p-md text-start"
        onClick={() => onOpenChange(!open)}
      >
        <Icon icon="caret-down" className={cn('size-4 transition-transform', !open && '-rotate-90')} />
        <span className="text-m font-medium">{section.label}</span>
        <span className="ms-auto flex gap-xs">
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
        </span>
      </button>
      {open ? (
        <div id={contentId} className="border-grey-border border-t p-md">
          <SarDraftNodeView node={section.node} depth={0} />
        </div>
      ) : null}
    </section>
  );
}
