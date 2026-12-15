import {
  TentativeReviewAuthor,
  TentativeReviewTag,
} from '@app-builder/components/CaseManager/ContinuousScreening/TentativeReview';
import { ShortcutKeys } from '@app-builder/components/Shortcuts/ShortcutHelp';
import { SCREENING_HIT_TYPE_T_KEYS, type ScreeningCategory } from '@app-builder/models/screening';
import {
  isPendingReviewItem,
  type ScreeningReviewGroup,
  type ScreeningReviewItem,
  screeningReviewCardLead,
  screeningReviewCards,
  screeningReviewTopicFamilies,
} from '@app-builder/models/screening-review';
import { memo, useId, useLayoutEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Checkbox, cn, Tag, Typo } from 'ui-design-system';
import { DecisionTag } from './ActionDock';
import { type BatchSelection, withoutSelected, withSelected } from './batch-selection';
import { type MappedProperties, MatchedFieldChips } from './MatchedFieldChips';
import { CustomerTypeTag, SimilarityScore } from './ScreeningReviewHit';

type SelectionUpdate = (update: (current: BatchSelection) => BatchSelection) => void;

/** The page's hits, grouped by case. Clicking a card moves the cursor; checkboxes select for a batch. */
export function HitList({
  groups,
  activeId,
  ready,
  selection,
  onSelectionChange,
  expanded,
  onToggleNoHitStack,
  onActivate,
  mappedProperties,
  footer,
}: {
  groups: readonly ScreeningReviewGroup[];
  activeId: string | undefined;
  ready: boolean;
  selection: BatchSelection;
  onSelectionChange: SelectionUpdate;
  expanded: ReadonlySet<string>;
  onToggleNoHitStack: (groupKey: string) => void;
  onActivate: (item: ScreeningReviewItem) => void;
  mappedProperties: MappedProperties;
  footer?: React.ReactNode;
}) {
  const { t } = useTranslation(['cases']);
  const navRef = useRef<HTMLElement>(null);
  const shownGroup = useRef<string | null>(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (nav) shownGroup.current = revealActiveHit(nav, shownGroup.current);
  }, [activeId, groups, expanded]);

  // Moving the cursor must re-render only the groups it leaves and enters: a group gets the active id
  // only when it holds it, and handlers that never change.
  const latest = useRef({ onActivate, onSelectionChange, onToggleNoHitStack });
  useLayoutEffect(() => {
    latest.current = { onActivate, onSelectionChange, onToggleNoHitStack };
  });
  const handlers = useMemo<HitListHandlers>(
    () => ({
      activate: (item) => latest.current.onActivate(item),
      changeSelection: (update) => latest.current.onSelectionChange(update),
      toggleNoHitStack: (groupKey) => latest.current.onToggleNoHitStack(groupKey),
    }),
    [],
  );

  return (
    <nav
      ref={navRef}
      aria-label={t('cases:screening_review.hit_list')}
      className="absolute inset-0 overflow-y-auto overscroll-y-contain"
      onClick={(event) => {
        // A mouse click leaves no focus in the list, so Space and Enter act on the hit under
        // the cursor rather than on the card or checkbox clicked earlier. Keyboard clicks keep it.
        const focused = document.activeElement;
        if (event.detail > 0 && focused instanceof HTMLElement && event.currentTarget.contains(focused)) {
          focused.blur();
        }
      }}
    >
      <ul className="flex flex-col gap-sm">
        {groups.map((group) => (
          <CaseGroup
            key={group.key}
            group={group}
            activeId={group.items.some((item) => item.id === activeId) ? activeId : undefined}
            ready={ready}
            // A string, so typing the batch comment, which rewrites the selection, re-renders no group.
            selectedIds={group.items
              .filter((item) => selection.has(item.id))
              .map((item) => item.id)
              .join('\n')}
            expanded={expanded.has(group.key)}
            mappedProperties={mappedProperties}
            handlers={handlers}
          />
        ))}
      </ul>
      {footer}
    </nav>
  );
}

interface HitListHandlers {
  activate: (item: ScreeningReviewItem) => void;
  changeSelection: SelectionUpdate;
  toggleNoHitStack: (groupKey: string) => void;
}

/**
 * One customer's hits in one case. Its header sticks to the top of the list while its hits scroll.
 * A click on the card outside its hits and controls moves the cursor to its first hit.
 */
const CaseGroup = memo(function CaseGroup({
  group,
  activeId,
  ready,
  selectedIds,
  expanded,
  mappedProperties,
  handlers,
}: {
  group: ScreeningReviewGroup;
  activeId: string | undefined;
  ready: boolean;
  selectedIds: string;
  expanded: boolean;
  mappedProperties: MappedProperties;
  handlers: HitListHandlers;
}) {
  const { t } = useTranslation(['cases']);
  const selectionId = useId();
  const active = activeId !== undefined;
  const selected = new Set(selectedIds ? selectedIds.split('\n') : []);
  const cards = screeningReviewCards(group, expanded ? new Set([group.key]) : undefined);
  const noHitCount = group.items.filter((member) => member.status === 'no_hit').length;
  const first = cards[0];
  const firstHit = first && screeningReviewCardLead(first);
  const pendingIds = group.items.filter(isPendingReviewItem).map((item) => item.id);
  const hasSelected = pendingIds.some((id) => selected.has(id));
  // One hit: its own checkbox selects it, and the counter would only say 1 / 1, or 1 / 1+.
  const single = group.total === 1;
  const selectionLabel = t(
    hasSelected
      ? 'cases:screening_review.batch.deselect_customer_hits'
      : 'cases:screening_review.batch.select_customer_hits',
  );
  // The header and the hits each draw their part of the card's border. A header pulled over the
  // card's border by a negative margin overshoots it: the border snaps to whole device pixels.
  const edge = cn('border-x bg-surface-card', active ? 'border-purple-primary' : 'border-grey-border');
  return (
    <li
      data-review-group={group.key}
      // A mouse shortcut: the keyboard moves the cursor with J and K, so the card takes no focus.
      onClick={(event) => {
        if (!ready || !firstHit) return;
        // Hits, Select all and the stack tags keep their own click.
        const control = event.target instanceof Element ? event.target.closest('button, label, a, input') : null;
        if (control && event.currentTarget.contains(control)) return;
        handlers.activate(firstHit);
      }}
      className={cn('flex min-w-0 flex-col', ready && firstHit && 'cursor-pointer')}
    >
      <div
        data-review-group-header
        className={cn('sticky top-0 z-10 flex flex-col gap-xs rounded-t-md border-t px-3 pt-3', edge)}
      >
        <Typo as="h2" variant="subtitle2" className={cn('min-w-0', active && 'text-purple-primary')}>
          <bdi>{group.customer.name}</bdi>
        </Typo>
        <div className="flex min-w-0 items-center gap-xs">
          <CustomerTypeTag customer={group.customer} />
          {pendingIds.length > 1 ? (
            <label
              htmlFor={selectionId}
              className={cn(
                'ms-auto inline-flex shrink-0 items-center gap-xs text-s text-grey-secondary',
                ready ? 'cursor-pointer' : 'cursor-not-allowed',
              )}
            >
              <Checkbox
                id={selectionId}
                size="small"
                checked={hasSelected ? 'indeterminate' : false}
                disabled={!ready}
                aria-label={selectionLabel}
                onCheckedChange={() =>
                  handlers.changeSelection((current) =>
                    hasSelected
                      ? withoutSelected(
                          current,
                          group.items.map((item) => item.id),
                        )
                      : withSelected(current, pendingIds),
                  )
                }
              />
              <span className="whitespace-nowrap">{selectionLabel}</span>
              <ShortcutKeys hotkeys={[hasSelected ? 'Shift+A' : 'A']} variant="small" />
            </label>
          ) : null}
        </div>
        <p className="flex flex-wrap items-center gap-xs text-xs text-grey-secondary empty:hidden">
          {single ? null : (
            <>
              <Tag
                color="orange"
                size="xs"
                className="border-transparent bg-orange-background-light font-semibold text-orange-hover"
              >
                {group.remaining}
              </Tag>
              <span>{t('cases:screening_review.group_hits_to_review', { count: group.remaining })}</span>
              <span>
                / {group.total}
                {group.incomplete ? '+' : ''}
              </span>
            </>
          )}
          {group.setAside > 0 ? (
            <Tag color="grey" size="xs" className="ms-auto">
              {t('cases:screening_review.set_aside', { count: group.setAside })}
            </Tag>
          ) : null}
        </p>
      </div>
      <ul className={cn('flex flex-col gap-xs rounded-b-md border-b px-3 pt-sm pb-3', edge)}>
        {cards.map((entry) => {
          if (entry.kind === 'no_hit_stack') {
            const item = entry.items.find((member) => member.id === activeId) ?? screeningReviewCardLead(entry);
            return (
              <NoHitStackCard
                key={entry.key}
                item={item}
                groupKey={group.key}
                size={entry.items.length}
                active={item.id === activeId}
                ready={ready}
                handlers={handlers}
              />
            );
          }
          const { item } = entry;
          return (
            <HitCard
              key={entry.key}
              item={item}
              groupKey={group.key}
              active={item.id === activeId}
              ready={ready}
              selectable={isPendingReviewItem(item)}
              selected={selected.has(item.id)}
              mappedProperties={mappedProperties}
              restackSize={item.status === 'no_hit' && noHitCount > 1 ? noHitCount : undefined}
              handlers={handlers}
            />
          );
        })}
      </ul>
    </li>
  );
});

/**
 * Several No hit hits stacked as one small card, with the cards behind it peeking out. It names no
 * hit: its tag shows them one by one.
 */
const NoHitStackCard = memo(function NoHitStackCard({
  item,
  groupKey,
  size,
  active,
  ready,
  handlers,
}: {
  item: ScreeningReviewItem;
  groupKey: string;
  size: number;
  active: boolean;
  ready: boolean;
  handlers: HitListHandlers;
}) {
  const { t } = useTranslation(['cases']);
  const layered = size > 2;
  const unstackLabel = t('cases:screening_review.stack.unstack', { count: size });
  return (
    <li data-review-hit className={cn('relative', layered ? 'pb-2' : 'pb-1')}>
      {layered ? <StackLayer className="inset-x-2 bottom-0" /> : null}
      <StackLayer className={cn('inset-x-1', layered ? 'bottom-1' : 'bottom-0')} />
      <div className="relative">
        <Card
          as="button"
          type="button"
          data-review-hit-card
          data-shortcut-target
          aria-current={active ? 'true' : undefined}
          aria-label={t('cases:screening_review.stack.label', { count: size })}
          disabled={!ready}
          onClick={() => handlers.activate(item)}
          className={cn(
            'flex w-full min-w-0 cursor-pointer items-center gap-xs px-3 py-1.5 text-start focus-visible:outline-2 focus-visible:outline-purple-primary',
            active && 'border-purple-primary bg-purple-background-light',
          )}
        >
          <DecisionTag status="no_hit" />
          {/* Keeps room for the unstack button, which can't sit inside the card's button. */}
          <Tag size="xs" aria-hidden className="invisible ms-auto tabular-nums">
            ×{size}
          </Tag>
        </Card>
        <button
          type="button"
          aria-expanded={false}
          aria-keyshortcuts="+"
          aria-label={unstackLabel}
          title={unstackLabel}
          onClick={() => handlers.toggleNoHitStack(groupKey)}
          className="absolute inset-y-0 end-3 my-auto h-fit cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-purple-primary"
        >
          <Tag size="xs" className="tabular-nums">
            ×{size}
          </Tag>
        </button>
      </div>
    </li>
  );
});

/** One hit. A hit of a shown No hit stack has a − tag that stacks the group's No hit hits again. */
const HitCard = memo(function HitCard({
  item,
  groupKey,
  active,
  ready,
  selectable,
  selected,
  mappedProperties,
  restackSize,
  handlers,
}: {
  item: ScreeningReviewItem;
  groupKey: string;
  active: boolean;
  ready: boolean;
  selectable: boolean;
  selected: boolean;
  mappedProperties: MappedProperties;
  /** How many No hit hits the group stacks again, on one of them. */
  restackSize: number | undefined;
  handlers: HitListHandlers;
}) {
  const { t } = useTranslation(['cases']);
  const restackLabel =
    restackSize === undefined ? undefined : t('cases:screening_review.stack.restack', { count: restackSize });
  return (
    <li data-review-hit className="group/hit relative">
      <Card
        as="button"
        type="button"
        data-review-hit-card
        data-shortcut-target
        aria-current={active ? 'true' : undefined}
        disabled={!ready}
        onClick={() => handlers.activate(item)}
        className={cn(
          'relative flex w-full min-w-0 cursor-pointer flex-col gap-xs px-3 py-2.5 text-start text-small focus-visible:outline-2 focus-visible:outline-purple-primary',
          active && 'border-purple-primary bg-purple-background-light',
          selected && 'bg-purple-background-light',
        )}
      >
        <span className="flex w-full min-w-0 items-center gap-xs">
          <bdi className={cn('min-w-0 truncate', active && 'font-semibold text-purple-primary')}>
            {item.listRecord.caption || item.listRecord.id}
          </bdi>
          <TopicDots topics={item.topics} />
          <SimilarityScore score={item.score} />
          <span className="ms-auto">
            {item.tentativeReview ? (
              <TentativeReviewTag status={item.tentativeReview.status} size="xs" />
            ) : (
              <DecisionTag status={item.status} />
            )}
          </span>
        </span>
        {item.tentativeReview ? (
          <span className="flex w-full min-w-0 flex-col gap-2xs rounded-sm border border-yellow-border bg-yellow-background-light px-xs py-2xs text-xs dark:border-yellow-primary dark:bg-transparent">
            <span className="flex flex-wrap items-center gap-xs text-2xs">
              <TentativeReviewAuthor review={item.tentativeReview} />
            </span>
            <span className="line-clamp-2 whitespace-pre-wrap">{item.tentativeReview.comment}</span>
          </span>
        ) : null}
        <span className="flex w-full flex-wrap items-center gap-xs empty:hidden">
          <MatchedFieldChips item={item} mappedProperties={mappedProperties} />
          {restackLabel ? (
            // Keeps room for the restack button, which can't sit inside the card's button.
            <Tag size="xs" aria-hidden className="invisible ms-auto">
              −
            </Tag>
          ) : null}
        </span>
      </Card>
      {restackLabel ? (
        <button
          type="button"
          aria-expanded
          aria-keyshortcuts="+ -"
          aria-label={restackLabel}
          title={restackLabel}
          onClick={() => handlers.toggleNoHitStack(groupKey)}
          className="absolute end-3 bottom-2.5 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-purple-primary"
        >
          <Tag size="xs">−</Tag>
        </button>
      ) : null}
      {selectable ? (
        // Overlaps the card's corner. Shown on hover or keyboard focus, and kept while checked.
        <Checkbox
          size="small"
          className="absolute -start-1.5 top-2.5 opacity-0 transition-opacity group-hover/hit:opacity-100 group-has-[:focus-visible]/hit:opacity-100 radix-state-checked:opacity-100"
          checked={selected}
          disabled={!ready}
          onCheckedChange={() =>
            handlers.changeSelection((current) =>
              current.has(item.id) ? withoutSelected(current, [item.id]) : withSelected(current, [item.id]),
            )
          }
          aria-label={t('cases:screening_review.batch.select_hit', {
            name: item.listRecord.caption || item.listRecord.id,
          })}
        />
      ) : null}
    </li>
  );
});

/** A card edge behind a stacked card. */
function StackLayer({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={cn('absolute top-2 rounded-md border border-grey-border bg-surface-card', className)}
    />
  );
}

const DOT_COLOR_CLASSES: Record<ScreeningCategory, string> = {
  sanctions: 'bg-red-primary',
  peps: 'bg-blue-58',
  'adverse-media': 'bg-orange-primary',
  'third-parties': 'bg-grey-placeholder',
  custom: 'bg-grey-placeholder',
  global: 'bg-green-primary',
};

/** Room kept between the active hit and the list's edges, or the stuck header. */
const REVEAL_GAP = 8;

function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
}

/**
 * Scrolls the hit list to the active hit, and returns the group it belongs to. On a group's first
 * hit, or on entering another group, the whole group shows when it fits, else from its top. Inside a
 * group, the hit shows below the group's stuck header.
 */
function revealActiveHit(nav: HTMLElement, shownGroup: string | null) {
  const hit = nav.querySelector<HTMLElement>('[data-review-hit-card][aria-current="true"]');
  const group = hit?.closest<HTMLElement>('[data-review-group]');
  const header = group?.querySelector<HTMLElement>('[data-review-group-header]');
  if (!hit || !group || !header) return shownGroup;
  const groupKey = group.getAttribute('data-review-group');
  const entering = groupKey !== shownGroup || hit === group.querySelector('[data-review-hit-card]');

  const view = nav.getBoundingClientRect();
  const top = (element: HTMLElement) => element.getBoundingClientRect().top - view.top + nav.scrollTop;
  const bottom = (element: HTMLElement) => element.getBoundingClientRect().bottom - view.top + nav.scrollTop;
  const viewTop = nav.scrollTop;
  const viewBottom = viewTop + nav.clientHeight;
  const groupTop = top(group);
  const groupBottom = bottom(group);
  // The hit's whole <li>, so a stack's layers show too.
  const hitBox = hit.closest<HTMLElement>('[data-review-hit]') ?? hit;
  const hitTop = top(hitBox);
  const hitBottom = bottom(hitBox);

  let next = viewTop;
  if (entering && groupBottom - groupTop <= nav.clientHeight) {
    // The whole group, moving as little as possible.
    if (groupTop < viewTop) next = groupTop;
    else if (groupBottom > viewBottom) next = groupBottom - nav.clientHeight;
  } else if (entering && (groupTop > viewTop || hitBottom > viewBottom)) {
    // Taller than the list: from its top, unless the hit would fall below.
    next = hitBottom - groupTop + REVEAL_GAP <= nav.clientHeight ? groupTop : hitBottom + REVEAL_GAP - nav.clientHeight;
  } else {
    // Under the header, which sticks once the group's top scrolls away.
    const covered = header.offsetHeight + REVEAL_GAP;
    if (hitTop - covered < viewTop) next = Math.max(groupTop, hitTop - covered);
    else if (hitBottom + REVEAL_GAP > viewBottom) next = hitBottom + REVEAL_GAP - nav.clientHeight;
  }
  next = Math.max(0, Math.round(next));
  if (Math.abs(next - viewTop) >= 1) {
    nav.scrollTo({ top: next, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }
  return groupKey;
}

function TopicDots({ topics }: { topics: string[] }) {
  const { t } = useTranslation(['scenarios']);
  return (
    <span className="flex shrink-0 items-center gap-xs">
      {screeningReviewTopicFamilies(topics).map((family) => {
        const label = t(SCREENING_HIT_TYPE_T_KEYS[family]);
        return (
          <span
            key={family}
            role="img"
            aria-label={label}
            title={label}
            className={cn('size-2 rounded-full', DOT_COLOR_CLASSES[family])}
          />
        );
      })}
    </span>
  );
}
