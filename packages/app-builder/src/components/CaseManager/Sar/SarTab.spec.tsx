import { FormatContext } from '@app-builder/contexts/FormatContext';
import { type DetailedCaseDecision } from '@app-builder/models/cases';
import {
  adaptSar,
  adaptSarCandidate,
  adaptSarFormatParameters,
  adaptSarJob,
  adaptSarNavigatePage,
  adaptSarSelectedObject,
  type Sar,
  type SarSelectedObject,
} from '@app-builder/models/sar';
import candidatesDto from '@app-builder/models/sar-fixtures/candidates.json';
import freshDto from '@app-builder/models/sar-fixtures/declaration.fresh.json';
import generatedDto from '@app-builder/models/sar-fixtures/declaration.generated.json';
import generatingDto from '@app-builder/models/sar-fixtures/declaration.generating.json';
import failedDto from '@app-builder/models/sar-fixtures/declaration.generation-failed.json';
import jobFailedDto from '@app-builder/models/sar-fixtures/job.failed.json';
import jobRunningDto from '@app-builder/models/sar-fixtures/job.running.json';
import jobStartedDto from '@app-builder/models/sar-fixtures/job.started.json';
import navigateDto from '@app-builder/models/sar-fixtures/navigate.json';
import selectionDto from '@app-builder/models/sar-fixtures/selection.json';
import settingsCompleteDto from '@app-builder/models/sar-fixtures/settings.complete.json';
import settingsIncompleteDto from '@app-builder/models/sar-fixtures/settings.incomplete.json';
import specDto from '@app-builder/models/sar-fixtures/spec.trimmed.json';
import { adaptSarSchema } from '@app-builder/models/sar-schema';
import { listCaseDecisionsFn } from '@app-builder/server-fns/cases';
import {
  createSarFn,
  generateSarFn,
  getSarFn,
  getSarFormatParametersFn,
  getSarJobFn,
  getSarSchemaFn,
  getSarSelectionFn,
  listCaseSarsFn,
  listSarCandidatesFn,
  listSarFormatsFn,
  navigateSarFn,
  resumeSarJobFn,
  updateSarInputTextFn,
  updateSarSelectionFn,
} from '@app-builder/server-fns/sar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { mockResizeObserver } from 'jsdom-testing-mocks';
import {
  type SarCandidateDto,
  type SarDeclarationDto,
  type SarFormatSettingsDto,
  type SarJobDto,
  type SarNavigateResponseDto,
  type SarSelectedObjectDto,
  type SarSpecDto,
} from 'marble-api';
import { useState } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import { Tabs } from 'ui-design-system';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SarCreateAction, SarTabLink } from './SarCaseNavigation';
import { SarTab, type SarTabSearch } from './SarTab';

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock('@app-builder/server-fns/sar', () => ({
  createSarFn: vi.fn(),
  generateSarFn: vi.fn(),
  getSarFn: vi.fn(),
  getSarFormatParametersFn: vi.fn(),
  getSarJobFn: vi.fn(),
  getSarSchemaFn: vi.fn(),
  getSarSelectionFn: vi.fn(),
  listCaseSarsFn: vi.fn(),
  listSarCandidatesFn: vi.fn(),
  listSarFormatsFn: vi.fn(),
  navigateSarFn: vi.fn(),
  resumeSarJobFn: vi.fn(),
  updateSarInputTextFn: vi.fn(),
  updateSarSelectionFn: vi.fn(),
}));
vi.mock('@app-builder/server-fns/cases', () => ({ listCaseDecisionsFn: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
  useNavigate: () => navigate,
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join(',')}` : key,
    i18n: { language: 'en' },
  }),
}));
mockResizeObserver();

const fresh = adaptSar(freshDto as SarDeclarationDto);
const generated = adaptSar(generatedDto as SarDeclarationDto);
const generating = adaptSar(generatingDto as SarDeclarationDto);
const failed = adaptSar(failedDto as SarDeclarationDto);
const selection = (selectionDto as SarSelectedObjectDto[]).map(adaptSarSelectedObject);
const schema = adaptSarSchema(specDto as SarSpecDto);
const tracfin = {
  key: 'tracfin:FR:1.4.0',
  family: 'tracfin',
  country: 'FR',
  version: '1.4.0',
  status: 'active' as const,
};

function alert(name: string, objectId: string): DetailedCaseDecision {
  return {
    id: `decision-${objectId}`,
    createdAt: '2026-11-16T10:00:00Z',
    triggerObject: { object_id: objectId },
    triggerObjectType: 'transactions',
    outcome: 'decline',
    pivotValues: [],
    scenario: { id: 's', name, scenarioIterationId: 'i', version: 1 },
    score: 10,
    rules: [],
    screenings: [],
  };
}

function summaryOf(sar: Sar) {
  return { id: sar.id, caseId: sar.caseId, formatKey: sar.formatKey, version: sar.version, createdAt: '2026-11-16' };
}

const onSearchChange = vi.fn<(search: SarTabSearch) => void>();

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: false,
    media,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.mocked(listCaseDecisionsFn).mockResolvedValue({
    decisions: [alert('Large transfer', 'tx-1003'), alert('Velocity', 'tx-1001')],
    pagination: { hasMore: false, cursorId: null },
  } as never);
  vi.mocked(listSarCandidatesFn).mockResolvedValue((candidatesDto as SarCandidateDto[]).map(adaptSarCandidate));
  vi.mocked(getSarSchemaFn).mockResolvedValue(schema);
  vi.mocked(getSarFormatParametersFn).mockResolvedValue(
    adaptSarFormatParameters(settingsCompleteDto as SarFormatSettingsDto),
  );
  vi.mocked(listSarFormatsFn).mockResolvedValue([tracfin]);
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
  toast.remove();
  vi.resetAllMocks();
});

function renderTab({
  sar = fresh,
  selected = selection,
  step = 'inputs',
  canEditFormatParameters = true,
}: {
  sar?: Sar | null;
  selected?: SarSelectedObject[];
  step?: SarTabSearch['step'];
  canEditFormatParameters?: boolean;
} = {}) {
  vi.mocked(listCaseSarsFn).mockResolvedValue(sar ? [summaryOf(sar)] : []);
  if (sar) vi.mocked(getSarFn).mockResolvedValue(sar);
  vi.mocked(getSarSelectionFn).mockResolvedValue(selected);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  function Harness() {
    const [search, setSearch] = useState<SarTabSearch>({ step });
    return (
      <>
        <SarTab
          caseId={fresh.caseId}
          search={search}
          onSearchChange={(next) => {
            onSearchChange(next);
            setSearch(next);
          }}
          canEditFormatParameters={canEditFormatParameters}
        />
        <Toaster />
      </>
    );
  }
  render(
    <QueryClientProvider client={queryClient}>
      <FormatContext.Provider value={{ locale: 'en', timezone: 'UTC' }}>
        <Harness />
      </FormatContext.Provider>
    </QueryClientProvider>,
  );
  return { queryClient };
}

describe('SAR creation', () => {
  it('creates a SAR from the action bar, then swaps the action for the SAR tab', async () => {
    vi.mocked(listCaseSarsFn).mockResolvedValue([]);
    vi.mocked(createSarFn).mockResolvedValue(fresh);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Tabs.Nav>
          <SarTabLink caseId={fresh.caseId} />
        </Tabs.Nav>
        <SarCreateAction caseId={fresh.caseId} caseName="Case 1010" inboxName="PEP Sanctions" />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'sar:create.button' }));
    expect((await screen.findByRole('combobox')).textContent).toContain('TRACFIN · FR · 1.4.0');

    vi.mocked(listCaseSarsFn).mockResolvedValue([summaryOf(fresh)]);
    vi.mocked(getSarFn).mockResolvedValue(fresh);
    fireEvent.click(screen.getByRole('button', { name: /sar:create.submit/ }));

    await waitFor(() =>
      expect(createSarFn).toHaveBeenCalledWith({ data: { caseId: fresh.caseId, formatKey: tracfin.key } }),
    );
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ to: '/cases/s/$caseId/sar' }));
    expect(await screen.findByText('sar:tab_progress:1,3')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'sar:create.button' })).toBeNull();
  });
});

describe('SAR Inputs', () => {
  it('selects the trigger object of an alert', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    renderTab();
    const velocity = await screen.findByRole('checkbox', { name: 'sar:inputs.alerts.select:Velocity' });
    await waitFor(() => expect(velocity.getAttribute('aria-checked')).toBe('true'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'sar:inputs.alerts.select:Large transfer' }));
    await waitFor(() =>
      expect(updateSarSelectionFn).toHaveBeenCalledWith({
        data: { sarId: fresh.id, version: 1, add: [{ table: 'transactions', objectId: 'tx-1003' }], remove: [] },
      }),
    );
  });

  it('groups related objects by table with their selected count and selects linked rows', async () => {
    vi.mocked(navigateSarFn).mockResolvedValue(adaptSarNavigatePage(navigateDto as SarNavigateResponseDto));
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    renderTab();
    await screen.findByRole('tab', { name: /accounts/ });
    const counts = Object.fromEntries(
      (await screen.findAllByRole('tab')).map((tab) => [tab.firstChild?.textContent, tab.lastChild?.textContent]),
    );
    expect(counts).toEqual({ transactions: '3', clients: '2', accounts: '1' });

    fireEvent.click(screen.getByRole('tab', { name: /clients/ }));
    expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'inputs', tab: 'clients' });
    const [followFromCl42] = await screen.findAllByRole('button', {
      name: 'sar:inputs.related.follow_link:accounts.client_id,accounts',
    });
    fireEvent.click(followFromCl42!);
    await waitFor(() =>
      expect(navigateSarFn).toHaveBeenCalledWith({
        data: { sarId: fresh.id, table: 'clients', objectId: 'cl-42', link: 'accounts.client_id', cursor: undefined },
      }),
    );
    const linkedRow = await screen.findAllByRole('checkbox', {
      name: 'sar:inputs.related.select:transactions,tx-1003',
    });
    fireEvent.click(linkedRow.at(-1)!);
    await waitFor(() =>
      expect(updateSarSelectionFn).toHaveBeenCalledWith({
        data: {
          sarId: fresh.id,
          version: 1,
          add: [
            {
              table: 'transactions',
              objectId: 'tx-1003',
              reachedFrom: { table: 'clients', objectId: 'cl-42', link: 'accounts.client_id' },
            },
          ],
          remove: [],
        },
      }),
    );
  });

  it.each([
    [true, 'sar:inputs.blockers.format_parameters_link'],
    [false, 'sar:inputs.blockers.format_parameters_incomplete_ask_admin'],
  ])('gives each reason the draft cannot be generated (admin: %s)', async (canEditFormatParameters, settingsReason) => {
    vi.mocked(getSarFormatParametersFn).mockResolvedValue(
      adaptSarFormatParameters(settingsIncompleteDto as SarFormatSettingsDto),
    );
    renderTab({ selected: [], canEditFormatParameters });
    const reasons = await screen.findByRole('list', { name: 'sar:inputs.blockers.label' });
    await waitFor(() => expect(within(reasons).getByText(new RegExp(settingsReason))).toBeTruthy());
    expect(within(reasons).getByText('sar:inputs.blockers.input_text_empty')).toBeTruthy();
    expect(within(reasons).getByText('sar:inputs.blockers.nothing_selected')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'sar:inputs.generate' }).disabled).toBe(true);
  });

  it('saves the input text, generates the draft and shows its progress', async () => {
    vi.setSystemTime(new Date(jobRunningDto.updated_at));
    vi.mocked(updateSarInputTextFn).mockResolvedValue({ sar: { ...fresh, version: 2, inputText: 'Two transfers' } });
    vi.mocked(generateSarFn).mockResolvedValue({ job: adaptSarJob(jobStartedDto as SarJobDto) });
    vi.mocked(getSarJobFn).mockResolvedValue(adaptSarJob(jobRunningDto as SarJobDto));
    renderTab();
    const inputText = await screen.findByRole('textbox', { name: 'sar:inputs.input_text.title' });
    fireEvent.change(inputText, { target: { value: 'Two transfers' } });
    expect(await screen.findByText('sar:inputs.input_text.counter_max:13,23000')).toBeTruthy();

    vi.mocked(getSarFn).mockResolvedValue(generating);
    const generate = screen.getByRole<HTMLButtonElement>('button', { name: 'sar:inputs.generate' });
    await waitFor(() => expect(generate.disabled).toBe(false));
    fireEvent.click(generate);

    await waitFor(() => expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'draft' }));
    expect(updateSarInputTextFn).toHaveBeenCalledWith({
      data: { sarId: fresh.id, version: 1, inputText: 'Two transfers', extraInfo: '' },
    });
    expect(vi.mocked(updateSarInputTextFn).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(generateSarFn).mock.invocationCallOrder[0]!,
    );
    expect(await screen.findByText('sar:generation.running')).toBeTruthy();
    expect(await screen.findByText('sar:generation.progress:5,6', {}, { timeout: 3000 })).toBeTruthy();
  });

  it('keeps the selection read-only and the input text editable once the draft exists', async () => {
    renderTab({ sar: generated });
    expect(await screen.findByText('sar:inputs.frozen')).toBeTruthy();
    const checkboxes = await screen.findAllByRole<HTMLButtonElement>('checkbox');
    expect(checkboxes.every((checkbox) => checkbox.disabled)).toBe(true);
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'sar:inputs.input_text.title' }).disabled).toBe(
      false,
    );
    expect(screen.queryByRole('button', { name: 'sar:inputs.generate' })).toBeNull();
  });
});

describe('SAR generation job', () => {
  it('shows a failed generation with its error and resumes it', async () => {
    vi.mocked(getSarJobFn).mockResolvedValue(adaptSarJob(jobFailedDto as SarJobDto));
    vi.mocked(resumeSarJobFn).mockResolvedValue({ job: adaptSarJob(jobStartedDto as SarJobDto) });
    renderTab({ sar: failed, step: 'draft' });
    expect(await screen.findByText('sar:generation.failed')).toBeTruthy();
    expect(screen.getByText(jobFailedDto.last_error)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'sar:generation.resume' }));
    await waitFor(() => expect(resumeSarJobFn).toHaveBeenCalledWith({ data: { jobId: failed.generation?.jobId } }));
  });
});

describe('SAR versions', () => {
  it('reloads the SAR and explains a version conflict', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ error: 'sar_version_conflict', issues: [] });
    renderTab();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'sar:inputs.alerts.select:Large transfer' }));
    expect(await screen.findByText('sar:refusal.sar_version_conflict')).toBeTruthy();
    await waitFor(() => expect(getSarFn).toHaveBeenCalledTimes(2));
  });

  it('never lets an older response replace the SAR on screen', async () => {
    const { queryClient } = renderTab();
    const inputText = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:inputs.input_text.title' });
    const staleRead = Promise.withResolvers<Sar>();
    vi.mocked(getSarFn).mockReturnValueOnce(staleRead.promise);
    void queryClient.invalidateQueries({ queryKey: ['sar', 'declaration', fresh.id] });

    vi.mocked(updateSarInputTextFn).mockResolvedValue({ sar: { ...fresh, version: 2, inputText: 'Saved text' } });
    fireEvent.change(inputText, { target: { value: 'Saved text' } });
    fireEvent.blur(inputText);
    await waitFor(() => expect(updateSarInputTextFn).toHaveBeenCalled());

    staleRead.resolve(fresh);
    await waitFor(() => expect(getSarFn).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(inputText.value).toBe('Saved text');
  });
});
