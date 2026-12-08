import { MY_INBOX_ID } from '@app-builder/constants/inboxes';
import { type MarbleCoreApi } from '@app-builder/infra/marblecore-api';
import {
  buildScreeningReviewItems,
  matchesScreeningReviewFilter,
  type ScreeningReviewEscalation,
  type ScreeningReviewFilter,
  type ScreeningReviewItem,
  screeningReviewCaseFollowUp,
} from '@app-builder/models/screening-review';
import { listScreeningReviewCases } from '@app-builder/server/cases';
import { followUpScreeningReviewCase, rethrowRedirect } from './screening-review-decision';

export interface ScreeningReviewPage {
  items: ScreeningReviewItem[];
  nextCursor: string | null;
  failed: boolean;
  /** Cases this read closed, after a closure that failed on write. To review leaves them out of `items`. */
  closedCaseIds?: string[];
  escalations?: ScreeningReviewRetriedEscalation[];
  /** True when `skipFollowUp` skipped a pending closure/escalation retry (used during hover preload). */
  needsFollowUp?: boolean;
}

export interface ScreeningReviewRetriedEscalation {
  caseId: string;
  /** The inbox the case was escalated from. */
  inboxId: string;
  escalation: ScreeningReviewEscalation;
}

/**
 * Caps the cases one request scans, so a queue whose cases are all reviewed cannot chain hundreds of
 * backend calls. A request that reaches it returns what it found with a cursor for the next page.
 */
export const MAX_SCANNED_CASES = 100;

interface ScreeningReviewPageOptions {
  inboxId?: string;
  filter?: ScreeningReviewFilter;
  /** Matched against case names, which hold the customer's name. */
  name?: string;
  /** Skips side-effecting closure/escalation retries (e.g. during hover preload). */
  skipFollowUp?: boolean;
}

/**
 * Loads one page of screening review hits from the batch endpoint, keeping whole cases so offsets
 * never fall inside mutable screenings. Every hit of a returned case is included so the page can
 * count the other filters from what it loaded.
 */
export async function readScreeningReviewPage(
  api: MarbleCoreApi,
  userId: string,
  limit: number,
  cursor: string | null,
  { inboxId = MY_INBOX_ID, filter = 'to_review', name, skipFollowUp = false }: ScreeningReviewPageOptions = {},
): Promise<ScreeningReviewPage> {
  const items: ScreeningReviewItem[] = [];
  const closedCaseIds: string[] = [];
  const escalations: ScreeningReviewRetriedEscalation[] = [];
  let needsFollowUp = false;
  const pageResult = (nextCursor: string | null, failed: boolean): ScreeningReviewPage => ({
    items,
    nextCursor,
    failed,
    closedCaseIds,
    escalations,
    ...(needsFollowUp ? { needsFollowUp: true } : {}),
  });
  // Closed cases pile up over time, so To review never reads them.
  const includeClosed = filter !== 'to_review';
  let offsetId = cursor;
  let matchingCount = 0;
  let scannedCount = 0;
  while (true) {
    let page;
    try {
      page = await listScreeningReviewCases(api, {
        assigneeId: userId,
        ...(inboxId !== MY_INBOX_ID ? { inboxIds: [inboxId] } : {}),
        filter,
        ...(name ? { name } : {}),
        limit,
        ...(offsetId ? { offsetId } : {}),
      });
    } catch (error) {
      rethrowRedirect(error);
      return pageResult(null, true);
    }
    if (page.items.length === 0) return pageResult(null, false);
    const pageLastId = page.nextCursor ?? page.items.at(-1)?.id ?? null;
    if (!pageLastId || pageLastId === offsetId) throw new Error('Case pagination did not advance');

    for (let index = 0; index < page.items.length; index += 1) {
      const detail = page.items[index]!;
      scannedCount += 1;
      offsetId = detail.id;

      if (
        detail.type === 'continuous_screening' &&
        detail.assignedTo === userId &&
        (inboxId === MY_INBOX_ID || detail.inboxId === inboxId) &&
        (includeClosed || detail.status !== 'closed') &&
        detail.status !== 'snoozed' &&
        !(detail.snoozedUntil && Date.parse(detail.snoozedUntil) > Date.now())
      ) {
        const followUp = screeningReviewCaseFollowUp(detail, userId);
        let caseItems: ScreeningReviewItem[];
        if (followUp === 'none') {
          caseItems = buildScreeningReviewItems([detail]);
        } else if (skipFollowUp) {
          needsFollowUp = true;
          caseItems = buildScreeningReviewItems([detail]);
        } else {
          try {
            const { caseClosed, escalation } = await followUpScreeningReviewCase(api, detail, userId);
            if (escalation) {
              escalations.push({ caseId: detail.id, inboxId: detail.inboxId, escalation });
              // An escalated case is no longer assigned to the user.
              caseItems = escalation === 'escalated' ? [] : buildScreeningReviewItems([detail]);
            } else {
              // The hits of a case to close are done either way.
              if (caseClosed) closedCaseIds.push(detail.id);
              caseItems = includeClosed
                ? buildScreeningReviewItems([caseClosed ? { ...detail, status: 'closed' } : detail])
                : [];
            }
          } catch (error) {
            rethrowRedirect(error);
            return pageResult(null, true);
          }
        }
        items.push(...caseItems);
        matchingCount += caseItems.filter((item) => matchesScreeningReviewFilter(item, filter)).length;
      }

      if (matchingCount >= limit || scannedCount >= MAX_SCANNED_CASES) {
        const more = index + 1 < page.items.length || page.hasNextPage;
        const next = index + 1 < page.items.length ? offsetId : pageLastId;
        return pageResult(more ? next : null, false);
      }
    }

    offsetId = pageLastId;
    if (!page.hasNextPage) return pageResult(null, false);
  }
}
