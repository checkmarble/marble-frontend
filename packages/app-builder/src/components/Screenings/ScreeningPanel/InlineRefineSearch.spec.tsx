import type { Screening } from '@app-builder/models/screening';
import { searchScreeningMatchesFn } from '@app-builder/server-fns/screenings';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InlineRefineSearch } from './InlineRefineSearch';

configure({ testIdAttribute: 'data-test' });

vi.mock('@app-builder/server-fns/screenings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@app-builder/server-fns/screenings')>()),
  searchScreeningMatchesFn: vi.fn().mockResolvedValue([]),
}));
vi.mock('@tanstack/react-start', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-start')>()),
  useServerFn: (fn: unknown) => fn,
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

const screeningId = 'b7927fb7-630c-40dd-9b8b-ff55492a48bd';

function renderRefineSearch(properties: Record<string, string[]>) {
  const screening: Screening = {
    id: screeningId,
    decisionId: 'decision',
    config: { name: 'Screening' },
    status: 'in_review',
    request: { threshold: 70, limit: 10, queries: { q: { schema: 'Vehicle', properties } } },
    partial: false,
    isManual: false,
    matches: [],
    initialQuery: [],
  };
  const onSearchComplete = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <InlineRefineSearch screening={screening} onBack={vi.fn()} onSearchComplete={onSearchComplete} />
    </QueryClientProvider>,
  );
  return { onSearchComplete };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('InlineRefineSearch', () => {
  it('searches with the trimmed, edited name and hands over the same values', async () => {
    const { onSearchComplete } = renderRefineSearch({ name: ['Eclipse'], registrationNumber: ['IMO 1'] });

    fireEvent.change(screen.getByTestId('entity-field-name'), { target: { value: ' Solaris ' } });
    fireEvent.click(screen.getByTestId('refine-search-submit'));

    const input = {
      screeningId,
      entityType: 'Vehicle',
      fields: { name: 'Solaris', registrationNumber: 'IMO 1' },
    };
    await waitFor(() => expect(searchScreeningMatchesFn).toHaveBeenCalledWith({ data: input }));
    await waitFor(() => expect(onSearchComplete).toHaveBeenCalledWith([], input));
  });
});
