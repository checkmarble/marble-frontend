import { adaptSarFormatParameters } from '@app-builder/models/sar';
import { settingsIncompleteDto, specDto } from '@app-builder/models/sar-fixtures';
import { adaptSarSchema } from '@app-builder/models/sar-schema';
import { getSarFormatParametersFn, getSarSchemaFn, putSarFormatParametersFn } from '@app-builder/server-fns/sar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { mockResizeObserver } from 'jsdom-testing-mocks';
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

it('tracks a required error with the field value and skips the success toast when a filled one is cleared', async () => {
  const dto = settingsIncompleteDto;
  const { 'organisme.libelle': _libelle, ...values } = dto.values;
  vi.mocked(getSarSchemaFn).mockResolvedValue(adaptSarSchema(specDto));
  vi.mocked(getSarFormatParametersFn).mockResolvedValue(adaptSarFormatParameters(dto));
  vi.mocked(putSarFormatParametersFn).mockResolvedValue({
    formatParameters: adaptSarFormatParameters({
      ...dto,
      values,
      missing: [...dto.missing, 'organisme.libelle'],
    }),
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SarFormatParametersSection family="tracfin" formatKey="tracfin:FR:1.4.0" formatLabel="TRACFIN" />
      <Toaster />
    </QueryClientProvider>,
  );

  expect(await screen.findAllByText('sar:settings.format_parameters.missing')).toHaveLength(3);
  const email = document.getElementById('sar-setting-declarant.coordonnees.courriel');
  const libelle = screen.getByDisplayValue('Banque Exemple SA');
  if (!email) throw new Error('missing declarant email field');

  fireEvent.change(email, { target: { value: 'ada@example.com' } });
  expect(screen.getAllByText('sar:settings.format_parameters.missing')).toHaveLength(2);

  fireEvent.change(libelle, { target: { value: '' } });
  expect(screen.getAllByText('sar:settings.format_parameters.missing')).toHaveLength(2);
  fireEvent.blur(libelle);
  expect(screen.getAllByText('sar:settings.format_parameters.missing')).toHaveLength(3);

  const contactName = document.getElementById('sar-setting-contact.coordonnees.prenom');
  if (!contactName) throw new Error('missing contact field');
  fireEvent.blur(contactName);
  expect(screen.getAllByText('sar:settings.format_parameters.missing')).toHaveLength(3);

  fireEvent.change(email, { target: { value: '  ' } });
  expect(screen.getAllByText('sar:settings.format_parameters.missing')).toHaveLength(4);

  fireEvent.click(screen.getByRole('button', { name: 'common:save' }));
  await waitFor(() =>
    expect(putSarFormatParametersFn).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          values: expect.not.objectContaining({ 'organisme.libelle': expect.anything() }),
        }),
      }),
    ),
  );
  expect(screen.queryByText('common:success.save')).toBeNull();
  expect(screen.getAllByText('sar:settings.format_parameters.missing')).toHaveLength(4);
});
