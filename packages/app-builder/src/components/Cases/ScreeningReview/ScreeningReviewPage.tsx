import { Callout } from '@app-builder/components/Callout';
import { Page } from '@app-builder/components/Page';
import { MY_INBOX_ID } from '@app-builder/constants/inboxes';
import type { InboxMetadata } from '@app-builder/models/inbox';
import {
  adjacentScreeningReviewItem,
  applyScreeningReviewSession,
  awaitsEscalation,
  awaitsMoreMatches,
  canEscalateScreeningReviewCase,
  compareScreeningReviewFields,
  countScreeningReviewFilters,
  groupScreeningReviewItems,
  isLastOpenScreeningOfCase,
  isListedInScreeningReviewSession,
  isPendingReviewItem,
  isSettledScreeningReviewGroup,
  matchesScreeningReviewFilter,
  type ScreeningReviewFilter,
  type ScreeningReviewItem,
  type ScreeningReviewScreeningState,
  screeningReviewCards,
  screeningReviewGroupKey,
  screeningReviewGroupPendingItems,
  screeningReviewHitsSkippedBy,
  screeningReviewScreeningState,
  willEscalateScreeningReviewCase,
} from '@app-builder/models/screening-review';
import { useScreeningReviewPageQuery } from '@app-builder/queries/cases/screening-review-page';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { Link, useRouter } from '@tanstack/react-router';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, cn, Tag, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { FilterInboxSelector } from '../Inbox/FilterBar/FilterInboxSelector';
import { CasesNavigationTabs } from '../Navigation/Tabs';
import {
  ActionDock,
  canRequestConfirmation,
  DecisionTag,
  HitTentativeTag,
  ReadOnlyDock,
  type ScreeningStateActions,
  ScreeningStateNote,
  StepTag,
} from './ActionDock';
import { BatchPanel, NoHitStackSummary } from './BatchSummary';
import { emptyBatchSelection, withoutSelected, withSelected } from './batch-selection';
import { DETAILS_PANEL_TABS, DetailsPanel, type DetailsPanelTab } from './DetailsPanel';
import type { ScreeningReviewEscalationTarget } from './EscalationTooltip';
import { HitList } from './HitList';
import { LoadMoreCases } from './LoadMoreCases';
import { useMappedProperties } from './MatchedFieldChips';
import { openInNewTabAfter, PendingDecisionProvider } from './pending-decision';
import { QueueFilters } from './QueueFilters';
import { type ScreeningReviewNotice, useReviewDecisions } from './review-decisions';
import { ScreeningReviewHit } from './ScreeningReviewHit';
import { ShortcutButton } from './ShortcutButton';
import { ShortcutHelp, ShortcutKeys } from './ShortcutHelp';
import { ScreeningReviewShortcutProvider, useScreeningReviewShortcuts } from './shortcuts';

export interface ScreeningReviewSearch {
  inboxId?: string;
  filter: ScreeningReviewFilter;
  /** Matched against case names. */
  q?: string;
  hit?: string;
}

interface ScreeningReviewPageProps {
  search: ScreeningReviewSearch;
  onSearchChange: (search: ScreeningReviewSearch) => void;
  canViewAdminSections: boolean;
  canViewRiskLevel: boolean;
  /** The analyst's decisions are final. Otherwise they go to a validator. */
  canValidate: boolean;
  /** Ending a screening without loading its other matches needs the dismiss permission. */
  canDismissScreenings: boolean;
  inboxes: ScreeningReviewInbox[];
}

export interface ScreeningReviewInbox extends InboxMetadata {
  canEditSettings?: boolean;
  escalationInboxId?: string;
  escalationInboxName?: string;
}

export function ScreeningReviewPage(props: ScreeningReviewPageProps) {
  return (
    <ScreeningReviewShortcutProvider scope="screening-review">
      <ReviewStream {...props} />
    </ScreeningReviewShortcutProvider>
  );
}

function ShortcutHint({ onOpenHelp }: { onOpenHelp: () => void }) {
  const { t } = useTranslation(['cases']);
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-sm gap-y-xs text-xs text-grey-secondary">
      <span className="inline-flex items-center gap-xs">
        <ShortcutKeys hotkeys={['J', 'K']} />
        {t('cases:screening_review.hint.next_previous_hit')}
      </span>
      <span className="inline-flex items-center gap-xs">
        <ShortcutKeys hotkeys={['M', 'N']} />
        {t('cases:screening_review.hint.decide')}
      </span>
      <span className="inline-flex items-center gap-xs">
        <ShortcutKeys hotkeys={['X', 'A']} />
        {t('cases:screening_review.hint.select')}
      </span>
      <span className="inline-flex items-center gap-xs">
        <ShortcutKeys hotkeys={['Enter']} />
        {t('cases:screening_review.hint.validate')}
      </span>
      <button
        type="button"
        onClick={onOpenHelp}
        className="inline-flex cursor-pointer items-center gap-xs rounded-md focus-visible:outline-2 focus-visible:outline-purple-primary"
      >
        <ShortcutKeys hotkeys={['?']} />
        {t('cases:screening_review.hint.all_keys')}
      </button>
    </div>
  );
}

/*
 * Breakpoints on the page area, which leaves out the collapsed 56px sidebar: 1100px and 1650px
 * windows. Below 1044px the list collapses to a rail and opens over the hit. From 1594px the
 * details panel docks; below that, it floats over the hit, since docking it beside the list would
 * leave the hit a column too narrow to compare.
 */
const WIDE_PAGE_WIDTH = 1044;

/** Full class names, so Tailwind finds every one. */
function gridColumns(listCollapsed: boolean, panelOpen: boolean) {
  return cn(
    'grid-cols-[2.5rem_minmax(0,1fr)]',
    !listCollapsed && '@min-[1044px]/review:grid-cols-[270px_minmax(0,1fr)]',
    panelOpen &&
      (listCollapsed
        ? '@min-[1594px]/review:grid-cols-[2.5rem_minmax(0,1fr)_480px]'
        : '@min-[1594px]/review:grid-cols-[270px_minmax(0,1fr)_480px]'),
  );
}

function listPlacement(listCollapsed: boolean, overlayOpen: boolean) {
  return cn(
    // Narrow pages: hidden behind the rail, or open over the hit.
    overlayOpen ? 'absolute inset-y-0 start-0 z-20 flex w-[270px] bg-surface-page pe-sm shadow-lg' : 'hidden',
    listCollapsed
      ? '@min-[1044px]/review:hidden'
      : '@min-[1044px]/review:static @min-[1044px]/review:flex @min-[1044px]/review:h-full @min-[1044px]/review:w-auto @min-[1044px]/review:pe-0 @min-[1044px]/review:shadow-none',
  );
}

const PANEL_PLACEMENT =
  'absolute inset-y-0 end-0 z-10 w-[min(480px,100%)] shadow-lg @min-[1594px]/review:static @min-[1594px]/review:w-auto @min-[1594px]/review:shadow-none';

/** The collapsed list: a button that opens it, with the hits left to review. */
function ListRail({
  listId,
  remaining,
  partial,
  onOpen,
  className,
}: {
  listId: string;
  remaining: number;
  partial: boolean;
  onOpen: () => void;
  className?: string;
}) {
  const { t } = useTranslation(['cases']);
  return (
    // The top padding keeps the badge inside the grid, which clips what overflows it.
    <div className={cn('flex flex-col items-center pt-2', className)}>
      <Button
        variant="secondary"
        mode="icon"
        className="relative"
        aria-controls={listId}
        aria-expanded={false}
        aria-keyshortcuts="["
        onClick={onOpen}
      >
        <Icon icon="left-panel-open" className="size-4" aria-hidden />
        <span className="sr-only">{t('cases:screening_review.list.show')}</span>
        {remaining > 0 ? (
          <Tag
            color="orange"
            size="xs"
            className="absolute -end-2 -top-2 min-w-4 justify-center border-transparent bg-orange-background-light font-semibold text-orange-hover tabular-nums"
          >
            {remaining}
            {partial ? '+' : ''}
          </Tag>
        ) : null}
      </Button>
    </div>
  );
}

function ReviewStream({
  search,
  onSearchChange,
  canViewAdminSections,
  canViewRiskLevel,
  canValidate,
  canDismissScreenings,
  inboxes,
}: ScreeningReviewPageProps) {
  const { t } = useTranslation(['cases', 'common']);
  const router = useRouter();
  const allInboxes = [{ id: MY_INBOX_ID, name: t('cases:inbox.my-inbox.link') }, ...inboxes];
  const selectedInbox = allInboxes.find((inbox) => inbox.id === search.inboxId) ?? allInboxes[0]!;
  const query = useScreeningReviewPageQuery({
    inboxId: selectedInbox.id,
    filter: search.filter,
    name: search.q,
  });
  const mappedProperties = useMappedProperties();
  const [helpOpen, setHelpOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<DetailsPanelTab>();
  // Wide and narrow pages keep their own list state: collapsed by choice, or open over the hit.
  const [listCollapsed, setListCollapsed] = useState(false);
  const [listOverlayOpen, setListOverlayOpen] = useState(false);
  // The groups whose No hit hits show one card each instead of one stack.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const mainRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [unavailable, setUnavailable] = useState(false);
  const commentRef = useRef<HTMLTextAreaElement>(null);
  const pages = query.data?.pages;
  // A failed read ends the stream, and Retry reads that page again.
  const failed = !!pages?.at(-1)?.failed;
  const serverItems = useMemo(() => {
    // A case read again by a later page, after the queue moved, is listed once.
    const seen = new Set<string>();
    return (pages ?? []).flatMap((page) =>
      (page?.items ?? []).filter((item) => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      }),
    );
  }, [pages]);
  const closedCaseIds = useMemo(() => pages?.flatMap((page) => page?.closedCaseIds ?? []), [pages]);
  const escalations = useMemo(() => pages?.flatMap((page) => page?.escalations ?? []), [pages]);
  const escalationTarget = (inboxId: string): ScreeningReviewEscalationTarget => {
    const inbox = inboxes.find((candidate) => candidate.id === inboxId);
    const canEditInboxSettings = inbox?.canEditSettings ?? false;
    if (!inbox?.escalationInboxId) return { inboxId, canEditInboxSettings };
    return {
      inboxId,
      canEditInboxSettings,
      escalationInboxName: inbox.escalationInboxName ?? t('cases:screening_review.escalation.unknown_inbox'),
    };
  };
  const hasMore = query.hasNextPage || failed;
  const ready = !!query.data && !query.isPlaceholderData;
  // The latest search, read when a delayed write moves the cursor.
  const latestSearch = useRef(search);
  // The query the list reads, as its key names it, so a Load more for another one is told apart.
  const stream = `${selectedInbox.id}\n${search.filter}\n${search.q ?? ''}`;
  const latestStream = useRef(stream);
  useEffect(() => {
    latestSearch.current = search;
    latestStream.current = stream;
  });
  // The hits listed when Load more was clicked, until the next ones arrive.
  const [loadedBeforeMore, setLoadedBeforeMore] = useState<{ stream: string; ids: ReadonlySet<string> }>();
  const decisions = useReviewDecisions({
    serverItems,
    hasMore,
    closedCaseIds: ready && !query.isFetching ? closedCaseIds : undefined,
    escalations: ready && !query.isFetching ? escalations : undefined,
    canValidate,
    escalationInboxName: (inboxId) =>
      escalationTarget(inboxId).escalationInboxName ?? t('cases:screening_review.escalation.unknown_inbox'),
    onNavigate: (itemId) => onSearchChange({ ...latestSearch.current, hit: itemId }),
  });
  const { session, selection, setSelection, pendingDecision } = decisions;
  // Only To review lets a closed case go. All and Validated read closed cases, so they keep it.
  // An escalated case leaves every filter: it is no longer the user's.
  const viewSession = useMemo(
    () =>
      search.filter === 'to_review'
        ? session
        : { ...session, hiddenCases: session.hiddenCases.filter((caseId) => !!session.escalated[caseId]) },
    [session, search.filter],
  );
  const reviewItems = useMemo(() => applyScreeningReviewSession(serverItems, viewSession), [serverItems, viewSession]);
  const groups = useMemo(() => {
    if (search.filter !== 'to_review') {
      return groupScreeningReviewItems(reviewItems, hasMore, (item) =>
        matchesScreeningReviewFilter(item, search.filter),
      );
    }
    // To review keeps this visit's decisions listed, so the analyst sees them land, until a group
    // without a Hit has nothing left to decide and its decisions are written.
    // A case whose escalation failed stays listed, so the analyst can retry it.
    const escalationDue = new Set(
      reviewItems
        .filter((item) => awaitsEscalation(item) && willEscalateScreeningReviewCase(reviewItems, item.caseId))
        .map((item) => item.caseId),
    );
    return groupScreeningReviewItems(
      reviewItems,
      hasMore,
      (item) => isListedInScreeningReviewSession(item, session) || escalationDue.has(item.caseId),
    ).filter((group) => !isSettledScreeningReviewGroup(group, session));
  }, [reviewItems, hasMore, session, search.filter]);
  const loadedCounts = useMemo(() => countScreeningReviewFilters(reviewItems), [reviewItems]);
  // Pages fill the selected filter in case order, so the loaded hits count no other filter until
  // All has loaded every page: a partial All page can hold only validated hits.
  const counts: Partial<Record<ScreeningReviewFilter, number>> =
    search.filter !== 'all' ? { [search.filter]: loadedCounts[search.filter] } : hasMore ? {} : loadedCounts;
  const items = useMemo(() => groups.flatMap((group) => group.items), [groups]);
  const active = items.find((item) => item.id === search.hit) ?? items.find(isPendingReviewItem) ?? items[0];
  const selectedItems = items.filter((item) => selection.has(item.id) && isPendingReviewItem(item));
  const batchMode = selectedItems.length > 0;
  const reviewable = !!active && isPendingReviewItem(active);
  const draftId = active?.id;
  // The end of the queue: nothing left to decide, and nothing left to load.
  const allReviewed =
    ready &&
    !hasMore &&
    search.filter !== 'validated' &&
    !loadedCounts.to_review &&
    !reviewItems.some(awaitsMoreMatches);
  const activeDraft = decisions.draftFor(draftId);

  useEffect(() => {
    // Wait for fresh data before declaring a bookmarked hit unavailable.
    if (!ready || query.isFetching || failed) return;
    // A hit decided this visit leaves with its case or its settled group, not because it vanished.
    const hidden =
      (!!search.hit && !!session.decided[search.hit]) ||
      viewSession.hiddenCases.some((caseId) => search.hit?.startsWith(`${caseId}:`));
    if (search.hit && !hidden && !items.some((item) => item.id === search.hit)) setUnavailable(true);
    if (active?.id !== search.hit) onSearchChange({ ...search, hit: active?.id });
  }, [ready, query.isFetching, failed, items, active?.id, search, onSearchChange, viewSession.hiddenCases]);

  useEffect(() => {
    if (!loadedBeforeMore) return;
    setLoadedBeforeMore(undefined);
    // Cases read for an earlier inbox, filter or name move no cursor.
    if (loadedBeforeMore.stream !== stream) return;
    // The cursor moves to the first new hit, so the list scrolls down to it rather than back up.
    const added = items.filter((item) => !loadedBeforeMore.ids.has(item.id));
    const first = added.find(isPendingReviewItem) ?? added[0];
    if (first) onSearchChange({ ...latestSearch.current, hit: first.id });
  }, [loadedBeforeMore, stream, items, onSearchChange]);

  const select = (item: ScreeningReviewItem | undefined) => {
    if (!item || !ready) return;
    setUnavailable(false);
    decisions.clearNotice();
    onSearchChange({ ...search, hit: item.id });
  };
  const move = (direction: -1 | 1, byGroup = false) =>
    select(adjacentScreeningReviewItem(groups, active?.id, direction, byGroup, expanded));
  const changeDraft = (next: Parameters<typeof decisions.changeDraft>[1]) => {
    if (draftId) decisions.changeDraft(draftId, next);
  };
  /** A decision stacks its groups' No hit hits again. */
  const collapse = (decided: readonly ScreeningReviewItem[]) =>
    setExpanded((current) => {
      const keys = decided.map(screeningReviewGroupKey).filter((key) => current.has(key));
      if (!keys.length) return current;
      const next = new Set(current);
      for (const key of keys) next.delete(key);
      return next;
    });
  // While the previous search's page still shows, its hits take no decision.
  const submit = () => {
    if (!ready || !draftId || !reviewable) return;
    setUnavailable(false);
    collapse([active]);
    decisions.submit(active, draftId);
  };
  const activeEscalationTarget = active ? escalationTarget(active.inboxId) : undefined;
  const confirmationRequestable =
    !!activeEscalationTarget && canRequestConfirmation(activeDraft, activeEscalationTarget);
  const requestConfirmation = () => {
    if (!ready || !draftId || !reviewable || !confirmationRequestable) return;
    setUnavailable(false);
    collapse([active]);
    decisions.submit(active, draftId, 'tentative_review');
  };
  const submitBatch = () => {
    if (!ready) return;
    setUnavailable(false);
    collapse(selectedItems);
    decisions.submitBatch(selectedItems, active?.id);
  };
  /** Selects the cursor's hit, or clears it when it is selected. */
  const toggleActive = () => {
    if (!active || !isPendingReviewItem(active)) return;
    const ids = [active.id];
    setSelection((current) => (current.has(active.id) ? withoutSelected(current, ids) : withSelected(current, ids)));
  };
  /** Shows a group's No hit hits one card each, or stacked again. */
  const toggleNoHitStack = (groupKey: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(groupKey)) next.add(groupKey);
      return next;
    });
  const activeGroup = () => groups.find((group) => group.items.some((item) => item.id === active?.id));
  // The No hit stack under the cursor, which + and - show one by one or stack again.
  const activeStackGroup =
    active?.status === 'no_hit'
      ? groups.find(
          (group) =>
            group.items.some((item) => item.id === active.id) &&
            group.items.filter((item) => item.status === 'no_hit').length > 1,
        )
      : undefined;
  const activeStackExpanded = !!activeStackGroup && expanded.has(activeStackGroup.key);
  // The stacked No hit hits under the cursor, shown as a list instead of the cursor's hit.
  const activeStack = activeStackGroup
    ? screeningReviewCards(activeStackGroup, expanded).find(
        (card) => card.kind === 'no_hit_stack' && card.items.some((item) => item.id === active?.id),
      )
    : undefined;

  const openActiveCase = () => {
    if (!active) return;
    const { href } = router.buildLocation({
      to: '/cases/m/$caseId',
      params: { caseId: fromUUIDtoSUUID(active.caseId) },
    });
    if (pendingDecision.hasUnsaved()) openInNewTabAfter(href, pendingDecision.flush);
    else window.open(href, '_blank', 'noopener');
  };

  /** One note per state of the stack's screenings, and one per screening with matches to load. */
  const stackStateNotes = (stack: readonly ScreeningReviewItem[]) => {
    const notes = new Map<string, [ScreeningReviewItem, ScreeningReviewScreeningState]>();
    for (const item of stack) {
      const state = screeningReviewScreeningState(reviewItems, item, session);
      if (state === 'in_review') continue;
      const key = state === 'load_more' ? `${state}:${item.screeningId}` : state;
      if (!notes.has(key)) notes.set(key, [item, state]);
    }
    return [...notes.values()];
  };

  const stateActions: ScreeningStateActions = {
    onMatchesLoaded: decisions.refreshPage,
    // Not on the previous search's page, nor on a screening that holds a Hit or a case that escalates.
    canCloseCase: (item) =>
      ready &&
      canDismissScreenings &&
      isLastOpenScreeningOfCase(reviewItems, item) &&
      !reviewItems.some(
        (other) =>
          (other.screeningId === item.screeningId && other.status === 'confirmed_hit') ||
          (other.caseId === item.caseId && awaitsEscalation(other)),
      ),
    onCaseClosed: decisions.caseClosed,
    escalationTarget: (item) => escalationTarget(item.inboxId),
    canEscalateCase: (item) => ready && canEscalateScreeningReviewCase(reviewItems, item.caseId),
    onCaseEscalated: decisions.caseEscalated,
  };

  const canNavigate = ready && !helpOpen;
  const panelOpen = !!panelTab && !!active;
  /** Opens the panel on `tab`, or closes it when `tab` is already shown. */
  const togglePanel = (tab: DetailsPanelTab) => setPanelTab((current) => (current === tab ? undefined : tab));
  // The layout follows container queries; the width is only read to know what a toggle means.
  const isNarrow = () => (mainRef.current?.clientWidth ?? WIDE_PAGE_WIDTH) < WIDE_PAGE_WIDTH;
  const toggleList = () => {
    if (isNarrow()) setListOverlayOpen((open) => !open);
    else setListCollapsed((collapsed) => !collapsed);
  };

  const canDecide = canNavigate && reviewable && !batchMode;

  useScreeningReviewShortcuts([
    { hotkey: 'J', action: () => move(1), enabled: canNavigate },
    { hotkey: 'ArrowDown', action: () => move(1), enabled: canNavigate },
    { hotkey: 'K', action: () => move(-1), enabled: canNavigate },
    { hotkey: 'ArrowUp', action: () => move(-1), enabled: canNavigate },
    { hotkey: 'Shift+J', action: () => move(1, true), enabled: canNavigate },
    { hotkey: 'Shift+K', action: () => move(-1, true), enabled: canNavigate },
    { hotkey: 'M', action: () => changeDraft({ decision: 'confirmed_hit' }), enabled: canDecide },
    { hotkey: 'N', action: () => changeDraft({ decision: 'no_hit' }), enabled: canDecide },
    {
      hotkey: 'C',
      action: () => commentRef.current?.focus(),
      // The comment waits for a decision, except in a batch, which is No hit.
      enabled: (canDecide && !!activeDraft.decision) || (canNavigate && batchMode),
    },
    {
      hotkey: 'Enter',
      action: batchMode ? submitBatch : submit,
      enabled: batchMode ? canNavigate : canDecide && !!activeDraft.decision,
      yieldToControls: true,
    },
    {
      hotkey: 'Shift+Enter',
      action: requestConfirmation,
      enabled: canDecide && confirmationRequestable,
      yieldToControls: true,
    },
    { hotkey: 'U', action: pendingDecision.undo, enabled: canNavigate && pendingDecision.undoable },
    { hotkey: 'X', action: toggleActive, enabled: canNavigate && reviewable },
    // Space keeps pressing a focused button or checkbox, but toggles the hit when a hit card has focus.
    { hotkey: 'Space', action: toggleActive, enabled: canNavigate && reviewable, yieldToControls: true },
    {
      hotkey: 'A',
      action: () => {
        if (!active) return;
        const ids = screeningReviewGroupPendingItems(groups, active.id).map((item) => item.id);
        setSelection((current) => withSelected(current, ids));
      },
      enabled: canNavigate && !!active,
    },
    {
      hotkey: 'Shift+A',
      action: () => {
        const group = activeGroup();
        if (group)
          setSelection((current) =>
            withoutSelected(
              current,
              group.items.map((item) => item.id),
            ),
          );
      },
      enabled: canNavigate && !!active,
    },
    { hotkey: 'O', action: openActiveCase, enabled: canNavigate && !!active },
    ...DETAILS_PANEL_TABS.map(({ tab, hotkey }) => ({
      hotkey,
      action: () => togglePanel(tab),
      enabled: canNavigate && !!active,
    })),
    { hotkey: { key: '[' }, action: toggleList, enabled: canNavigate },
    { hotkey: { key: '(' }, action: toggleList, enabled: canNavigate },
    {
      hotkey: { key: '+' },
      action: () => activeStackGroup && toggleNoHitStack(activeStackGroup.key),
      enabled: canNavigate && !!activeStackGroup,
    },
    {
      hotkey: { key: '-' },
      action: () => activeStackGroup && toggleNoHitStack(activeStackGroup.key),
      enabled: canNavigate && activeStackExpanded,
    },
    { hotkey: '?', action: () => setHelpOpen(true) },
    {
      hotkey: 'Escape',
      // The help closes first, then the panel, then the list over the hit, then the selection clears.
      // Other dialogs keep their own Escape.
      action: () => {
        if (helpOpen) setHelpOpen(false);
        else if (panelOpen) setPanelTab(undefined);
        else if (listOverlayOpen && isNarrow()) setListOverlayOpen(false);
        else if (batchMode) setSelection(emptyBatchSelection);
        else changeDraft({ decision: undefined });
      },
      allowInModal: helpOpen,
    },
  ]);

  const changeSearch = (next: Partial<ScreeningReviewSearch>) => {
    setUnavailable(false);
    decisions.reset();
    onSearchChange({ ...search, ...next, hit: undefined });
  };

  return (
    <PendingDecisionProvider hasUnsaved={pendingDecision.hasUnsaved} flush={pendingDecision.flush}>
      <Page.Main ref={mainRef} className="@container/review h-screen max-h-screen min-h-0 overflow-hidden">
        <Page.Content className="min-h-0 gap-md">
          <div className="shrink-0">
            <CasesNavigationTabs showAdminSections={canViewAdminSections} inboxId={selectedInbox.id} />
          </div>
          <ReviewNotices notice={decisions.notice} unavailable={unavailable} />
          {query.isError || failed ? (
            <div role="alert" className="flex shrink-0 items-center gap-md rounded border border-grey-border p-md">
              <p>{t('cases:screening_review.load_error')}</p>
              <Button variant="secondary" disabled={query.isFetching} onClick={() => void query.refetch()}>
                {t('cases:screening_review.retry')}
              </Button>
            </div>
          ) : null}
          {query.isPending ? (
            <p role="status" className="shrink-0">
              {t('cases:screening_review.loading')}
            </p>
          ) : null}
          <div
            className={cn(
              'relative grid min-h-0 min-w-0 flex-1 grid-rows-1 gap-lg overflow-hidden',
              gridColumns(listCollapsed, panelOpen),
            )}
            aria-busy={query.isFetching}
          >
            <div className="relative min-h-0 min-w-0">
              <ListRail
                listId={listId}
                remaining={counts.to_review ?? 0}
                partial={hasMore}
                onOpen={toggleList}
                className={cn(!listCollapsed && '@min-[1044px]/review:hidden')}
              />
              <div
                id={listId}
                className={cn('min-h-0 min-w-0 flex-col gap-sm', listPlacement(listCollapsed, listOverlayOpen))}
              >
                <div className="flex shrink-0 flex-col gap-sm">
                  <div className="flex items-center gap-xs">
                    <div className="min-w-0 flex-1">
                      <FilterInboxSelector
                        inboxes={allInboxes}
                        selectedInbox={selectedInbox}
                        onSelectInbox={(inbox) => {
                          if (inbox.id !== selectedInbox.id) changeSearch({ inboxId: inbox.id });
                        }}
                        variant="secondary"
                      />
                    </div>
                    <Button
                      variant="secondary"
                      mode="icon"
                      aria-label={t('cases:screening_review.list.hide')}
                      aria-controls={listId}
                      aria-expanded
                      aria-keyshortcuts="["
                      onClick={toggleList}
                    >
                      <Icon icon="left-panel-close" className="size-4" aria-hidden />
                    </Button>
                  </div>
                  <QueueFilters
                    filter={search.filter}
                    counts={counts}
                    partial={hasMore}
                    query={search.q}
                    onFilterChange={(filter) => changeSearch({ filter })}
                    onQueryChange={(q) => changeSearch({ q })}
                  />
                  {allReviewed && items.length ? (
                    <AllReviewedNotice onShowValidated={() => changeSearch({ filter: 'validated' })} />
                  ) : null}
                </div>
                <div className="relative min-h-0 flex-1">
                  <HitList
                    groups={groups}
                    activeId={active?.id}
                    ready={ready}
                    selection={selection}
                    onSelectionChange={setSelection}
                    expanded={expanded}
                    onToggleNoHitStack={toggleNoHitStack}
                    onActivate={select}
                    mappedProperties={mappedProperties}
                    footer={
                      ready && query.hasNextPage ? (
                        <LoadMoreCases
                          loading={query.isFetchingNextPage}
                          // A refetch reads every loaded page again, and Load more would cancel it.
                          disabled={query.isFetching}
                          onLoadMore={() => {
                            const loaded = { stream, ids: new Set(items.map((item) => item.id)) };
                            void query.fetchNextPage().then(() => {
                              // A completion for an earlier query leaves the current query's snapshot alone.
                              if (latestStream.current === loaded.stream) setLoadedBeforeMore(loaded);
                            });
                          }}
                        />
                      ) : null
                    }
                  />
                </div>
                <ShortcutHint onOpenHelp={() => setHelpOpen(true)} />
              </div>
            </div>
            {batchMode ? (
              <BatchPanel
                items={selectedItems}
                selection={selection}
                onSelectionChange={setSelection}
                onSubmit={submitBatch}
                commentRef={commentRef}
              />
            ) : activeStack?.kind === 'no_hit_stack' ? (
              <NoHitStackSummary items={activeStack.items}>
                {stackStateNotes(activeStack.items).map(([item, state]) => (
                  <ScreeningStateNote
                    key={`${item.screeningId}:${state}`}
                    item={item}
                    state={state}
                    actions={stateActions}
                  />
                ))}
              </NoHitStackSummary>
            ) : active ? (
              <div className="flex min-h-0 min-w-0 flex-col gap-md">
                <ScreeningReviewHit
                  key={active.id}
                  item={active}
                  comparisons={compareScreeningReviewFields(active, mappedProperties(active.customer.objectType))}
                  canViewRiskLevel={canViewRiskLevel}
                  tags={
                    <>
                      <StepTag item={active} decidedThisVisit={!!session.decided[active.id]} />
                      <DecisionTag status={active.status} />
                      <HitTentativeTag item={active} />
                    </>
                  }
                  actions={
                    <>
                      {DETAILS_PANEL_TABS.map(({ tab, hotkey }) => (
                        <ShortcutButton
                          key={tab}
                          tone="neutral"
                          hotkeys={[hotkey]}
                          aria-pressed={panelTab === tab}
                          aria-keyshortcuts={hotkey}
                          onClick={() => togglePanel(tab)}
                        >
                          {t(`cases:screening_review.panel.tab.${tab}`)}
                        </ShortcutButton>
                      ))}
                      <ShortcutButton tone="neutral" hotkeys={['O']} aria-keyshortcuts="O" onClick={openActiveCase}>
                        {t('cases:screening_review.open_case')}
                      </ShortcutButton>
                    </>
                  }
                />
                {reviewable ? (
                  <ActionDock
                    item={active}
                    draft={activeDraft}
                    onDraftChange={changeDraft}
                    onSubmit={submit}
                    onRequestConfirmation={requestConfirmation}
                    escalationTarget={escalationTarget(active.inboxId)}
                    onCancel={() => changeDraft({ decision: undefined, comment: '' })}
                    skippedCount={screeningReviewHitsSkippedBy(reviewItems, active).length}
                    commentRef={commentRef}
                  />
                ) : (
                  <ReadOnlyDock
                    item={active}
                    state={screeningReviewScreeningState(reviewItems, active, session)}
                    // A tentative review shows its comment on its own.
                    sessionComment={
                      session.decided[active.id]?.tentativeReview ? undefined : session.decided[active.id]?.comment
                    }
                    canMoveNext={!!adjacentScreeningReviewItem(groups, active.id, 1, false, expanded) && canNavigate}
                    onNext={() => move(1)}
                    actions={stateActions}
                  />
                )}
              </div>
            ) : ready && !failed && !items.length ? (
              <EmptyQueue
                inboxId={selectedInbox.id}
                state={
                  // A request scans a bounded number of cases, so it can come back empty with more to read.
                  hasMore
                    ? 'page_empty'
                    : search.q
                      ? 'no_results'
                      : search.filter === 'validated'
                        ? 'no_validated'
                        : allReviewed && Object.keys(session.decided).length
                          ? 'all_reviewed'
                          : 'empty'
                }
                onClearSearch={() => changeSearch({ q: undefined })}
                onShowValidated={() => changeSearch({ filter: 'validated' })}
              />
            ) : null}
            {panelOpen && panelTab && active ? (
              <DetailsPanel
                item={active}
                tab={panelTab}
                inboxes={inboxes}
                onTabChange={setPanelTab}
                onClose={() => setPanelTab(undefined)}
                className={PANEL_PLACEMENT}
              />
            ) : null}
          </div>
        </Page.Content>
        <ShortcutHelp open={helpOpen} onOpenChange={setHelpOpen} />
      </Page.Main>
    </PendingDecisionProvider>
  );
}

function ReviewNotices({ notice, unavailable }: { notice: ScreeningReviewNotice | undefined; unavailable: boolean }) {
  const { t } = useTranslation(['cases']);
  if (notice) {
    return (
      <p role="alert" className="shrink-0 text-red-primary">
        {notice.reason === 'batch_failed'
          ? t('cases:screening_review.batch.failed', { count: notice.count })
          : notice.reason === 'decision_failed'
            ? t('cases:screening_review.decision_failed')
            : t(`cases:screening_review.rejection.${notice.reason}`)}
      </p>
    );
  }
  if (!unavailable) return null;
  return (
    <p role="status" className="shrink-0">
      {t('cases:screening_review.unavailable')}
    </p>
  );
}

type EmptyQueueState = 'empty' | 'all_reviewed' | 'no_validated' | 'no_results' | 'page_empty';

function EmptyQueue({
  inboxId,
  state,
  onClearSearch,
  onShowValidated,
}: {
  inboxId: string;
  state: EmptyQueueState;
  onClearSearch: () => void;
  onShowValidated: () => void;
}) {
  const { t } = useTranslation(['cases']);
  return (
    <div role="status" className="flex flex-col items-start gap-md self-start rounded border border-grey-border p-lg">
      <Typo variant="title2">{t(`cases:screening_review.empty.${state}.title`)}</Typo>
      <p>{t(`cases:screening_review.empty.${state}.description`)}</p>
      {state === 'no_results' ? (
        <Button variant="secondary" onClick={onClearSearch}>
          {t('cases:screening_review.search.clear')}
        </Button>
      ) : state === 'all_reviewed' ? (
        <Button variant="secondary" onClick={onShowValidated}>
          {t('cases:screening_review.all_reviewed.show_validated')}
        </Button>
      ) : state === 'page_empty' ? null : (
        <Link
          to="/cases/inboxes/$inboxId"
          params={{ inboxId: inboxId === MY_INBOX_ID ? inboxId : fromUUIDtoSUUID(inboxId) }}
          className="text-purple-primary underline"
        >
          {t('cases:screening_review.go_to_cases')}
        </Link>
      )}
    </div>
  );
}

/** Shown above the list once its last pending hit is decided, while decided hits stay listed. */
function AllReviewedNotice({ onShowValidated }: { onShowValidated: () => void }) {
  const { t } = useTranslation(['cases']);
  return (
    <Callout role="status" color="purple" icon="tick" iconColor="purple">
      <div className="flex flex-col items-start gap-xs">
        <span className="font-medium">{t('cases:screening_review.empty.all_reviewed.title')}</span>
        <button
          type="button"
          onClick={onShowValidated}
          className="cursor-pointer text-purple-primary underline focus-visible:outline-2 focus-visible:outline-purple-primary"
        >
          {t('cases:screening_review.all_reviewed.show_validated')}
        </button>
      </div>
    </Callout>
  );
}
