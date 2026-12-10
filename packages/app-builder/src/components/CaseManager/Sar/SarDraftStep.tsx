import { Callout } from '@app-builder/components/Callout';
import { IngestedObjectDetailModal } from '@app-builder/components/Data/IngestedObjectDetailModal';
import { Spinner } from '@app-builder/components/Spinner';
import { type Sar, type SarDraftTab, type SarObjectRef } from '@app-builder/models/sar';
import {
  buildSarDraft,
  findSarDraftRows,
  isSarDraftReadOnly,
  isSarValueUnreviewed,
  type SarDraft,
  type SarDraftSection,
  sarDraftSectionOf,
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
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { type SarFieldWrite } from '@app-builder/server/sar';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, cn, Input, Switch, Tabs, Tag } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { type SarDraftActions, SarDraftContext, sarDraftDomId } from './SarDraftContext';
import { SarDraftNodeView } from './SarDraftNodes';
import { SarGenerationStatus } from './SarGenerationStatus';
import { SarStructuredContext } from './SarStructuredContext';

type DraftStepProps = {
  sar: Sar;
  tab: SarDraftTab;
  onTabChange: (tab: SarDraftTab) => void;
  onBack: () => void;
};

export function SarDraftStep({ sar, tab, onTabChange, onBack }: DraftStepProps) {
  const { t } = useTranslation(['sar', 'common']);
  const schemaQuery = useSarSchemaQuery(sar.formatKey);
  if (schemaQuery.isPending) return <Spinner className="m-md size-6" />;
  if (schemaQuery.isError) return <p className="text-grey-secondary p-md">{t('common:global_error')}</p>;
  const narrative = sarInputTextField(schemaQuery.data);
  const showContext = tab === 'context' && narrative !== null;
  return (
    <>
      <div className="px-md pt-md">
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
        {sar.generation && sar.generation.status !== 'done' ? <SarGenerationStatus sar={sar} /> : null}
      </div>
      <div hidden={showContext}>
        <SarDraftEditor sar={sar} schema={schemaQuery.data} />
      </div>
      {narrative ? (
        <div hidden={!showContext}>
          <SarStructuredContext sar={sar} field={narrative} />
        </div>
      ) : null}
      <footer className="flex justify-end border-t border-grey-border px-md py-sm">
        <Button variant="secondary" onClick={onBack}>
          {t('sar:draft.back')}
        </Button>
      </footer>
    </>
  );
}

function SarDraftEditor({ sar, schema }: { sar: Sar; schema: SarSchema }) {
  const { t } = useTranslation(['sar', 'common']);
  const draft = useMemo(() => buildSarDraft(schema, sar), [schema, sar]);
  const readOnly = isSarDraftReadOnly(sar);
  const [toReviewOnly, setToReviewOnly] = useState(false);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => {
    const first =
      draft.sections.find((s) => s.blocking > 0) ?? draft.sections.find((s) => s.toReview > 0) ?? draft.sections[0];
    return new Set(draft.sections.filter((section) => section !== first).map((section) => section.node.path));
  });
  const [history, setHistory] = useState<ReadonlyMap<string, string>>(new Map());
  const [previewed, setPreviewed] = useState<SarObjectRef | null>(null);
  const [jumpTarget, setJumpTarget] = useState<string | null>(null);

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

  useEffect(() => {
    if (!jumpTarget) return;
    const element = document.getElementById(sarDraftDomId(jumpTarget));
    if (element) {
      element.scrollIntoView({ block: 'center', behavior: 'smooth' });
      element.querySelector<HTMLElement>('input, button[aria-haspopup], button[role="radio"]')?.focus();
    }
    setJumpTarget(null);
  }, [jumpTarget]);

  const failed = () => toast.error(t('common:errors.unknown'));

  async function write(writes: SarFieldWrite[]) {
    const previous = writes.map((w) => [w.path, sar.values[w.path]?.value ?? ''] as const);
    const updated = await updateFields.mutateAsync(writes).catch(failed);
    if (!updated) return;
    setHistory((h) => new Map([...h, ...previous]));
  }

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
    jumpTo: (path) => {
      const row = draft.rows.find((r) => r.path === path);
      if (toReviewOnly && !row?.toReview) setToReviewOnly(false);
      const section = draft.sections[sarDraftSectionOf(draft, path)];
      if (section) setCollapsed((paths) => new Set([...paths].filter((p) => p !== section.node.path)));
      setJumpTarget(path);
    },
    preview: setPreviewed,
  };

  const unreviewed = draft.rows.filter((r) => isSarValueUnreviewed(r.value)).map((r) => r.path);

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
            onOpenChange={(open) =>
              setCollapsed((paths) => {
                const next = new Set(paths);
                if (open) next.delete(section.node.path);
                else next.add(section.node.path);
                return next;
              })
            }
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

function DraftToolbar({
  draft,
  toReviewOnly,
  onToReviewOnlyChange,
  unreviewed,
  onAcceptAll,
  readOnly,
  onJump,
}: {
  draft: SarDraft;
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
      <div className="relative">
        <Input
          type="search"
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
