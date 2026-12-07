import { FormatContext } from '@app-builder/contexts/FormatContext';
import { type DetailedCaseDecision } from '@app-builder/models/cases';
import { type DataModel, type DataModelField, type TableModel } from '@app-builder/models/data-model';
import {
  adaptSar,
  adaptSarCandidate,
  adaptSarFormatParameters,
  adaptSarJob,
  adaptSarSelectedObject,
  type Sar,
  type SarSelectedObject,
} from '@app-builder/models/sar';
import candidatesDto from '@app-builder/models/sar-fixtures/candidates.json';
import freshDto from '@app-builder/models/sar-fixtures/declaration.fresh.json';
import generatingDto from '@app-builder/models/sar-fixtures/declaration.generating.json';
import jobRunningDto from '@app-builder/models/sar-fixtures/job.running.json';
import jobStartedDto from '@app-builder/models/sar-fixtures/job.started.json';
import selectionDto from '@app-builder/models/sar-fixtures/selection.json';
import settingsCompleteDto from '@app-builder/models/sar-fixtures/settings.complete.json';
import specDto from '@app-builder/models/sar-fixtures/spec.trimmed.json';
import { adaptSarSchema } from '@app-builder/models/sar-schema';
import { listCaseDecisionsFn } from '@app-builder/server-fns/cases';
import { getObjectDetailsFn } from '@app-builder/server-fns/data';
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
vi.mock('@app-builder/server-fns/data', () => ({ getObjectDetailsFn: vi.fn() }));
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
const generating = adaptSar(generatingDto as SarDeclarationDto);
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

function field(table: string, name: string, extra?: Partial<DataModelField>): DataModelField {
  return {
    id: `${table}.${name}`,
    dataType: 'String',
    description: '',
    isEnum: false,
    name,
    nullable: true,
    tableId: table,
    unicityConstraint: 'no_unicity_constraint',
    ...extra,
  };
}

function tableModel(
  name: string,
  fields: (string | ({ name: string } & Partial<DataModelField>))[],
  links: { field: string; parent: string }[] = [],
): TableModel {
  return {
    id: name,
    name,
    description: '',
    semanticType: null,
    alias: name,
    captionField: 'object_id',
    fields: fields.map((f) => (typeof f === 'string' ? field(name, f) : field(name, f.name, f))),
    linksToSingle: links.map((l) => ({
      id: `${name}.${l.field}`,
      name: l.field,
      parentTableName: l.parent,
      parentTableId: l.parent,
      parentFieldName: 'object_id',
      parentFieldId: `${l.parent}.object_id`,
      childTableName: name,
      childTableId: name,
      childFieldName: l.field,
      childFieldId: `${name}.${l.field}`,
      relationType: 'belongs_to',
    })),
    fieldOrder: fields.map((f) => (typeof f === 'string' ? f : f.name)),
    lifecycle: { enabled: false },
  };
}

/** Field order differs from the snapshots' alphabetical keys, so the test sees the data model's order. */
const dataModel: DataModel = [
  tableModel(
    'transactions',
    [
      'object_id',
      { name: 'date', dataType: 'Timestamp', semanticType: 'timestamp' },
      { name: 'amount', dataType: 'Float', semanticType: 'monetary_amount', decimalPrecision: 2 },
      { name: 'currency', semanticType: 'currency_code' },
      'account_id',
    ],
    [{ field: 'account_id', parent: 'accounts' }],
  ),
  tableModel('accounts', ['object_id', 'iban', 'client_id'], [{ field: 'client_id', parent: 'clients' }]),
  tableModel('clients', ['object_id', 'last_name', 'first_name']),
];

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
  vi.mocked(getObjectDetailsFn).mockResolvedValue({ data: {} } as never);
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
  canEditFormatParameters = true,
  ...initialSearch
}: {
  sar?: Sar | null;
  selected?: SarSelectedObject[];
  canEditFormatParameters?: boolean;
} & Partial<SarTabSearch> = {}) {
  vi.mocked(listCaseSarsFn).mockResolvedValue(sar ? [summaryOf(sar)] : []);
  if (sar) vi.mocked(getSarFn).mockResolvedValue(sar);
  vi.mocked(getSarSelectionFn).mockResolvedValue(selected);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  function Harness() {
    const [search, setSearch] = useState<SarTabSearch>({ step: 'inputs', ...initialSearch });
    return (
      <>
        <SarTab
          caseId={fresh.caseId}
          dataModel={dataModel}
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

describe('SAR generation', () => {
  it('saves the input text, generates the draft and shows its progress', async () => {
    vi.setSystemTime(new Date(jobRunningDto.updated_at));
    vi.mocked(updateSarInputTextFn).mockResolvedValue({ sar: { ...fresh, version: 2, inputText: 'Two transfers' } });
    vi.mocked(generateSarFn).mockResolvedValue({ job: adaptSarJob(jobStartedDto as SarJobDto) });
    vi.mocked(getSarJobFn).mockResolvedValue(adaptSarJob(jobRunningDto as SarJobDto));
    renderTab({ tab: 'input_text' });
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
    expect(screen.getByText('sar:generation.running_hint')).toBeTruthy();
    expect(await screen.findByText('sar:generation.progress:5,6', {}, { timeout: 3000 })).toBeTruthy();
  });
});

describe('SAR versions', () => {
  it('never lets an older response replace the SAR on screen', async () => {
    const { queryClient } = renderTab({ tab: 'input_text' });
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

async function fieldsOf(table: string, id: string) {
  const list = await waitFor(() => {
    const dl = document.querySelector(`dl[aria-label="sar:inputs.table.fields:${table},${id}"]`);
    expect(dl).not.toBeNull();
    return dl;
  });
  return [...(list?.querySelectorAll('dt') ?? [])].map((dt) => dt.textContent);
}

describe('SAR inputs', () => {
  it('shows one sub-tab per data-model table with its count, and selects an alert through its trigger object', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    renderTab();
    await waitFor(() =>
      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'sar:inputs.alerts.title',
        'transactions3',
        'accounts1',
        'clients2',
        'sar:inputs.input_text.title',
      ]),
    );

    fireEvent.click(await screen.findByRole('checkbox', { name: 'sar:inputs.alerts.select:Large transfer' }));
    await waitFor(() =>
      expect(updateSarSelectionFn).toHaveBeenCalledWith({
        data: {
          sarId: fresh.id,
          version: fresh.version,
          add: [{ table: 'transactions', objectId: 'tx-1003', reachedFrom: undefined }],
          remove: [],
        },
      }),
    );
  });

  it('lists a table tab objects as chips, with the pivot, and their fields in the data model order', async () => {
    renderTab({ tab: 'table', table: 'clients' });
    expect(await screen.findByRole('tab', { name: 'sar:inputs.table.pivot:cl-42' })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'transactions3' }));
    expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'inputs', tab: 'table', table: 'transactions' });
    expect(await fieldsOf('transactions', 'tx-1001')).toEqual([
      'object_id',
      'date',
      'amount',
      'currency',
      'account_id',
    ]);

    fireEvent.click(screen.getByRole('tab', { name: 'tx-1002' }));
    expect(await fieldsOf('transactions', 'tx-1002')).toEqual([
      'object_id',
      'date',
      'amount',
      'currency',
      'account_id',
    ]);
    expect(screen.getByText('9,800.00')).toBeTruthy();
    expect(screen.getAllByText('EUR').length).toBeGreaterThan(0);
    expect(screen.queryByText('2026-03-03')).toBeNull();
    expect(screen.getAllByText(/2026/).length).toBeGreaterThan(0);
  });

  it('goes from a reference field to the referenced object', async () => {
    renderTab({ tab: 'table', table: 'transactions' });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:inputs.table.go_to:accounts,acc-7' }));
    expect(onSearchChange).toHaveBeenLastCalledWith({
      step: 'inputs',
      tab: 'table',
      table: 'accounts',
      object: 'acc-7',
    });
    expect(await fieldsOf('accounts', 'acc-7')).toEqual(['object_id', 'iban', 'client_id']);
    expect(screen.getByRole('button', { name: 'sar:inputs.table.go_to:clients,cl-42' })).toBeTruthy();
  });

  it('adds a candidate and a linked object from "Add", storing reachedFrom', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    vi.mocked(navigateSarFn).mockResolvedValue({
      objects: [
        {
          table: 'accounts',
          objectId: 'acc-9',
          reason: 'linked',
          data: { object_id: 'acc-9', iban: 'FR7600000000000000000000009' },
          links: [],
          selected: false,
          autoAdded: false,
          contextOnly: false,
          reachedFrom: null,
        },
      ],
      nextCursor: null,
    });
    renderTab({ tab: 'table', table: 'transactions' });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:inputs.table.add:transactions' }));
    const menu = await screen.findByRole('dialog');
    fireEvent.click(within(menu).getByRole('button', { name: 'sar:inputs.add.add_object:transactions,tx-1003' }));
    await waitFor(() =>
      expect(updateSarSelectionFn).toHaveBeenCalledWith({
        data: {
          sarId: fresh.id,
          version: fresh.version,
          add: [{ table: 'transactions', objectId: 'tx-1003', reachedFrom: undefined }],
          remove: [],
        },
      }),
    );

    fireEvent.click(screen.getByRole('tab', { name: 'accounts1' }));
    fireEvent.click(await screen.findByRole('button', { name: 'sar:inputs.table.add:accounts' }));
    const accountsMenu = await screen.findByRole('dialog');
    fireEvent.click(
      within(accountsMenu).getByRole('button', { name: 'sar:inputs.add.follow_link:accounts.client_id,clients,cl-42' }),
    );
    await waitFor(() =>
      expect(navigateSarFn).toHaveBeenCalledWith({
        data: { sarId: fresh.id, table: 'clients', objectId: 'cl-42', link: 'accounts.client_id', cursor: undefined },
      }),
    );
    fireEvent.click(
      await within(accountsMenu).findByRole('button', { name: 'sar:inputs.add.add_object:accounts,acc-9' }),
    );
    await waitFor(() =>
      expect(updateSarSelectionFn).toHaveBeenLastCalledWith({
        data: {
          sarId: fresh.id,
          version: 2,
          add: [
            {
              table: 'accounts',
              objectId: 'acc-9',
              reachedFrom: { table: 'clients', objectId: 'cl-42', link: 'accounts.client_id' },
            },
          ],
          remove: [],
        },
      }),
    );
  });

  it('removes the active object from the SAR and can add an unselected one', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    renderTab({ tab: 'table', table: 'transactions' });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:inputs.table.remove_object' }));
    await waitFor(() =>
      expect(updateSarSelectionFn).toHaveBeenCalledWith({
        data: {
          sarId: fresh.id,
          version: fresh.version,
          add: [],
          remove: [{ table: 'transactions', objectId: 'tx-1001' }],
        },
      }),
    );

    cleanup();
    renderTab({ tab: 'table', table: 'transactions', object: 'tx-1003' });
    expect(await screen.findByText('sar:inputs.table.not_selected')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'sar:inputs.table.add_object' }));
    await waitFor(() =>
      expect(updateSarSelectionFn).toHaveBeenLastCalledWith({
        data: {
          sarId: fresh.id,
          version: fresh.version,
          add: [{ table: 'transactions', objectId: 'tx-1003', reachedFrom: undefined }],
          remove: [],
        },
      }),
    );
  });

  it('keeps the selection read-only once the draft exists, and the input text editable', async () => {
    renderTab({ sar: generating, tab: 'table', table: 'transactions' });
    expect(await screen.findByRole('tab', { name: 'tx-1001' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'sar:inputs.table.add:transactions' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'sar:inputs.table.remove_object' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'sar:inputs.generate' })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'sar:inputs.input_text.title' }));
    const inputText = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'sar:inputs.input_text.title' });
    expect(inputText.disabled).toBe(false);
  });
});
