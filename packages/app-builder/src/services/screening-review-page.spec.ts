import { type MarbleCoreApi } from '@app-builder/infra/marblecore-api';
import type { Case } from '@app-builder/models/cases';
import { isPendingReviewItem } from '@app-builder/models/screening-review';
import {
  datasetReviewScreening,
  objectReviewScreening,
  reviewCase,
} from '@app-builder/models/screening-review.test-helpers';
import { escalateCase, getCase, listCases, updateCase } from '@app-builder/server/cases';
import { describe, expect, it, vi } from 'vitest';
import { MAX_SCANNED_CASES, readScreeningReviewPage } from './screening-review-page';

vi.mock('@app-builder/server/cases', () => ({
  listCases: vi.fn(),
  getCase: vi.fn(),
  updateCase: vi.fn(),
  escalateCase: vi.fn(),
}));

type WithoutApi<F> = F extends (api: MarbleCoreApi, ...args: infer A) => infer R ? (...args: A) => R : never;
type CaseHelpers = {
  listCases: WithoutApi<typeof listCases>;
  getCase: WithoutApi<typeof getCase>;
  updateCase: WithoutApi<typeof updateCase>;
  escalateCase: WithoutApi<typeof escalateCase>;
};

const api = {} as MarbleCoreApi;

/** Routes the case helpers to `cases`, so the tests read each call without its `api` argument. */
function apiFor(cases: CaseHelpers): MarbleCoreApi {
  vi.mocked(listCases).mockImplementation((_api, filters) => cases.listCases(filters));
  vi.mocked(getCase).mockImplementation((_api, args) => cases.getCase(args));
  vi.mocked(updateCase).mockImplementation((_api, args) => cases.updateCase(args));
  vi.mocked(escalateCase).mockImplementation((_api, args) => cases.escalateCase(args));
  return api;
}

describe('assigned screening review page reader', () => {
  it('scopes every scanned case page to the selected inbox while retaining analyst assignment', async () => {
    const detail = reviewCase('monitoring', undefined, { inboxId: 'selected-inbox' });
    const repository = {
      listCases: vi
        .fn<CaseHelpers['listCases']>()
        .mockResolvedValueOnce({ items: [reviewCase('decision', [], { type: 'decision' })], hasNextPage: true })
        .mockResolvedValueOnce({ items: [detail], hasNextPage: false }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
      getCase: vi.fn<CaseHelpers['getCase']>().mockResolvedValue(detail),
    };
    const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null, {
      inboxId: 'selected-inbox',
    });
    expect(result.items).toHaveLength(2);
    expect(repository.listCases).toHaveBeenCalledTimes(2);
    for (const [filters] of repository.listCases.mock.calls) {
      expect(filters).toMatchObject({
        inboxIds: ['selected-inbox'],
        assigneeId: 'analyst',
        type: ['continuous_screening'],
      });
    }
  });

  it('keeps My inbox across all inboxes without a server inbox filter', async () => {
    const first = reviewCase('first', undefined, { inboxId: 'first-inbox' });
    const second = reviewCase('second', undefined, { inboxId: 'second-inbox' });
    const repository = {
      listCases: vi.fn<CaseHelpers['listCases']>().mockResolvedValue({ items: [first, second], hasNextPage: false }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
      getCase: vi
        .fn<CaseHelpers['getCase']>()
        .mockImplementation(async ({ caseId }) => (caseId === first.id ? first : second)),
    };
    const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null, { inboxId: 'my-inbox' });
    expect(result.items).toHaveLength(4);
    expect(repository.listCases.mock.calls[0]?.[0].inboxIds).toBeUndefined();
  });

  it('excludes a case moved out of the selected inbox between list and detail requests', async () => {
    const summary = reviewCase('moved', undefined, { inboxId: 'selected-inbox' });
    const result = await readScreeningReviewPage(
      apiFor({
        listCases: async () => ({ items: [summary], hasNextPage: false }),
        escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
        updateCase: vi.fn<CaseHelpers['updateCase']>(),
        getCase: async () => ({ ...summary, inboxId: 'other-inbox' }),
      }),
      'analyst',
      50,
      null,
      { inboxId: 'selected-inbox' },
    );
    expect(result.items).toEqual([]);
  });

  it.each([objectReviewScreening(), datasetReviewScreening()])(
    'scans past decision-only pages and preserves every $triggerType hit',
    async (screening) => {
      const detail = reviewCase('monitoring', [screening, { ...screening, id: 'second-screening' }]);
      const repository = {
        listCases: vi
          .fn<CaseHelpers['listCases']>()
          .mockResolvedValueOnce({ items: [reviewCase('decision', [], { type: 'decision' })], hasNextPage: true })
          .mockResolvedValueOnce({ items: [detail], hasNextPage: false }),
        escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
        updateCase: vi.fn<CaseHelpers['updateCase']>(),
        getCase: vi.fn<CaseHelpers['getCase']>().mockResolvedValue(detail),
      };
      const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null);
      expect(result.items).toHaveLength(4);
      expect(result).toMatchObject({ nextCursor: null, failed: false });
      expect(repository.getCase).toHaveBeenCalledExactlyOnceWith({ caseId: 'monitoring' });
      expect(repository.listCases).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          offsetId: 'decision',
          assigneeId: 'analyst',
          snoozed: false,
          statuses: ['pending', 'investigating', 'waiting_for_action'],
        }),
      );
    },
  );

  it('continues past monitoring cases with no pending hits', async () => {
    const reviewed = reviewCase('reviewed', [{ ...objectReviewScreening(), status: 'confirmed_hit' }]);
    const pending = reviewCase('pending');
    const repository = {
      listCases: vi
        .fn<CaseHelpers['listCases']>()
        .mockResolvedValueOnce({ items: [reviewed], hasNextPage: true })
        .mockResolvedValueOnce({ items: [pending], hasNextPage: false }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
      getCase: vi
        .fn<CaseHelpers['getCase']>()
        .mockImplementation(async ({ caseId }) => (caseId === reviewed.id ? reviewed : pending)),
    };
    expect((await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null)).items).toHaveLength(4);
    expect(repository.listCases).toHaveBeenCalledTimes(2);
  });

  it('retries a failed closure, leaves the case out, and reports only the cases it closed', async () => {
    const noHit = { ...objectReviewScreening(), status: 'no_hit' as const };
    const closes = reviewCase('closes', [noHit]);
    const staysOpen = reviewCase('stays-open', [noHit]);
    const repository = {
      listCases: vi
        .fn<CaseHelpers['listCases']>()
        .mockResolvedValue({ items: [closes, staysOpen], hasNextPage: false }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>().mockImplementation(async ({ caseId }) => {
        if (caseId === staysOpen.id) throw new Error('closure failed');
        return closes;
      }),
      getCase: vi
        .fn<CaseHelpers['getCase']>()
        .mockImplementation(async ({ caseId }) => (caseId === closes.id ? closes : staysOpen)),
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

  it('stops after the scan cap and returns a cursor to continue from', async () => {
    const reviewed = Array.from({ length: 2 * MAX_SCANNED_CASES }, (_, index) =>
      reviewCase(`reviewed-${index}`, [{ ...objectReviewScreening(), status: 'no_hit' }]),
    );
    const repository = {
      listCases: vi.fn<CaseHelpers['listCases']>().mockImplementation(async ({ offsetId }) => {
        const start = offsetId ? reviewed.findIndex((item) => item.id === offsetId) + 1 : 0;
        return { items: reviewed.slice(start, start + 25), hasNextPage: true };
      }),
      getCase: vi
        .fn<CaseHelpers['getCase']>()
        .mockImplementation(async ({ caseId }) => reviewed.find((item) => item.id === caseId)!),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
    };
    const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null);
    expect(result.items.filter(isPendingReviewItem)).toEqual([]);
    expect(result).toMatchObject({ nextCursor: `reviewed-${MAX_SCANNED_CASES - 1}`, failed: false });
    expect(repository.getCase).toHaveBeenCalledTimes(MAX_SCANNED_CASES);
  });

  it('keeps whole cases and advances by the last scanned raw case, with bounded concurrency', async () => {
    const cases = Array.from({ length: 8 }, (_, index) => reviewCase(`case-${index}`));
    let concurrent = 0;
    let maximum = 0;
    const repository = {
      listCases: vi.fn<CaseHelpers['listCases']>().mockResolvedValue({ items: cases, hasNextPage: true }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
      getCase: vi.fn<CaseHelpers['getCase']>().mockImplementation(async ({ caseId }) => {
        concurrent += 1;
        maximum = Math.max(maximum, concurrent);
        await Promise.resolve();
        concurrent -= 1;
        return cases.find((item) => item.id === caseId)!;
      }),
    };
    const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 3, 'previous');
    expect(result.items).toHaveLength(8);
    expect(result.nextCursor).toBe('case-3');
    expect(maximum).toBe(4);
    expect(repository.getCase).toHaveBeenCalledTimes(4);
  });

  it.each([
    { status: 'closed' as const },
    { status: 'snoozed' as const },
    { assignedTo: 'colleague' },
    { snoozedUntil: '2099-01-01T00:00:00Z' },
  ])('excludes a case whose current detail is no longer eligible: %j', async (overrides) => {
    const summary = reviewCase('case');
    const result = await readScreeningReviewPage(
      apiFor({
        listCases: async () => ({ items: [summary], hasNextPage: false }),
        escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
        updateCase: vi.fn<CaseHelpers['updateCase']>(),
        getCase: async () => ({ ...summary, ...overrides }),
      }),
      'analyst',
      50,
      null,
    );
    expect(result.items).toEqual([]);
  });

  it('keeps successful results without skipping failed cases and recovers by retrying the same page', async () => {
    const first = reviewCase('first');
    const second = reviewCase('second');
    let fail = true;
    const repository = {
      listCases: vi.fn<CaseHelpers['listCases']>().mockResolvedValue({ items: [first, second], hasNextPage: false }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
      getCase: vi.fn<CaseHelpers['getCase']>().mockImplementation(async ({ caseId }) => {
        if (fail && caseId === second.id) throw new Error('temporary');
        return caseId === first.id ? first : second;
      }),
    };
    expect(await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null)).toMatchObject({
      items: expect.any(Array),
      failed: true,
      nextCursor: null,
    });
    expect((await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null)).items).toHaveLength(2);
    fail = false;
    const recovered = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null);
    expect(recovered.items).toHaveLength(4);
    expect(recovered.failed).toBe(false);
  });

  it('lets a sign-in redirect through, even after another case of the batch failed', async () => {
    const failing = reviewCase('failing');
    const redirect = new Response(null, { status: 302 });
    const repository = {
      listCases: vi
        .fn<CaseHelpers['listCases']>()
        .mockResolvedValue({ items: [failing, reviewCase('redirected')], hasNextPage: false }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
      getCase: vi.fn<CaseHelpers['getCase']>().mockImplementation(async ({ caseId }) => {
        throw caseId === failing.id ? new Error('temporary') : redirect;
      }),
    };
    await expect(readScreeningReviewPage(apiFor(repository), 'analyst', 50, null)).rejects.toBe(redirect);
  });

  it('distinguishes an empty queue from a failed list request', async () => {
    const repository = {
      listCases: vi
        .fn<CaseHelpers['listCases']>()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce({ items: [] satisfies Case[], hasNextPage: false }),
      escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
      updateCase: vi.fn<CaseHelpers['updateCase']>(),
      getCase: vi.fn<CaseHelpers['getCase']>(),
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
        listCases: vi.fn<CaseHelpers['listCases']>().mockResolvedValue({ items: [closed], hasNextPage: false }),
        escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
        updateCase: vi.fn<CaseHelpers['updateCase']>(),
        getCase: vi.fn<CaseHelpers['getCase']>().mockResolvedValue(closed),
      };
      const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null, { filter: 'validated' });
      expect(result.items).toHaveLength(2);
      expect(result.items[0]).toMatchObject({ caseStatus: 'closed' });
      expect(repository.listCases.mock.calls[0]?.[0].statuses).toEqual([
        'pending',
        'investigating',
        'waiting_for_action',
        'closed',
      ]);
    });

    it('fills the page with hits that match the filter', async () => {
      // Details load four at a time: the first batch is all pending, the second is decided.
      const cases = [
        ...Array.from({ length: 4 }, (_, index) => reviewCase(`pending-${index}`)),
        reviewCase('reviewed', [decided]),
      ];
      const repository = {
        listCases: vi.fn<CaseHelpers['listCases']>().mockResolvedValue({ items: cases, hasNextPage: true }),
        escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
        updateCase: vi.fn<CaseHelpers['updateCase']>(),
        getCase: vi
          .fn<CaseHelpers['getCase']>()
          .mockImplementation(async ({ caseId }) => cases.find((item) => item.id === caseId)!),
      };
      const toReview = await readScreeningReviewPage(apiFor(repository), 'analyst', 1, null);
      expect(toReview).toMatchObject({ nextCursor: 'pending-3' });
      expect(toReview.items).toHaveLength(8);
      const validated = await readScreeningReviewPage(apiFor(repository), 'analyst', 1, null, { filter: 'validated' });
      expect(validated).toMatchObject({ nextCursor: 'reviewed' });
      expect(validated.items).toHaveLength(10);
    });

    it('retries a failed closure and keeps the case as validated outside To review', async () => {
      const ended = reviewCase('ended', [{ ...objectReviewScreening(), status: 'no_hit' }]);
      const repository = {
        listCases: vi.fn<CaseHelpers['listCases']>().mockResolvedValue({ items: [ended], hasNextPage: false }),
        escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
        updateCase: vi.fn<CaseHelpers['updateCase']>(),
        getCase: vi.fn<CaseHelpers['getCase']>().mockResolvedValue(ended),
      };
      const result = await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null, { filter: 'all' });
      expect(repository.updateCase).toHaveBeenCalledOnce();
      expect(result.items.map((item) => item.caseStatus)).toEqual(['closed', 'closed']);
    });

    it('passes a search to the case name filter and omits an empty one', async () => {
      const repository = {
        listCases: vi.fn<CaseHelpers['listCases']>().mockResolvedValue({ items: [], hasNextPage: false }),
        escalateCase: vi.fn<CaseHelpers['escalateCase']>(),
        updateCase: vi.fn<CaseHelpers['updateCase']>(),
        getCase: vi.fn<CaseHelpers['getCase']>(),
      };
      await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null, { name: 'Amira' });
      await readScreeningReviewPage(apiFor(repository), 'analyst', 50, null, { name: '' });
      expect(repository.listCases.mock.calls[0]?.[0]).toMatchObject({ name: 'Amira' });
      expect(repository.listCases.mock.calls[1]?.[0]).not.toHaveProperty('name');
    });
  });
});
