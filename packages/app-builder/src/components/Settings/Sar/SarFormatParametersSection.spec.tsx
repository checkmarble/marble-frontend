import { adaptSarFormatParameters, adaptSarRefusal } from '@app-builder/models/sar';
import invalidSettingsError from '@app-builder/models/sar-fixtures/error.settings-invalid.json';
import settingsIncompleteDto from '@app-builder/models/sar-fixtures/settings.incomplete.json';
import specDto from '@app-builder/models/sar-fixtures/spec.trimmed.json';
import { adaptSarSchema } from '@app-builder/models/sar-schema';
import { getSarFormatParametersFn, getSarSchemaFn, putSarFormatParametersFn } from '@app-builder/server-fns/sar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { mockResizeObserver } from 'jsdom-testing-mocks';
import { type SarErrorDto, type SarFormatSettingsDto, type SarSpecDto } from 'marble-api';
import toast, { Toaster } from 'react-hot-toast';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SarFormatParametersSection } from './SarFormatParametersSection';

vi.mock('@app-builder/server-fns/sar', () => ({
  getSarFormatParametersFn: vi.fn(),
  getSarSchemaFn: vi.fn(),
  putSarFormatParametersFn: vi.fn(),
}));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
mockResizeObserver();

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: false,
    media,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  toast.remove();
  vi.resetAllMocks();
});

it('shows the issues of refused Format parameters next to their field', async () => {
  vi.mocked(getSarSchemaFn).mockResolvedValue(adaptSarSchema(specDto as SarSpecDto));
  vi.mocked(getSarFormatParametersFn).mockResolvedValue(
    adaptSarFormatParameters(settingsIncompleteDto as SarFormatSettingsDto),
  );
  vi.mocked(putSarFormatParametersFn).mockResolvedValue(adaptSarRefusal(invalidSettingsError.body as SarErrorDto)!);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SarFormatParametersSection family="tracfin" formatKey="tracfin:FR:1.4.0" formatLabel="TRACFIN" />
      <Toaster />
    </QueryClientProvider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: 'common:save' }));

  expect(await screen.findByText('sar:refusal.sar_invalid_settings')).toBeTruthy();
  expect(screen.getByText(/accepted as free text/)).toBeTruthy();
});

it('hides a required error while the field has a value', async () => {
  vi.mocked(getSarSchemaFn).mockResolvedValue(adaptSarSchema(specDto as SarSpecDto));
  vi.mocked(getSarFormatParametersFn).mockResolvedValue(
    adaptSarFormatParameters(settingsIncompleteDto as SarFormatSettingsDto),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SarFormatParametersSection family="tracfin" formatKey="tracfin:FR:1.4.0" formatLabel="TRACFIN" />
    </QueryClientProvider>,
  );

  expect(await screen.findAllByText('sar:settings.format_parameters.missing')).toHaveLength(3);
  const email = document.getElementById('sar-setting-declarant.coordonnees.courriel');
  if (!email) throw new Error('missing declarant email field');

  fireEvent.change(email, { target: { value: 'ada@example.com' } });
  expect(screen.getAllByText('sar:settings.format_parameters.missing')).toHaveLength(2);

  fireEvent.change(email, { target: { value: '  ' } });
  expect(screen.getAllByText('sar:settings.format_parameters.missing')).toHaveLength(3);
});
