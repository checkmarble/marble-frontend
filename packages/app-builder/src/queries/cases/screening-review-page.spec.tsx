import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from '@tanstack/react-router';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useScreeningReviewPageQuery } from './screening-review-page';

vi.mock('@app-builder/server-fns/screening-review', async () => {
  const { createServerFn } = await import('@tanstack/react-start');
  const { createClientRpc } = await import('@tanstack/react-start/client-rpc');
  return {
    listScreeningReviewPageFn: createServerFn({ method: 'POST' }).handler(
      createClientRpc('list-screening-review-page') as never,
    ),
  };
});

// Plain JSON rather than the server's seroval encoding, which the same client path decodes.
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

/** See `screening-review-decision.spec.tsx`: the browser branch of `getStartOptions`, with no custom fetch. */
function withStartOptions<T>(fn: () => T) {
  const storage = (globalThis as unknown as Record<symbol, { run: <R>(store: unknown, fn: () => R) => R }>)[
    Symbol.for('tanstack-start:start-storage-context')
  ]!;
  return storage.run({ startOptions: {} }, fn);
}

describe('useScreeningReviewPageQuery', () => {
  const fetchSpy = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchSpy);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it('settles without a next page after following a redirect, such as an expired session', async () => {
    fetchSpy.mockResolvedValue(json({ isSerializedRedirect: true, to: '/sign-in', statusCode: 307 }));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const router = createRouter({
      routeTree: createRootRoute(),
      history: createMemoryHistory({ initialEntries: ['/cases/screening-review'] }),
    });
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(undefined);
    const { result } = withStartOptions(() =>
      renderHook(() => useScreeningReviewPageQuery({}), {
        wrapper: ({ children }) => (
          <RouterContextProvider router={router}>
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
          </RouterContextProvider>
        ),
      }),
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ to: '/sign-in' }));
    expect(result.current.data?.pages).toEqual([undefined]);
    expect(result.current.hasNextPage).toBe(false);
  });
});
