import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UnavailableBanner } from './UnavailableBanner';

const settings = vi.hoisted(() => ({ query: {} as { data?: { until: Date | null }; isError?: boolean } }));
vi.mock('@app-builder/queries/settings/personal-settings', () => ({ useUnavailabilitySettings: () => settings }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, { date }: { date: string }) => `${key} ${date}` }),
}));
afterEach(cleanup);

describe('UnavailableBanner', () => {
  it.each([
    ['the settings cannot be loaded', { isError: true }],
    ['the user is available', { data: { until: null } }],
  ])('is hidden when %s', (_, query) => {
    settings.query = query;
    const { container } = render(<UnavailableBanner />);
    expect(container.innerHTML).toBe('');
  });

  it('shows the end date of the unavailability', () => {
    settings.query = { data: { until: new Date(2026, 11, 24) } };
    render(<UnavailableBanner />);
    expect(screen.getByText('unavailableBanner.caption 24/12/2026')).toBeDefined();
  });
});
