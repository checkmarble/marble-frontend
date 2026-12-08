import { type MarbleCoreApi } from '@app-builder/infra/marblecore-api';
import type { ScreeningReviewCase } from '@app-builder/models/cases';
import { isPendingReviewItem } from '@app-builder/models/screening-review';
import {
  datasetReviewScreening,
  objectReviewScreening,
  reviewCase,
} from '@app-builder/models/screening-review.test-helpers';
import { escalateCase, getCase, listScreeningReviewCases, updateCase } from '@app-builder/server/cases';
import { describe, expect, it, vi } from 'vitest';
import { MAX_SCANNED_CASES, readScreeningReviewPage } from './screening-review-page';

vi.mock('@app-builder/server/cases', () => ({
  listScreeningReviewCases: vi.fn(),
  getCase: vi.fn(),
  updateCase: vi.fn(),
  escalateCase: vi.fn(),
}));

type WithoutApi<F> = F extends (api: MarbleCoreApi, ...args: infer A) => infer R ? (...args: A) => R : never;
type CaseHelpers = {
  listScreeningReviewCases: WithoutApi<typeof listScreeningReviewCases>;
  getCase?: WithoutApi<typeof getCase>;
  updateCase: WithoutApi<typeof updateCase>;
  escalateCase: WithoutApi<typeof escalateCase>;
};

const api = {} as MarbleCoreApi;

/** Routes the case helpers to `cases`, so the tests read each call without its `api` argument. */
function apiFor(cases: CaseHelpers): MarbleCoreApi {
  vi.mocked(listScreeningReviewCases).mockImplementation((_api, params) => cases.listScreeningReviewCases(params));
  vi.mocked(getCase).mockImplementation((_api, args) =>
    cases.getCase ? cases.getCase(args) : Promise.reject(new Error('unexpected getCase call')),
  );
  vi.mocked(updateCase).mockImplementation((_api, args) => cases.updateCase(args));
  vi.mocked(escalateCase).mockImplementation((_api, args) => cases.escalateCase(args));
  return api;
}

describe('assigned screening review page reader', () => {
  it('scopes the batch request to the selected inbox while retaining analyst assignment', async () => {
    const detail = reviewCase('monitoring', undefined, { inboxId: 'selected-inbox' });
    const repository = {
      listScreeningReviewCases: vi
        .fn<CaseHelpers['listScreeningReviewCases']>()
        .mockResolvedValue({ items: [detail], hasNextPage: false, nextCursor: null }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
    };
    const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null, {
      inboxId: 'selected-inbox',
    });
    expect(result.items).toHaveLength(2);
    expect(repository.listScreeningReviewCases).toHaveBeenCalledExactlyOnceWith({
      inboxIds: ['selected-inbox'],
      assigneeId: 'analyst',
      filter: 'to_review',
      limit: 50,
    });
  });

  it('keeps My inbox across all inboxes without a server inbox filter', async () => {
    const first = reviewCase('first', undefined, { inboxId: 'first-inbox' });
    const second = reviewCase('second', undefined, { inboxId: 'second-inbox' });
    const repository = {
      listScreeningReviewCases: vi
        .fn<CaseHelpers['listScreeningReviewCases']>()
        .mockResolvedValue({ items: [first, second], hasNextPage: false, nextCursor: null }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
    };
    const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null, { inboxId: 'my-inbox' });
    expect(result.items).toHaveLength(4);
    expect(repository.listScreeningReviewCases.mock.calls[0]?.[0].inboxIds).toBeUndefined();
  });

  it('excludes a case moved out of the selected inbox', async () => {
    const moved = reviewCase('moved', undefined, { inboxId: 'other-inbox' });
    const result = await readScreeningReviewPage(
      apiFor({
        listScreeningReviewCases: async () => ({ items: [moved], hasNextPage: false, nextCursor: null }),
        escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
        updateCase: vi.fn<CaseHelpers['updateCase']>(),
      }),
      'analyst',
      50,
      null,
      { inboxId: 'selected-inbox' },
    );
    expect(result.items).toEqual([]);
  });

  it.each([objectReviewScreening(), datasetReviewScreening()])(
    'loads every $triggerType hit in a single batch call without per-case getCase requests',
    async (screening) => {
      const detail = reviewCase('monitoring', [screening, { ...screening, id: 'second-screening' }]);
      const repository = {
        listScreeningReviewCases: vi
          .fn<CaseHelpers['listScreeningReviewCases']>()
          .mockResolvedValue({ items: [detail], hasNextPage: false, nextCursor: null }),
        escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
        updateCase: vi.fn<CaseHelpers['updateCase']>(),
      };
      const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null);
      expect(result.items).toHaveLength(4);
      expect(result).toMatchObject({ nextCursor: null, failed: false });
      expect(getCase).not.toHaveBeenCalled();
    },
  );

  it('continues past pages with no matching pending hits', async () => {
    const reviewed = reviewCase('reviewed', [{ ...objectReviewScreening(), status: 'confirmed_hit' }]);
    const pending = reviewCase('pending');
    const repository = {
      listScreeningReviewCases: vi
        .fn<CaseHelpers['listScreeningReviewCases']>()
        .mockResolvedValueOnce({ items: [reviewed], hasNextPage: true, nextCursor: reviewed.id })
        .mockResolvedValueOnce({ items: [pending], hasNextPage: false, nextCursor: null }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
    };
    expect((await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null)).items).toHaveLength(4);
    expect(repository.listScreeningReviewCases).toHaveBeenCalledTimes(2);
    expect(repository.listScreeningReviewCases).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ offsetId: reviewed.id }),
    );
  });

  it('retries a failed closure, leaves the case out, and reports only the cases it closed', async () => {
    const noHit = { ...objectReviewScreening(), status: 'no_hit' as const };
    const closes = reviewCase('closes', [noHit]);
    const staysOpen = reviewCase('stays-open', [noHit]);
    const repository = {
      listScreeningReviewCases: vi
        .fn<CaseHelpers['listScreeningReviewCases']>()
        .mockResolvedValue({ items: [closes, staysOpen], hasNextPage: false, nextCursor: null }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>().mockImplementation(async ({ caseId }) => {
        if (caseId === staysOpen.id) throw new Error('closure failed');
        return closes;
      }),
    };
    expect(await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null)).toEqual({
      items: [],
      nextCursor: null,
      failed: false,
      closedCaseIds: [closes.id],
      escalations: [],
    });
    expect(repository.updateCase).toHaveBeenCalledWith({
      caseId: closes.id,
      body: { status: 'closed', outcome: 'false_positive' },
    });
  });

  it('skips follow-up mutations and flags needsFollowUp when skipFollowUp is enabled', async () => {
    const noHit = { ...objectReviewScreening(), status: 'no_hit' as const };
    const closes = reviewCase('closes', [noHit]);
    const repository = {
      listScreeningReviewCases: vi
        .fn<CaseHelpers['listScreeningReviewCases']>()
        .mockResolvedValue({ items: [closes], hasNextPage: false, nextCursor: null }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
    };
    const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null, { skipFollowUp: true });
    expect(result.needsFollowUp).toBe(true);
    expect(repository.updateCase).not.toHaveBeenCalled();
  });

  it('stops after the scan cap and returns a cursor to continue from', async () => {
    const reviewed = Array.from({ length: 2 * MAX_SCANNED_CASES }, (_, index) =>
      reviewCase(`reviewed-${index}`, [{ ...objectReviewScreening(), status: 'confirmed_hit' }]),
    );
    const repository = {
      listScreeningReviewCases: vi
        .fn<CaseHelpers['listScreeningReviewCases']>()
        .mockImplementation(async ({ offsetId }) => {
          const start = offsetId ? reviewed.findIndex((item) => item.id === offsetId) + 1 : 0;
          const slice = reviewed.slice(start, start + 25);
          return { items: slice, hasNextPage: true, nextCursor: slice.at(-1)?.id ?? null };
        }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
    };
    const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null);
    expect(result.items.filter(isPendingReviewItem)).toEqual([]);
    expect(result).toMatchObject({ nextCursor: `reviewed-${MAX_SCANNED_CASES - 1}`, failed: false });
    expect(repository.listScreeningReviewCases).toHaveBeenCalledTimes(MAX_SCANNED_CASES / 25);
  });

  it('keeps whole cases and advances by the last included case when reaching the hit limit', async () => {
    const cases = Array.from({ length: 4 }, (_, index) => reviewCase(`case-${index}`));
    const repository = {
      listScreeningReviewCases: vi
        .fn<CaseHelpers['listScreeningReviewCases']>()
        .mockResolvedValue({ items: cases, hasNextPage: true, nextCursor: 'case-3' }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
    };
    const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 3, 'previous');
    // Each reviewCase has 2 pending hits: case-0 (2) + case-1 (2) = 4 >= 3.
    expect(result.items).toHaveLength(4);
    expect(result.nextCursor).toBe('case-1');
  });

  it.each([
    { status: 'closed' as const },
    { status: 'snoozed' as const },
    { assignedTo: 'colleague' },
    { snoozedUntil: '2099-01-01T00:00:00Z' },
  ])('excludes a case whose state is no longer eligible: %j', async (overrides) => {
    const ineligible = { ...reviewCase('case'), ...overrides };
    const result = await readScreeningReviewPage(
      apiFor({
        listScreeningReviewCases: async () => ({ items: [ineligible], hasNextPage: false, nextCursor: null }),
        escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
        updateCase: vi.fn<CaseHelpers['updateCase']>(),
      }),
      'analyst',
      50,
      null,
    );
    expect(result.items).toEqual([]);
  });

  it('lets a sign-in redirect through when the batch request redirects', async () => {
    const redirect = new Response(null, { status: 302 });
    const repository = {
      listScreeningReviewCases: vi.fn<CaseHelpers['listScreeningReviewCases']>().mockRejectedValue(redirect),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
    };
    await expect(readScreeningReviewPage(apiFor(repository), 'analyst', 50, null)).rejects.toBe(redirect);
  });

  it('distinguishes an empty queue from a failed batch request', async () => {
    const repository = {
      listScreeningReviewCases: vi
        .fn<CaseHelpers['listScreeningReviewCases']>()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce({ items: [] satisfies ScreeningReviewCase[], hasNextPage: false, nextCursor: null }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
    };
    expect(await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null)).toEqual({
      items: [],
      nextCursor: null,
      failed: true,
      closedCaseIds: [],
      escalations: [],
    });
    expect(await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null)).toEqual({
      items: [],
      nextCursor: null,
      failed: false,
      closedCaseIds: [],
      escalations: [],
    });
  });

  describe('filters and search', () => {
    const decided = { ...objectReviewScreening(), status: 'confirmed_hit' as const };

    it('reads closed cases outside To review and keeps their hits', async () => {
      const closed = reviewCase('closed', [decided], { status: 'closed' });
      const repository = {
        listScreeningReviewCases: vi
          .fn<CaseHelpers['listScreeningReviewCases']>()
          .mockResolvedValue({ items: [closed], hasNextPage: false, nextCursor: null }),
        escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
        updateCase: vi.fn<CaseHelpers['updateCase']>(),
      };
      const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null, { filter: 'validated' });
      expect(result.items).toHaveLength(2);
      expect(result.items[0]).toMatchObject({ caseStatus: 'closed' });
      expect(repository.listScreeningReviewCases).toHaveBeenCalledWith(
        expect.objectContaining({ filter: 'validated' }),
      );
    });

    it('retries a failed closure and keeps the case as validated outside To review', async () => {
      const ended = reviewCase('ended', [{ ...objectReviewScreening(), status: 'no_hit' }]);
      const repository = {
        listScreeningReviewCases: vi
          .fn<CaseHelpers['listScreeningReviewCases']>()
          .mockResolvedValue({ items: [ended], hasNextPage: false, nextCursor: null }),
        escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
        updateCase: vi.fn<CaseHelpers['updateCase']>(),
      };
      const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null, { filter: 'all' });
      expect(repository.updateCase).toHaveBeenCalledOnce();
      expect(result.items.map((item) => item.caseStatus)).toEqual(['closed', 'closed']);
    });

    it('passes a search to the case name filter and omits an empty one', async () => {
      const repository = {
        listScreeningReviewCases: vi
          .fn<CaseHelpers['listScreeningReviewCases']>()
          .mockResolvedValue({ items: [], hasNextPage: false, nextCursor: null }),
        escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
        updateCase: vi.fn<CaseHelpers['updateCase']>(),
      };
      await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null, { name: 'Amira' });
      await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null, { name: '' });
      expect(repository.listScreeningReviewCases.mock.calls[0]?.[0]).toMatchObject({ name: 'Amira' });
      expect(repository.listScreeningReviewCases.mock.calls[1]?.[0]).not.toHaveProperty('name');
    });
  });
});
