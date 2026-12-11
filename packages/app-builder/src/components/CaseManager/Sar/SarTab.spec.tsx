import { FormatContext } from '@app-builder/contexts/FormatContext';
import { type CaseClient, type CaseDetail } from '@app-builder/models/cases';
import { type DataModel, type DataModelField, type TableModel } from '@app-builder/models/data-model';
import {
  adaptSar,
  adaptSarCandidate,
  adaptSarFormatParameters,
  adaptSarJob,
  adaptSarSelectedObject,
  type Sar,
  type SarExport,
  type SarQuestion,
  type SarSelectedObject,
} from '@app-builder/models/sar';
import candidatesDto from '@app-builder/models/sar-fixtures/candidates.json';
import draftDto from '@app-builder/models/sar-fixtures/declaration.draft.json';
import freshDto from '@app-builder/models/sar-fixtures/declaration.fresh.json';
import generatingDto from '@app-builder/models/sar-fixtures/declaration.generating.json';
import jobRunningDto from '@app-builder/models/sar-fixtures/job.running.json';
import jobStartedDto from '@app-builder/models/sar-fixtures/job.started.json';
import selectionDto from '@app-builder/models/sar-fixtures/selection.json';
import settingsCompleteDto from '@app-builder/models/sar-fixtures/settings.complete.json';
import specDto from '@app-builder/models/sar-fixtures/spec.tracfin.json';
import { adaptSarSchema } from '@app-builder/models/sar-schema';
import { getObjectDetailsFn } from '@app-builder/server-fns/data';
import {
  addSarItemFn,
  answerSarQuestionFn,
  chooseSarQuestionOptionFn,
  createSarExportFn,
  createSarFn,
  dismissSarQuestionFn,
  generateSarFn,
  getSarExportContentFn,
  getSarFn,
  getSarFormatParametersFn,
  getSarInputMappingsFn,
  getSarJobFn,
  getSarSchemaFn,
  getSarSelectionFn,
  listCaseSarsFn,
  listSarCandidatesFn,
  listSarExportsFn,
  listSarFormatsFn,
  listSarQuestionsFn,
  markSarReviewedFn,
  navigateSarFn,
  removeSarItemFn,
  startSarReviewCheckFn,
  updateSarFieldsFn,
  updateSarInputTextFn,
  updateSarSelectionFn,
} from '@app-builder/server-fns/sar';
import { DataModelContextProvider } from '@app-builder/services/data/data-model';
import { type DataModelPermissions } from '@app-builder/services/data/data-model-permissions';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
  addSarItemFn: vi.fn(),
  answerSarQuestionFn: vi.fn(),
  chooseSarQuestionOptionFn: vi.fn(),
  createSarExportFn: vi.fn(),
  createSarFn: vi.fn(),
  dismissSarQuestionFn: vi.fn(),
  generateSarFn: vi.fn(),
  getSarExportContentFn: vi.fn(),
  getSarFn: vi.fn(),
  getSarFormatParametersFn: vi.fn(),
  getSarInputMappingsFn: vi.fn(),
  getSarJobFn: vi.fn(),
  getSarSchemaFn: vi.fn(),
  getSarSelectionFn: vi.fn(),
  listCaseSarsFn: vi.fn(),
  listSarCandidatesFn: vi.fn(),
  listSarExportsFn: vi.fn(),
  listSarFormatsFn: vi.fn(),
  listSarQuestionsFn: vi.fn(),
  markSarReviewedFn: vi.fn(),
  navigateSarFn: vi.fn(),
  removeSarItemFn: vi.fn(),
  resumeSarJobFn: vi.fn(),
  startSarReviewCheckFn: vi.fn(),
  updateSarFieldsFn: vi.fn(),
  updateSarInputTextFn: vi.fn(),
  updateSarSelectionFn: vi.fn(),
}));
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
const draft = adaptSar(draftDto as SarDeclarationDto);
const selection = (selectionDto as SarSelectedObjectDto[]).map(adaptSarSelectedObject);
const schema = adaptSarSchema(specDto as SarSpecDto);
const tracfin = {
  key: 'tracfin:FR:1.4.0',
  family: 'tracfin',
  country: 'FR',
  version: '1.4.0',
  status: 'active' as const,
};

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

const readOnlyDataModel: DataModelPermissions = {
  canCreateDataModelTable: false,
  canEditDataModelInfo: false,
  canCreateDataModelField: false,
  canEditDataModelField: false,
  canCreateDataModelLink: false,
  canCreateDataModelPivot: false,
  canIngestData: false,
  canExportOrg: false,
  canImportOrg: false,
  canApplyArchetype: false,
  canDeleteDataModelTable: false,
  canDeleteDataModelField: false,
  canDeleteDataModelLink: false,
  canDeleteDataModelPivot: false,
};

function summaryOf(sar: Sar) {
  return { id: sar.id, caseId: sar.caseId, formatKey: sar.formatKey, version: sar.version, createdAt: '2026-11-16' };
}

const onSearchChange = vi.fn<(search: SarTabSearch) => void>();
const onGoToCase = vi.fn<() => void>();

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: false,
    media,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.mocked(getSarInputMappingsFn).mockResolvedValue({
    accounts: { iban: { required: true, template: 'account.iban', order: 0 } },
    transactions: {
      date: { required: true, template: 'transaction.date', order: 1 },
      amount: { required: false, template: 'transaction.amount', order: 0 },
    },
  });
  vi.mocked(getObjectDetailsFn).mockResolvedValue({ data: {} } as never);
  vi.mocked(listSarQuestionsFn).mockResolvedValue([
    {
      id: NATIONALITY_QUESTION,
      kind: 'question',
      status: 'open',
      blocking: false,
      severity: 'warning',
      paths: ['personnes.pp[pp-1].etatCivil.nationalite'],
      text: "La nationalité de Paul Martin n'apparaît pas dans les données. Laquelle déclarer ?",
      options: [{ label: 'Française' }, { label: 'Inconnue' }],
    },
  ]);
  vi.mocked(listSarExportsFn).mockResolvedValue([]);
  vi.mocked(getSarExportContentFn).mockResolvedValue('');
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
  caseDetail,
  caseClients,
  ...initialSearch
}: {
  sar?: Sar | null;
  selected?: SarSelectedObject[];
  canEditFormatParameters?: boolean;
  caseDetail?: CaseDetail;
  caseClients?: CaseClient[];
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
          caseDetail={caseDetail}
          caseClients={caseClients}
          dataModel={dataModel}
          search={search}
          onSearchChange={(next) => {
            onSearchChange(next);
            setSearch(next);
          }}
          onGoToCase={onGoToCase}
          canEditFormatParameters={canEditFormatParameters}
        />
        <Toaster />
      </>
    );
  }
  render(
    <QueryClientProvider client={queryClient}>
      <FormatContext.Provider value={{ locale: 'en', timezone: 'UTC' }}>
        <DataModelContextProvider dataModel={dataModel} permissions={readOnlyDataModel}>
          <Harness />
        </DataModelContextProvider>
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
  it('generates the draft from objects alone and shows its progress', async () => {
    vi.setSystemTime(new Date(jobRunningDto.updated_at));
    vi.mocked(generateSarFn).mockResolvedValue({ job: adaptSarJob(jobStartedDto as SarJobDto) });
    vi.mocked(getSarJobFn).mockResolvedValue(adaptSarJob(jobRunningDto as SarJobDto));
    renderTab();

    const generate = await screen.findByRole<HTMLButtonElement>('button', { name: 'sar:inputs.generate' });
    await waitFor(() => expect(generate.disabled).toBe(false));
    vi.mocked(getSarFn).mockResolvedValue(generating);
    fireEvent.click(generate);

    await waitFor(() => expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'draft' }));
    expect(updateSarInputTextFn).not.toHaveBeenCalled();
    expect(await screen.findByText('sar:generation.running')).toBeTruthy();
    expect(screen.getByText('sar:generation.running_hint')).toBeTruthy();
    expect(await screen.findByText('sar:generation.progress:5,6', {}, { timeout: 3000 })).toBeTruthy();
  });
});

describe('SAR versions', () => {
  it('never lets an older response replace the SAR on screen', async () => {
    const { queryClient } = renderTab({ sar: draft, step: 'draft', tab: 'context' });
    const inputText = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' });
    expect(inputText.value).toBe(draft.inputText);
    expect(screen.getByText('sar:draft.status.human')).toBeTruthy();
    const staleRead = Promise.withResolvers<Sar>();
    vi.mocked(getSarFn).mockReturnValueOnce(staleRead.promise);
    void queryClient.invalidateQueries({ queryKey: ['sar', 'declaration', draft.id] });

    vi.mocked(updateSarInputTextFn).mockResolvedValue({
      sar: { ...draft, version: draft.version + 1, inputText: 'Saved text' },
    });
    fireEvent.change(inputText, { target: { value: 'Saved text' } });
    fireEvent.click(screen.getByRole('button', { name: 'common:save' }));
    await waitFor(() => expect(updateSarInputTextFn).toHaveBeenCalled());

    staleRead.resolve(draft);
    await waitFor(() => expect(getSarFn).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(inputText.value).toBe('Saved text');
  });
});

async function fieldsOf(table: string, id: string) {
  const list = await waitFor(() => {
    const groups = document.querySelectorAll(`dl[aria-label="sar:inputs.table.fields:${table},${id}"]`);
    expect(groups.length).toBeGreaterThan(0);
    return groups;
  });
  return [...list].flatMap((dl) => [...dl.querySelectorAll('dt > span:first-child')].map((dt) => dt.textContent));
}

describe('SAR inputs', () => {
  it('shows table tabs and selects candidate objects directly in the table', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    renderTab();
    const checkbox = await screen.findByRole('checkbox', { name: 'sar:inputs.table.declare_id:tx-1003' });
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'transactions3',
      'accounts1',
      'clients2',
      'sar:inputs.table.all:4',
      'sar:inputs.table.declared_tab:3',
      'sar:inputs.table.context_tab:0',
    ]);
    expect(
      screen
        .getAllByRole('columnheader')
        .slice(0, 2)
        .map((header) => header.textContent),
    ).toEqual(['sar:inputs.table.object', 'sar:inputs.table.in_sar']);
    fireEvent.click(checkbox);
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

  it('filters table rows between All, Declared, and Context', async () => {
    renderTab({
      selected: selection.map((entry) =>
        entry.table === 'transactions' && entry.objectId === 'tx-1004' ? { ...entry, contextOnly: true } : entry,
      ),
    });
    await screen.findByRole('button', { name: 'tx-1001' });
    expect(
      screen
        .getAllByRole('tab')
        .slice(3)
        .map((tab) => tab.textContent),
    ).toEqual(['sar:inputs.table.all:4', 'sar:inputs.table.declared_tab:2', 'sar:inputs.table.context_tab:1']);

    fireEvent.click(screen.getByRole('tab', { name: 'sar:inputs.table.declared_tab:2' }));
    expect(screen.getByRole('button', { name: 'tx-1001' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'tx-1002' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'tx-1004' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'tx-1003' })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'sar:inputs.table.context_tab:1' }));
    expect(screen.getByRole('button', { name: 'tx-1004' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'tx-1001' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'tx-1003' })).toBeNull();
  });

  it('orders object fields by report mappings and formats their values', async () => {
    renderTab({ table: 'transactions' });
    fireEvent.click(await screen.findByRole('button', { name: 'tx-1002' }));
    expect(await fieldsOf('transactions', 'tx-1002')).toEqual([
      'date',
      'amount',
      'object_id',
      'currency',
      'account_id',
    ]);
    expect(screen.getByText('9,800.00')).toBeTruthy();
    expect(screen.queryByText('2026-03-03')).toBeNull();
    expect(screen.getByText('transaction.amount')).toBeTruthy();
  });

  it('labels the pivot in the object table', async () => {
    renderTab({ table: 'clients' });
    expect(await screen.findByRole('button', { name: 'sar:inputs.table.pivot:cl-42' })).toBeTruthy();
  });

  it('promotes an auto-added context object without removing it', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    renderTab({ table: 'accounts' });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:inputs.table.declare' }));
    await waitFor(() =>
      expect(updateSarSelectionFn).toHaveBeenCalledWith({
        data: {
          sarId: fresh.id,
          version: fresh.version,
          add: [
            {
              table: 'accounts',
              objectId: 'acc-7',
              reachedFrom: { table: 'transactions', objectId: 'tx-1001', link: 'account' },
            },
          ],
          remove: [],
        },
      }),
    );
  });

  it('goes from a reference field to the referenced object', async () => {
    renderTab({ table: 'transactions', object: 'tx-1001' });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:inputs.table.go_to:accounts,acc-7' }));
    expect(onSearchChange).toHaveBeenLastCalledWith({
      step: 'inputs',
      table: 'accounts',
      object: 'acc-7',
    });
    expect(await fieldsOf('accounts', 'acc-7')).toEqual(['iban', 'object_id', 'client_id']);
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
    renderTab({ table: 'transactions' });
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
    renderTab({ table: 'transactions', object: 'tx-1001' });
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
    renderTab({ table: 'transactions', object: 'tx-1003' });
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

  it('keeps the selection read-only once the draft exists', async () => {
    renderTab({ sar: generating, table: 'transactions' });
    const checkbox = await screen.findByRole('checkbox', { name: 'sar:inputs.table.declare_id:tx-1001' });
    expect(checkbox.hasAttribute('disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: 'sar:inputs.table.add:transactions' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'sar:inputs.generate' })).toBeNull();
  });
});

function written(sar: Sar, patch: Record<string, Partial<Sar['values'][string]>>, extra: Partial<Sar> = {}): Sar {
  const values = { ...sar.values };
  for (const [path, value] of Object.entries(patch)) {
    values[path] = {
      value: '',
      origin: 'manual',
      sources: [],
      justification: null,
      confidence: null,
      reviewed: false,
      cleared: false,
      computation: null,
      ...values[path],
      ...value,
    };
  }
  return { ...sar, values, version: sar.version + 1, ...extra };
}

function rowOf(path: string): HTMLElement {
  const sectionName = path.split('.')[0];
  const toggle = document.getElementById(`sar-node-${sectionName}-content-toggle`);
  if (toggle?.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle);
  const row = document.getElementById(`sar-node-${path}`);
  if (!row) throw new Error(`no row for ${path}`);
  return row;
}

async function findRow(path: string): Promise<HTMLElement> {
  return waitFor(() => rowOf(path));
}

const TYPE_OPERATION = 'work.transactions[transactions-1].typeOperation';
const LIEU_NAISSANCE = 'personnes.pp[pp-1].etatCivil.lieuNaissance';
const DATE_NAISSANCE = 'personnes.pp[pp-1].etatCivil.dateNaissance';
const NOM_NAISSANCE = 'personnes.pp[pp-1].etatCivil.nomNaissance';
const NATIONALITY_QUESTION = '5a700000-0000-4000-8000-000000000008';

describe('Draft & edit', () => {
  it('accepts the generated summary with its version and preserves its origin', async () => {
    const sar = written(
      draft,
      { analyse: { value: 'Generated summary', origin: 'llm', reviewed: false } },
      { inputText: '', narrativeDraft: 'Generated summary' },
    );
    vi.mocked(markSarReviewedFn).mockResolvedValue({ sar: written(sar, { analyse: { reviewed: true } }) });
    renderTab({ sar, step: 'draft', tab: 'context' });
    expect((await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' })).value).toBe(
      'Generated summary',
    );
    fireEvent.click(screen.getByRole('button', { name: 'sar:draft.value.accept' }));
    await waitFor(() =>
      expect(markSarReviewedFn).toHaveBeenCalledWith({
        data: { sarId: sar.id, version: sar.version, paths: ['analyse'] },
      }),
    );
    expect(
      await within(screen.getByRole('textbox', { name: 'sar:draft.analysis' }).closest('section')!).findByText(
        'sar:draft.status.accepted',
      ),
    ).toBeTruthy();
    expect(updateSarInputTextFn).not.toHaveBeenCalled();
  });

  it("shows each value's origin, AI confidence, sources and justification, its Blocking issues and Warnings, and answers a Question", async () => {
    renderTab({ sar: draft, step: 'draft' });
    const typeOperation = await findRow(TYPE_OPERATION);
    expect(
      within(typeOperation).getByText('sar:draft.status.case_agent_confidence:sar:draft.confidence.high'),
    ).toBeTruthy();
    fireEvent.click(within(typeOperation).getByRole('button', { name: "sar:draft.value.details:Type d'opération" }));
    expect(within(typeOperation).getByText('sar:draft.origin.llm')).toBeTruthy();
    expect(within(typeOperation).getByText('sar:draft.confidence.high')).toBeTruthy();
    expect(within(typeOperation).getByText('un virement est le code OT10')).toBeTruthy();
    expect(
      within(typeOperation).getByText('sar:draft.details.source:transactions,tx-1001,type_label,virement reçu'),
    ).toBeTruthy();

    expect(within(rowOf('declarant.coordonnees.nom')).getByText('sar:draft.status.from_settings')).toBeTruthy();
    expect(within(rowOf('operations.dateDebut')).getByText('sar:draft.status.computed')).toBeTruthy();
    expect(within(rowOf(NOM_NAISSANCE)).getByText('sar:draft.status.accepted')).toBeTruthy();

    const implication = await findRow('personnes.pp[pp-1].implication');
    expect(within(implication).getByText('sar:draft.issue.blocking')).toBeTruthy();
    expect(within(implication).getByText(/required value/)).toBeTruthy();
    const lieu = rowOf(LIEU_NAISSANCE);
    expect(within(lieu).getByText('sar:draft.issue.warning')).toBeTruthy();
    expect(within(lieu).getByText(/lieu de naissance non normalisé/)).toBeTruthy();
    expect(
      within(rowOf('context.natureSoupcon.cadreLegal')).getByText(/at least 1 item\(s\) \(0 present\)/),
    ).toBeTruthy();
    // 51 unreviewed Case Agent values, 5 issues on fields without one, and the question on the nationality.
    expect(screen.getByText('sar:draft.summary:57,5,1')).toBeTruthy();

    const question = within(rowOf('personnes.pp[pp-1].etatCivil.nationalite')).getByRole('listitem', {
      name: 'sar:draft.question.label',
    });
    vi.mocked(chooseSarQuestionOptionFn).mockResolvedValueOnce({ sar: written(draft, {}, { todos: [] }) });
    fireEvent.click(await within(question).findByRole('button', { name: 'Inconnue' }));
    await waitFor(() =>
      expect(chooseSarQuestionOptionFn).toHaveBeenCalledWith({
        data: { questionId: NATIONALITY_QUESTION, version: draft.version, optionIndex: 1 },
      }),
    );
    await waitFor(() => expect(screen.queryByRole('listitem', { name: 'sar:draft.question.label' })).toBeNull());
  });

  it('accepts, edits, rejects and undoes values, and accepts every Case Agent value at once, with the SAR version', async () => {
    const accepted = written(draft, { [TYPE_OPERATION]: { reviewed: true } });
    vi.mocked(markSarReviewedFn).mockResolvedValueOnce({ sar: accepted });
    renderTab({ sar: draft, step: 'draft' });
    fireEvent.click(within(await findRow(TYPE_OPERATION)).getByRole('button', { name: 'sar:draft.value.accept' }));
    await waitFor(() =>
      expect(markSarReviewedFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, paths: [TYPE_OPERATION] },
      }),
    );
    expect(await within(rowOf(TYPE_OPERATION)).findByText('sar:draft.status.accepted')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();

    vi.mocked(markSarReviewedFn).mockResolvedValueOnce({
      sar: written(accepted, { [LIEU_NAISSANCE]: { reviewed: true }, [DATE_NAISSANCE]: { reviewed: true } }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'sar:draft.bulk.accept_all:50' }));
    await waitFor(() =>
      expect(markSarReviewedFn).toHaveBeenLastCalledWith({
        data: {
          sarId: draft.id,
          version: accepted.version,
          paths: expect.arrayContaining([DATE_NAISSANCE, LIEU_NAISSANCE]),
        },
      }),
    );
    expect(vi.mocked(markSarReviewedFn).mock.lastCall?.[0].data.paths).toHaveLength(50);
    expect(await within(rowOf(LIEU_NAISSANCE)).findByText('sar:draft.status.accepted')).toBeTruthy();

    cleanup();
    const edited = written(draft, { [LIEU_NAISSANCE]: { value: 'Paris', origin: 'manual' } });
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar: edited });
    renderTab({ sar: draft, step: 'draft' });
    const lieu = within(await findRow(LIEU_NAISSANCE)).getByRole<HTMLInputElement>('textbox');
    fireEvent.change(lieu, { target: { value: 'Paris' } });
    fireEvent.blur(lieu);
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, fields: [{ path: LIEU_NAISSANCE, value: 'Paris' }] },
      }),
    );
    expect(await within(rowOf(LIEU_NAISSANCE)).findByText('sar:draft.status.human')).toBeTruthy();

    const undone = written(edited, { [LIEU_NAISSANCE]: { value: 'Lyon', origin: 'manual' } });
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar: undone });
    fireEvent.click(within(rowOf(LIEU_NAISSANCE)).getByRole('button', { name: 'sar:draft.value.undo' }));
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: { sarId: draft.id, version: edited.version, fields: [{ path: LIEU_NAISSANCE, value: 'Lyon' }] },
      }),
    );
    await waitFor(() =>
      expect(within(rowOf(LIEU_NAISSANCE)).queryByRole('button', { name: 'sar:draft.value.undo' })).toBeNull(),
    );

    const date = within(rowOf(DATE_NAISSANCE)).getByRole<HTMLInputElement>('textbox');
    fireEvent.change(date, { target: { value: '01/04/1980' } });
    fireEvent.blur(date);
    expect(within(rowOf(DATE_NAISSANCE)).getByText('sar:draft.value.date_format')).toBeTruthy();
    expect(updateSarFieldsFn).toHaveBeenCalledTimes(2);

    const rejected = written(undone, { [DATE_NAISSANCE]: { value: '', cleared: true } });
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar: rejected });
    fireEvent.click(within(rowOf(DATE_NAISSANCE)).getByRole('button', { name: /^sar:draft.value.reject:/ }));
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: { sarId: draft.id, version: undone.version, fields: [{ path: DATE_NAISSANCE, value: '' }] },
      }),
    );
    expect(await within(rowOf(DATE_NAISSANCE)).findByText('sar:draft.status.cleared')).toBeTruthy();

    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({
      sar: written(rejected, { [DATE_NAISSANCE]: { value: '1980-04-01', cleared: false } }),
    });
    fireEvent.click(within(rowOf(DATE_NAISSANCE)).getByRole('button', { name: 'sar:draft.value.undo' }));
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: { sarId: draft.id, version: rejected.version, fields: [{ path: DATE_NAISSANCE, value: '1980-04-01' }] },
      }),
    );
  });

  it('picks codes as "CODE · Label" from a select, searchable when long, with Unknown last, and several at once in a multi-select', async () => {
    vi.mocked(updateSarFieldsFn).mockResolvedValue({ sar: written(draft, {}) });
    renderTab({ sar: draft, step: 'draft' });
    const sexe = 'personnes.pp[pp-1].etatCivil.sexe';
    await findRow(sexe);
    fireEvent.click(within(rowOf(sexe)).getByRole('combobox', { name: 'sexe' }));
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
      'SEX1 · H',
      'SEX2 · F',
      'SEX3 · sar:field.unknown:Inconnu',
    ]);
    expect(screen.queryByPlaceholderText('sar:field.search_placeholder')).toBeNull();
    fireEvent.click(screen.getByRole('option', { name: /SEX3/ }));
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ fields: [{ path: sexe, value: 'SEX3' }] }),
      }),
    );

    const boolean = rowOf('context.information.correspondanceBancaire');
    expect(
      within(boolean)
        .getAllByRole('radio')
        .map((radio) => radio.textContent),
    ).toEqual(['sar:field.yes', 'sar:field.no']);

    const nationalite = 'personnes.pp[pp-1].etatCivil.nationalite';
    const withNationality = written(draft, {}, { items: { ...draft.items, [nationalite]: ['nationalite-1'] } });
    vi.mocked(addSarItemFn).mockResolvedValueOnce({ sar: withNationality });
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({
      sar: written(withNationality, { [`${nationalite}[nationalite-1]`]: { value: 'FR' } }),
    });
    fireEvent.click(within(rowOf(nationalite)).getByRole('combobox', { name: 'nationalite' }));
    fireEvent.change(await screen.findByPlaceholderText('sar:field.search_placeholder'), {
      target: { value: 'France' },
    });
    fireEvent.click(await screen.findByRole('option', { name: 'FR · France' }));
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ fields: [{ path: `${nationalite}[nationalite-1]`, value: 'FR' }] }),
      }),
    );
    expect(addSarItemFn).toHaveBeenLastCalledWith({ data: expect.objectContaining({ container: nationalite }) });
    vi.mocked(removeSarItemFn).mockResolvedValueOnce({ sar: withNationality });
    fireEvent.click(await screen.findByRole('option', { name: 'FR · France' }));
    await waitFor(() =>
      expect(removeSarItemFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ item: `${nationalite}[nationalite-1]` }),
      }),
    );
    vi.mocked(updateSarFieldsFn).mockResolvedValue({ sar: written(draft, {}) });

    const typeOperation = rowOf(TYPE_OPERATION);
    fireEvent.click(within(typeOperation).getByRole('combobox', { name: "Type d'opération" }));
    fireEvent.change(await screen.findByPlaceholderText('sar:field.search_placeholder'), {
      target: { value: 'Autre' },
    });
    fireEvent.click(await screen.findByRole('option', { name: /Autre/ }));
    const save = await within(rowOf(TYPE_OPERATION)).findByRole<HTMLButtonElement>('button', {
      name: 'sar:draft.precision.save',
    });
    expect(within(rowOf(TYPE_OPERATION)).getByText('sar:draft.precision.required')).toBeTruthy();
    expect(save.disabled).toBe(true);
    expect(updateSarFieldsFn).not.toHaveBeenLastCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ fields: [{ path: TYPE_OPERATION, value: 'OT11' }] }) }),
    );

    fireEvent.change(
      within(rowOf(TYPE_OPERATION)).getByRole('textbox', {
        name: "sar:draft.precision.label:Précision du type d'opération",
      }),
      { target: { value: 'Prélèvement' } },
    );
    fireEvent.click(save);
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({
          fields: [
            { path: TYPE_OPERATION, value: 'OT11' },
            { path: 'work.transactions[transactions-1].autretypeOperation', value: 'Prélèvement' },
          ],
        }),
      }),
    );

    const registre = 'personnes.pp[pp-1].activite.numeroIdentification.type';
    fireEvent.click(within(rowOf(registre)).getByRole('combobox', { name: 'type' }));
    fireEvent.click(await screen.findByRole('option', { name: 'RN6 · étranger' }));
    fireEvent.change(
      await within(rowOf(registre)).findByRole('textbox', { name: 'sar:draft.precision.label:nomAutreTypeRegistre' }),
      { target: { value: 'Companies House' } },
    );
    fireEvent.click(within(rowOf(registre)).getByRole('button', { name: 'sar:draft.precision.save' }));
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({
          fields: [
            { path: registre, value: 'RN6' },
            { path: 'personnes.pp[pp-1].activite.nomAutreTypeRegistre', value: 'Companies House' },
          ],
        }),
      }),
    );
  });

  it('adds and removes repeated items, nested ones included, and follows a reference to its item or object', async () => {
    const withLink = written(
      draft,
      {},
      {
        items: { ...draft.items, 'personnes.pp[pp-1].lienAutrePp': ['lienAutrePp-1'] },
      },
    );
    vi.mocked(addSarItemFn).mockResolvedValueOnce({ sar: withLink });
    renderTab({ sar: draft, step: 'draft' });
    await findRow('personnes');
    const person = await screen.findByRole('region', { name: 'Personne physique 1' });
    fireEvent.click(within(person).getByRole('button', { name: 'sar:draft.list.add:lienAutrePp' }));
    await waitFor(() =>
      expect(addSarItemFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, container: 'personnes.pp[pp-1].lienAutrePp' },
      }),
    );

    const link = await screen.findByRole('region', { name: 'lienAutrePp 1' });
    vi.mocked(addSarItemFn).mockResolvedValueOnce({ sar: written(withLink, {}) });
    fireEvent.click(within(link).getByRole('button', { name: 'sar:draft.list.add:typeRelation' }));
    await waitFor(() =>
      expect(addSarItemFn).toHaveBeenLastCalledWith({
        data: {
          sarId: draft.id,
          version: withLink.version,
          container: 'personnes.pp[pp-1].lienAutrePp[lienAutrePp-1].typeRelation',
        },
      }),
    );

    vi.mocked(addSarItemFn).mockResolvedValueOnce({ sar: written(withLink, {}) });
    fireEvent.click(within(person).getByRole('button', { name: 'sar:draft.list.add_value:prenom' }));
    await waitFor(() =>
      expect(addSarItemFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ container: 'personnes.pp[pp-1].etatCivil.prenom' }),
      }),
    );

    vi.mocked(removeSarItemFn).mockResolvedValue({ sar: written(withLink, {}) });
    fireEvent.click(
      within(rowOf('personnes.pp[pp-1].etatCivil.prenom[prenom-1]')).getByRole('button', {
        name: 'sar:draft.list.remove_value:prenom',
      }),
    );
    await waitFor(() =>
      expect(removeSarItemFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ item: 'personnes.pp[pp-1].etatCivil.prenom[prenom-1]' }),
      }),
    );
    fireEvent.click(within(person).getByRole('button', { name: 'sar:draft.list.remove:Personne physique 1' }));
    await waitFor(() =>
      expect(removeSarItemFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ item: 'personnes.pp[pp-1]' }),
      }),
    );
    expect(screen.queryByRole('button', { name: /sar:draft.list.add:Opération$/ })).toBeNull();

    cleanup();
    renderTab({ sar: draft, step: 'draft' });
    const beneficiary = await findRow('work.transactions[transactions-1].beneficiairePersonne');
    fireEvent.click(within(beneficiary).getByRole('button', { name: 'sar:draft.reference.go_to:Personne physique 1' }));
    await waitFor(() => expect(rowOf('personnes.pp[pp-1]').scrollIntoView).toHaveBeenCalled());
    expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(rowOf('personnes.pp[pp-1]'));

    fireEvent.click(
      within(beneficiary).getByRole('button', { name: 'sar:draft.reference.preview:Personne physique 1' }),
    );
    await waitFor(() =>
      expect(getObjectDetailsFn).toHaveBeenCalledWith(
        expect.objectContaining({ data: { objectType: 'clients', objectId: 'cl-42' } }),
      ),
    );

    fireEvent.keyDown(await screen.findByRole('dialog'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    rowOf('operations');
    const operation = screen.getByRole('region', { name: 'Opération 1' });
    expect(
      within(rowOf('operations.operation[operation-1].montantTotal')).getByText('sar:draft.computed.hint'),
    ).toBeTruthy();
    fireEvent.click(
      within(operation).getByRole('button', { name: 'sar:draft.reference.go_to:Transactions retenues 2' }),
    );
    await waitFor(() =>
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(
        rowOf('work.transactions[transactions-2]'),
      ),
    );
  });

  it('links an issue on an empty computed value to the items it is computed from', async () => {
    const path = 'operations.operation[operation-1].paysOrigineFonds';
    const { [path]: _removed, ...values } = draft.values;
    const missingCountry: Sar = {
      ...draft,
      values,
      issues: [
        ...draft.issues,
        { path, code: 'required', message: 'The country of origin is required.', severity: 'blocking', params: {} },
      ],
    };
    renderTab({ sar: missingCountry, step: 'draft' });
    await findRow('operations');
    const country = rowOf(path);
    expect(within(country).getByText('sar:draft.issue.edit_in')).toBeTruthy();
    expect(
      within(country).getByRole('button', { name: 'sar:draft.reference.go_to:Transactions retenues 1' }),
    ).toBeTruthy();
    fireEvent.click(within(country).getByRole('button', { name: 'sar:draft.reference.go_to:Transactions retenues 2' }));
    await waitFor(() =>
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(
        rowOf('work.transactions[transactions-2]'),
      ),
    );
  });

  it('keeps the draft read-only while a job runs', async () => {
    vi.mocked(getSarJobFn).mockResolvedValue(adaptSarJob(jobRunningDto as SarJobDto));
    renderTab({ sar: generating, step: 'draft' });
    expect(await screen.findByText('sar:draft.read_only')).toBeTruthy();
    const lieu = within(await findRow(LIEU_NAISSANCE)).getByRole<HTMLInputElement>('textbox');
    expect(lieu.disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'sar:draft.value.accept' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'sar:draft.value.reject' })).toBeNull();
    expect(screen.queryByRole('button', { name: /sar:draft.list.add/ })).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('filters the values to review, counts them per section, and finds a field the filter hides', async () => {
    renderTab({ sar: draft, step: 'draft' });
    await findRow('personnes');
    const persons = await screen.findByRole('region', { name: 'Personnes' });
    expect(within(persons).getAllByText('sar:draft.section.to_review:8')).toHaveLength(1);
    expect(screen.getByText('sar:draft.section.to_review:3')).toBeTruthy();

    fireEvent.click(screen.getByRole('switch', { name: 'sar:draft.to_review_filter' }));
    await waitFor(() => expect(document.getElementById(`sar-node-${NOM_NAISSANCE}`)).toBeNull());
    expect(document.getElementById('sar-node-declarant.coordonnees.nom')).toBeNull();
    const kept = within(persons)
      .getAllByRole('group')
      .map((row) => row.id.replace('sar-node-', ''));
    expect(kept).toEqual([
      'personnes.pp[pp-1].implication',
      'personnes.pp[pp-1].etatCivil.prenom[prenom-1]',
      'personnes.pp[pp-1].etatCivil.sexe',
      DATE_NAISSANCE,
      LIEU_NAISSANCE,
      'personnes.pp[pp-1].etatCivil.nationalite',
      'personnes.pp[pp-1].referencesFinancieres.referenceFinanciereIban[referenceFinanciereIban-1].lien',
      'personnes.pp[pp-1].referencesFinancieres.referenceFinanciereIban[referenceFinanciereIban-1].iban',
    ]);
    expect(within(persons).getByText(/La nationalité de Paul Martin/)).toBeTruthy();

    fireEvent.change(screen.getByRole('searchbox', { name: 'sar:draft.find.label' }), {
      target: { value: 'nomNaiss' },
    });
    const results = screen.getByRole('list', { name: 'sar:draft.find.results' });
    fireEvent.click(within(results).getByRole('button', { name: /nomNaissance/ }));
    await waitFor(() =>
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(rowOf(NOM_NAISSANCE)),
    );
    expect(screen.getByRole('switch', { name: 'sar:draft.to_review_filter' }).getAttribute('aria-checked')).toBe(
      'false',
    );
  });
});

const BLOCKING_QUESTION = '5a700000-0000-4000-8000-000000000099';
const REVIEW_JOB_ID = '5a700000-0000-4000-8000-000000000101';
const REVIEW_FINDING_ID = '5a700000-0000-4000-8000-000000000102';
const EXPORT_OLD_ID = '5a700000-0000-4000-8000-000000000201';
const EXPORT_NEW_ID = '5a700000-0000-4000-8000-000000000202';

const sampleCaseDetail: CaseDetail = {
  id: fresh.caseId,
  type: 'decision',
  createdAt: '2026-11-10T09:00:00Z',
  decisionsCount: 1,
  name: 'Case Paul Martin',
  status: 'investigating',
  inboxId: 'inbox-1',
  contributors: [],
  outcome: 'unset',
  tags: [],
  decisions: [
    {
      id: 'dec-1',
      createdAt: '2026-11-10T09:00:00Z',
      triggerObject: { object_id: 'tx-1001', amount: 9800 },
      triggerObjectType: 'transactions',
      outcome: 'review',
      pivotValues: [{ value: 'cl-42' }],
      scenario: { id: 'sc-1', name: 'High-value transfer', scenarioIterationId: 'sci-1', version: 1 },
      score: 80,
    },
  ],
  continuousScreenings: [],
  events: [
    {
      id: 'ev-1',
      caseId: fresh.caseId,
      createdAt: '2026-11-11T10:30:00Z',
      eventType: 'comment_added',
      userId: 'user-1',
      comment: 'Customer confirmed no invoice for incoming transfer.',
    },
  ],
  files: [
    {
      id: 'file-1',
      caseId: fresh.caseId,
      fileName: 'bank-statement.pdf',
      createdAt: '2026-11-11T11:00:00Z',
    },
  ],
  entities: [{ tableName: 'clients', objectId: 'cl-42', data: { first_name: 'Paul', last_name: 'Martin' } }],
};

const sampleCaseClients: CaseClient[] = [
  {
    kind: 'entity',
    key: 'clients:cl-42',
    tableName: 'clients',
    objectId: 'cl-42',
    isIngested: true,
    object: { data: { first_name: 'Paul', last_name: 'Martin' } },
    entity: { tableName: 'clients', objectId: 'cl-42', data: { first_name: 'Paul', last_name: 'Martin' } },
  },
];

describe('Side panel, Questions, Re-check, and Review & file', () => {
  it('toggles the side panel, switches between Questions and Case tabs, links Questions to fields, and supports choose, answer, dismiss, and refused dismissal', async () => {
    const blockingQuestion: SarQuestion = {
      id: BLOCKING_QUESTION,
      kind: 'question',
      status: 'open',
      blocking: true,
      severity: 'blocking',
      paths: [LIEU_NAISSANCE],
      text: 'Confirm the place of birth before export.',
      options: [{ label: 'Lyon' }, { label: 'Paris' }],
    };
    const optionalQuestion: SarQuestion = {
      id: NATIONALITY_QUESTION,
      kind: 'question',
      status: 'open',
      blocking: false,
      severity: 'warning',
      paths: ['personnes.pp[pp-1].etatCivil.nationalite'],
      text: "La nationalité de Paul Martin n'apparaît pas dans les données. Laquelle déclarer ?",
      options: [{ label: 'Française' }, { label: 'Inconnue' }],
    };
    const closedQuestion: SarQuestion = {
      id: '5a700000-0000-4000-8000-000000000077',
      kind: 'question',
      status: 'resolved',
      blocking: false,
      severity: null,
      paths: [],
      text: 'Already resolved question',
      options: [],
    };
    const contextNoteQuestion: SarQuestion = {
      id: '5a700000-0000-4000-8000-000000000088',
      kind: 'question',
      status: 'open',
      blocking: false,
      severity: 'warning',
      paths: [],
      text: 'operation line not created: transactions/txn_009025 for Paul Martin (cl-42) on acc-7',
      options: [],
    };
    const beneficiaryQuestion: SarQuestion = {
      id: '5a700000-0000-4000-8000-00000000009a',
      kind: 'review_finding',
      status: 'open',
      blocking: false,
      severity: 'important',
      paths: ['work.transactions[tx-1].beneficiairePersonne', 'work.transactions[tx-1].beneficiaireLibre'],
      text: 'Confirm the beneficiary of the card debit.',
      options: [],
    };
    vi.mocked(listSarQuestionsFn).mockResolvedValue([
      blockingQuestion,
      optionalQuestion,
      contextNoteQuestion,
      beneficiaryQuestion,
      closedQuestion,
    ]);

    // Include a secondary source (`acc-7` on `pp-1`) to prove object links match only the primary owner (`sources[0]`).
    const draftWithSecondarySource: Sar = {
      ...draft,
      itemSources: {
        ...draft.itemSources,
        'personnes.pp[pp-1]': [
          ...(draft.itemSources['personnes.pp[pp-1]'] ?? []),
          { table: 'accounts', objectId: 'acc-7' },
        ],
      },
    };
    renderTab({
      sar: draftWithSecondarySource,
      step: 'draft',
      caseDetail: sampleCaseDetail,
      caseClients: sampleCaseClients,
    });
    const panel = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    // `@container/sar` must sit on an ancestor of the grid so the grid itself can match `@min-[1080px]/sar`.
    const grid = panel.parentElement!;
    expect(grid.className).toContain('@min-[1080px]/sar:grid-cols-[minmax(0,1fr)_400px]');
    expect(grid.className).not.toContain('@container/sar');
    expect(grid.parentElement!.className).toContain('@container/sar');
    expect(await within(panel).findByText(blockingQuestion.text)).toBeTruthy();
    expect(within(panel).getByText(optionalQuestion.text)).toBeTruthy();
    expect(within(panel).queryByText('Already resolved question')).toBeNull();

    // Switch to Case tab and verify case facts appear without leaving the SAR.
    fireEvent.click(within(panel).getByRole('tab', { name: 'sar:panel.tabs.case' }));
    expect(await within(panel).findByText('Case Paul Martin')).toBeTruthy();
    expect(within(panel).getByText('High-value transfer')).toBeTruthy();
    expect(within(panel).getByText('Customer confirmed no invoice for incoming transfer.')).toBeTruthy();
    expect(within(panel).getByText('bank-statement.pdf')).toBeTruthy();

    // Toggle side panel closed, then open again.
    fireEvent.click(screen.getByRole('button', { name: 'sar:panel.hide' }));
    expect(screen.queryByRole('complementary', { name: 'sar:panel.label' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /sar:panel\.show/ }));
    const reopened = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    fireEvent.click(within(reopened).getByRole('tab', { name: /sar:panel\.tabs\.questions/ }));

    // A Question with no paths hides the free-text input and links both table/id and bare known object IDs.
    const contextCard = within(reopened).getByRole('article', { name: contextNoteQuestion.text });
    expect(within(contextCard).queryByRole('textbox', { name: 'sar:panel.questions.answer_input' })).toBeNull();
    fireEvent.click(
      within(contextCard).getByRole('button', { name: 'sar:inputs.table.go_to:transactions,txn_009025' }),
    );
    expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'inputs', table: 'transactions', object: 'txn_009025' });
    fireEvent.click(within(contextCard).getByRole('button', { name: 'sar:inputs.table.go_to:clients,cl-42' }));
    await waitFor(() =>
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(rowOf('personnes.pp[pp-1]')),
    );
    fireEvent.click(within(contextCard).getByRole('button', { name: 'sar:inputs.table.go_to:accounts,acc-7' }));
    await waitFor(() =>
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(
        rowOf('personnes.pp[pp-1].referencesFinancieres.referenceFinanciereIban[referenceFinanciereIban-1]'),
      ),
    );

    // A Question links to its field and jumps to it in Draft & edit.
    const blockingCard = await within(reopened).findByRole('article', { name: blockingQuestion.text });
    fireEvent.click(
      within(blockingCard).getByRole('button', { name: 'sar:panel.questions.go_to_field:lieuNaissance' }),
    );
    await waitFor(() =>
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(rowOf(LIEU_NAISSANCE)),
    );

    // Dismissing a blocking Question is refused with a message.
    vi.mocked(dismissSarQuestionFn).mockResolvedValueOnce({ error: 'sar_question_blocking', issues: [] });
    fireEvent.click(within(blockingCard).getByRole('button', { name: 'sar:panel.questions.dismiss' }));
    await waitFor(() => expect(dismissSarQuestionFn).toHaveBeenCalledWith({ data: { questionId: BLOCKING_QUESTION } }));
    expect((await within(blockingCard).findByRole('alert')).textContent).toBe(
      'sar:panel.questions.dismiss_blocking_refused',
    );

    // A multi-field question uses the typed field input (ref select for ref fields, text input after switching to a string field).
    const beneficiaryCard = within(reopened).getByRole('article', { name: beneficiaryQuestion.text });
    expect(within(beneficiaryCard).queryByRole('textbox', { name: 'sar:panel.questions.answer_input' })).toBeNull();
    expect(within(beneficiaryCard).getByRole('combobox', { name: 'sar:panel.questions.answer_input' })).toBeTruthy();
    fireEvent.change(within(beneficiaryCard).getByRole('combobox', { name: 'sar:panel.questions.fields' }), {
      target: { value: 'work.transactions[tx-1].beneficiaireLibre' },
    });
    expect(within(beneficiaryCard).getByRole('textbox', { name: 'sar:panel.questions.answer_input' })).toBeTruthy();

    // Typing a free-text answer updates the SAR and refreshes the field on the main page.
    const afterAnswer = written(draft, { [LIEU_NAISSANCE]: { value: 'Marseille', origin: 'manual' } });
    vi.mocked(answerSarQuestionFn).mockResolvedValueOnce({ sar: afterAnswer });
    vi.mocked(listSarQuestionsFn).mockResolvedValue([optionalQuestion]);
    fireEvent.change(within(blockingCard).getByRole('textbox', { name: 'sar:panel.questions.answer_input' }), {
      target: { value: 'Marseille' },
    });
    fireEvent.click(within(blockingCard).getByRole('button', { name: 'sar:panel.questions.answer_submit' }));
    await waitFor(() =>
      expect(answerSarQuestionFn).toHaveBeenCalledWith({
        data: { questionId: BLOCKING_QUESTION, version: draft.version, value: 'Marseille', path: LIEU_NAISSANCE },
      }),
    );
    await waitFor(() => expect(within(reopened).queryByRole('article', { name: blockingQuestion.text })).toBeNull());
    expect((within(rowOf(LIEU_NAISSANCE)).getByRole('textbox') as HTMLInputElement).value).toBe('Marseille');

    // Choosing a ready-made option updates the SAR and refreshes the main page; non-scalar targets hide free-text input.
    const optionalCard = within(reopened).getByRole('article', { name: optionalQuestion.text });
    expect(within(optionalCard).queryByRole('textbox', { name: 'sar:panel.questions.answer_input' })).toBeNull();
    const afterChoose = written(
      afterAnswer,
      { 'personnes.pp[pp-1].etatCivil.nationalite[nat-1]': { value: 'FR', origin: 'manual' } },
      {
        items: { ...afterAnswer.items, 'personnes.pp[pp-1].etatCivil.nationalite': ['nat-1'] },
        todos: [],
      },
    );
    vi.mocked(chooseSarQuestionOptionFn).mockResolvedValueOnce({ sar: afterChoose });
    vi.mocked(listSarQuestionsFn).mockResolvedValue([optionalQuestion]);
    const optionButton = within(optionalCard).getByRole('button', { name: 'Française' });
    expect(optionButton.getAttribute('title')).toBe('Française');
    fireEvent.click(optionButton);
    await waitFor(() =>
      expect(chooseSarQuestionOptionFn).toHaveBeenCalledWith({
        data: { questionId: NATIONALITY_QUESTION, version: afterAnswer.version, optionIndex: 0 },
      }),
    );
    await waitFor(() =>
      expect(
        within(rowOf('personnes.pp[pp-1].etatCivil.nationalite')).getByRole('combobox', { name: 'nationalite' })
          .textContent,
      ).toContain('FR'),
    );

    // Dismissing a non-blocking Question removes it after refetch.
    vi.mocked(dismissSarQuestionFn).mockResolvedValueOnce({ dismissed: true });
    vi.mocked(getSarFn).mockResolvedValue(afterChoose);
    vi.mocked(listSarQuestionsFn).mockResolvedValue([]);
    fireEvent.click(within(optionalCard).getByRole('button', { name: 'sar:panel.questions.dismiss' }));
    await waitFor(() =>
      expect(dismissSarQuestionFn).toHaveBeenLastCalledWith({ data: { questionId: NATIONALITY_QUESTION } }),
    );
    expect(await within(reopened).findByText('sar:panel.questions.empty')).toBeTruthy();
  });

  it('runs an optional Re-check job, shows its progress, and surfaces its findings as Questions', async () => {
    const runningReviewJob = adaptSarJob({
      ...(jobRunningDto as SarJobDto),
      id: REVIEW_JOB_ID,
      kind: 'review',
      status: 'running',
      done: 1,
      total: 3,
    });
    const doneReviewJob = adaptSarJob({
      ...(jobRunningDto as SarJobDto),
      id: REVIEW_JOB_ID,
      kind: 'review',
      status: 'done',
      done: 3,
      total: 3,
    });
    const findingQuestion: SarQuestion = {
      id: REVIEW_FINDING_ID,
      kind: 'review_finding',
      status: 'open',
      blocking: false,
      severity: 'important',
      paths: [LIEU_NAISSANCE],
      text: 'The place of birth does not match the identity document.',
      options: [{ label: 'Keep Lyon' }],
    };

    vi.setSystemTime(new Date(runningReviewJob.updatedAt));
    vi.mocked(listSarQuestionsFn).mockResolvedValue([]);
    vi.mocked(startSarReviewCheckFn).mockResolvedValueOnce({ job: runningReviewJob });
    vi.mocked(getSarJobFn).mockResolvedValue(doneReviewJob);

    renderTab({ sar: draft, step: 'draft' });
    const recheckButton = await screen.findByRole('button', { name: 'sar:recheck.button' });

    vi.mocked(getSarFn)
      .mockResolvedValueOnce({ ...draft, activeJobId: REVIEW_JOB_ID })
      .mockResolvedValue({ ...draft, version: draft.version + 1, activeJobId: null });
    fireEvent.click(recheckButton);

    await waitFor(() => expect(startSarReviewCheckFn).toHaveBeenCalledWith({ data: { sarId: draft.id } }));
    expect(await screen.findByText('sar:recheck.running')).toBeTruthy();
    expect(screen.getByText('sar:generation.progress:1,3')).toBeTruthy();

    vi.mocked(listSarQuestionsFn).mockResolvedValue([findingQuestion]);
    const panel = screen.getByRole('complementary', { name: 'sar:panel.label' });
    expect(await within(panel).findByText(findingQuestion.text, {}, { timeout: 3500 })).toBeTruthy();
    expect(within(panel).getByText('sar:panel.questions.review_finding')).toBeTruthy();
  });

  it('shows Generation stopped grouped by section with long messages collapsed and working Fix links on a blocked export', async () => {
    const longMessage =
      'This blocking validation message explains in extensive detail why the correspondance bancaire indication is strictly required for this profession and must be completed before generating the TRACFIN file.';
    const blockingQuestion: SarQuestion = {
      id: BLOCKING_QUESTION,
      kind: 'question',
      status: 'open',
      blocking: true,
      severity: 'blocking',
      paths: [LIEU_NAISSANCE],
      text: 'Which place of birth should be reported?',
      options: [{ label: 'Lyon' }],
    };
    const sarWithLongIssue: Sar = {
      ...draft,
      issues: [
        {
          path: 'context.information.correspondanceBancaire',
          code: 'rule:banque_correspondance_requise',
          message: longMessage,
          severity: 'blocking',
          params: {},
        },
        {
          path: 'personnes.pp[pp-1].implication',
          code: 'required',
          message: 'implication is required',
          severity: 'blocking',
          params: {},
        },
      ],
    };
    vi.mocked(listSarQuestionsFn).mockResolvedValue([blockingQuestion]);
    vi.mocked(createSarExportFn).mockResolvedValueOnce({
      error: 'sar_export_blocked',
      issues: sarWithLongIssue.issues,
    });

    renderTab({ sar: sarWithLongIssue, step: 'draft' });
    // Hide the side panel first so we also prove Fix on a Question reopens it.
    fireEvent.click(await screen.findByRole('button', { name: 'sar:panel.hide' }));
    expect(screen.queryByRole('complementary', { name: 'sar:panel.label' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'sar:export.generate' }));
    await waitFor(() =>
      expect(createSarExportFn).toHaveBeenCalledWith({ data: { sarId: draft.id, version: draft.version } }),
    );

    const card = await screen.findByRole('alert', { name: 'sar:export.blocked.title' });
    // Grouped by section: Contexte et périmètre de la déclaration and Personnes.
    expect(within(card).getByRole('heading', { name: 'Contexte et périmètre de la déclaration' })).toBeTruthy();
    expect(within(card).getByRole('heading', { name: 'Personnes' })).toBeTruthy();

    // Long message is collapsed until expanded.
    expect(within(card).queryByText(longMessage)).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'sar:export.blocked.show_more' }));
    expect(within(card).getByText(longMessage)).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'sar:export.blocked.show_less' })).toBeTruthy();

    // Fix link on a blocking issue lands on its field (expanding its section).
    const personsGroup = within(card).getByRole('heading', { name: 'Personnes' }).closest('div')!.parentElement!;
    const fixButtons = within(personsGroup).getAllByRole('button', { name: 'sar:export.blocked.fix' });
    fireEvent.click(fixButtons[0]!);
    await waitFor(() =>
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(
        rowOf('personnes.pp[pp-1].implication'),
      ),
    );

    // Fix link on a blocking Question reopens the side panel and focuses the Question.
    fireEvent.click(fixButtons[1]!);
    const panel = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    const questionCard = await within(panel).findByRole('article', { name: blockingQuestion.text });
    await waitFor(() => expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(questionCard));
  });

  it('opens Review & file with the XML view, streaming download link, and dated export list after a successful export', async () => {
    const olderExport: SarExport = {
      id: EXPORT_OLD_ID,
      sarId: draft.id,
      version: 2,
      createdAt: '2026-11-15T08:00:00Z',
    };
    const latestExport: SarExport = {
      id: EXPORT_NEW_ID,
      sarId: draft.id,
      version: draft.version,
      createdAt: '2026-11-16T14:30:00Z',
    };
    const latestXml = '<declaration><id>latest</id></declaration>';
    const olderXml = '<declaration><id>older</id></declaration>';

    vi.mocked(createSarExportFn).mockResolvedValueOnce({ export: latestExport });
    vi.mocked(listSarExportsFn).mockResolvedValue([olderExport, latestExport]);
    vi.mocked(getSarExportContentFn).mockImplementation(async ({ data }) =>
      data.exportId === EXPORT_NEW_ID ? latestXml : olderXml,
    );

    renderTab({ sar: draft, step: 'draft' });
    const generateReport = await screen.findByRole('button', { name: 'sar:export.generate' });
    vi.mocked(getSarFn).mockResolvedValue({ ...draft, exportsCount: 2, lastExportAt: latestExport.createdAt });
    fireEvent.click(generateReport);

    await waitFor(() => expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'review' }));
    const xmlView = await screen.findByLabelText('sar:review.xml_view');
    expect(xmlView.textContent).toBe(latestXml);

    // Download link in the XML view points to the streaming download proxy.
    const xmlSection = screen.getByRole('region', { name: 'sar:review.xml_section' });
    const downloadLink = within(xmlSection).getByRole('link', { name: 'sar:review.download' });
    expect(downloadLink.getAttribute('href')).toBe(`/ressources/sar/export/${draft.id}/${EXPORT_NEW_ID}`);

    // Previous exports list shows each export's formatted date and lets the analyst inspect older exports.
    const exportsSection = screen.getByRole('region', { name: 'sar:review.exports.title' });
    const exportItems = within(exportsSection).getAllByRole('listitem');
    expect(exportItems).toHaveLength(2);
    expect(exportItems[0]!.textContent).toContain('Nov 16, 2026');
    expect(exportItems[1]!.textContent).toContain('Nov 15, 2026');

    fireEvent.click(within(exportItems[1]!).getByRole('button'));
    await waitFor(() => expect(screen.getByLabelText('sar:review.xml_view').textContent).toBe(olderXml));

    // Going back to Draft & edit works.
    fireEvent.click(screen.getByRole('button', { name: 'sar:review.back' }));
    expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'draft' });
  });

  it('shows Case Agent states across the flow: Inputs ready (A6), live drafting (A7), confidence briefing (A8), field focus (A9), guided questions + Undo (A3/A4), issues triage (A10b), and Before you send (A11)', async () => {
    // A6 · Inputs ready card on Step 1 when opening the side panel.
    renderTab({ sar: fresh, step: 'inputs' });
    fireEvent.click(await screen.findByRole('button', { name: /sar:panel\.show/ }));
    const inputsPanel = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    expect(await within(inputsPanel).findByText('sar:panel.agent.inputs.ready')).toBeTruthy();
    expect(within(inputsPanel).getByText('sar:panel.agent.inputs.prefill_placeholder')).toBeTruthy();
    cleanup();

    // A7 · Live task checklist in the side panel while a generation job runs.
    vi.mocked(getSarJobFn).mockResolvedValue(adaptSarJob(jobRunningDto as SarJobDto));
    renderTab({ sar: generating, step: 'draft' });
    const workingPanel = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    expect(await within(workingPanel).findByText('sar:panel.agent.working.title')).toBeTruthy();
    cleanup();

    // A8, A9, A3/A4, A10b on Draft & edit.
    const highPaths = Object.entries(draft.values)
      .filter(
        ([, value]) => value.origin === 'llm' && !value.reviewed && value.value !== '' && value.confidence === 'high',
      )
      .map(([path]) => path);
    const lowPath = Object.entries(draft.values).find(
      ([, value]) => value.origin === 'llm' && !value.reviewed && value.value !== '' && value.confidence === 'low',
    )?.[0];
    const q1: SarQuestion = {
      id: BLOCKING_QUESTION,
      kind: 'question',
      status: 'open',
      blocking: true,
      severity: 'blocking',
      paths: [LIEU_NAISSANCE],
      text: 'Confirm place of birth.',
      options: [],
    };
    const q2: SarQuestion = {
      id: NATIONALITY_QUESTION,
      kind: 'question',
      status: 'open',
      blocking: false,
      severity: 'warning',
      paths: [],
      text: 'Optional check.',
      options: [],
    };
    vi.mocked(listSarQuestionsFn).mockResolvedValue([q2, q1]);
    renderTab({ sar: draft, step: 'draft' });
    const panel = await screen.findByRole('complementary', { name: 'sar:panel.label' });

    // A8 · Accept only high-confidence Case Agent values.
    expect(await within(panel).findByText('sar:panel.agent.briefing.title')).toBeTruthy();
    vi.mocked(markSarReviewedFn).mockResolvedValueOnce({ sar: { ...draft, version: draft.version + 1 } });
    fireEvent.click(
      within(panel).getByRole('button', { name: `sar:panel.agent.briefing.accept_high:${highPaths.length}` }),
    );
    await waitFor(() =>
      expect(markSarReviewedFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, paths: highPaths },
      }),
    );

    // A9 · Focusing a field in Draft & edit surfaces its reasoning & alternatives placeholder.
    if (lowPath) {
      fireEvent.click(within(panel).getByRole('button', { name: /sar:panel\.agent\.briefing\.review_low/ }));
      fireEvent.focus(rowOf(lowPath).querySelector<HTMLElement>('input, button')!);
      expect(await within(panel).findByText('sar:panel.agent.focus.alternatives_placeholder')).toBeTruthy();
    }

    // A3 · Guided mode pins blocking first (1 of 2), supports Skip for now, and A4 offers Undo after answering.
    fireEvent.click(within(panel).getByRole('button', { name: 'sar:panel.agent.guided.start:2' }));
    expect(within(panel).getByText('sar:panel.agent.guided.next_up:1,2')).toBeTruthy();
    expect(within(panel).getByRole('article', { name: q1.text })).toBeTruthy();
    expect(within(panel).queryByRole('article', { name: q2.text })).toBeNull();
    fireEvent.click(within(panel).getByRole('button', { name: 'sar:panel.agent.guided.skip' }));
    expect(within(panel).getByRole('article', { name: q2.text })).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: 'sar:panel.agent.guided.skip' }));

    const afterAnswer = written(draft, { [LIEU_NAISSANCE]: { value: 'Nice', origin: 'manual' } });
    vi.mocked(answerSarQuestionFn).mockResolvedValueOnce({ sar: afterAnswer });
    vi.mocked(listSarQuestionsFn).mockResolvedValue([q2]);
    fireEvent.change(within(panel).getByRole('textbox', { name: 'sar:panel.questions.answer_input' }), {
      target: { value: 'Nice' },
    });
    fireEvent.click(within(panel).getByRole('button', { name: 'sar:panel.questions.answer_submit' }));
    const undoButton = await within(panel).findByRole('button', { name: 'sar:draft.value.undo' });
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({
      sar: written(afterAnswer, {
        [LIEU_NAISSANCE]: { value: draft.values[LIEU_NAISSANCE]?.value ?? '', origin: 'manual' },
      }),
    });
    fireEvent.click(undoButton);
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenCalledWith({
        data: {
          sarId: draft.id,
          version: afterAnswer.version,
          fields: [{ path: LIEU_NAISSANCE, value: draft.values[LIEU_NAISSANCE]?.value ?? '' }],
        },
      }),
    );

    // A10b · Issues triage filters Blocking vs Warnings.
    expect(within(panel).getByText('sar:panel.agent.issues.title')).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: /sar:panel\.agent\.issues\.warnings/ }));
    expect(
      within(panel)
        .getByRole('button', { name: /sar:panel\.agent\.issues\.warnings/ })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    cleanup();

    // A11 · Before you send card on Step 3 (Review & file).
    vi.mocked(listSarExportsFn).mockResolvedValue([
      { id: EXPORT_NEW_ID, sarId: draft.id, version: draft.version, createdAt: '2026-11-16T14:30:00Z' },
    ]);
    vi.mocked(getSarExportContentFn).mockResolvedValue('<declaration/>');
    renderTab({ sar: { ...draft, exportsCount: 1, issues: [] }, step: 'review' });
    const reviewPanel = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    expect(await within(reviewPanel).findByText('sar:panel.agent.before_send.title')).toBeTruthy();
    expect(within(reviewPanel).getByText('sar:panel.agent.before_send.valid')).toBeTruthy();
    expect(
      within(reviewPanel)
        .getByRole('button', { name: 'sar:panel.agent.before_send.send_review' })
        .hasAttribute('disabled'),
    ).toBe(true);
  });
});

describe('Keyboard shortcuts', () => {
  // The library reads Mod as Command on a Mac and Control elsewhere, from the same navigator.
  const mod = /mac/i.test(`${navigator.platform} ${navigator.userAgent}`) ? { metaKey: true } : { ctrlKey: true };
  type Modifiers = { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean };
  function press(key: string, code: string, modifiers: Modifiers = {}, target?: Element | Document) {
    const at = target ?? document.activeElement ?? document;
    fireEvent.keyDown(at, { key, code, ...modifiers });
    fireEvent.keyUp(at, { key, code, ...modifiers });
  }
  function focusOn(element: HTMLElement) {
    act(() => element.focus());
  }
  function activeField() {
    return document.querySelector<HTMLElement>('[data-sar-field][aria-current="true"]');
  }
  function toReviewSwitch() {
    return screen.getByRole('switch', { name: 'sar:draft.to_review_filter' });
  }
  function sidePanel() {
    return screen.queryByRole('complementary', { name: 'sar:panel.label' });
  }
  async function renderDraft() {
    renderTab({ sar: draft, step: 'draft' });
    await screen.findByRole('switch', { name: 'sar:draft.to_review_filter' });
  }

  it('moves through fields with J/K and the arrows and through sections with Shift+J/K, toggles "To review" with T, and finds a field with /', async () => {
    await renderDraft();
    expect(activeField()).toBeNull();
    press('j', 'KeyJ');
    await waitFor(() => expect(activeField()?.id).toBe('sar-node-organisme.profession'));
    expect(document.activeElement).toBe(activeField());
    press('k', 'KeyK');
    expect(activeField()?.id).toBe('sar-node-organisme.profession');
    press('j', 'KeyJ');
    await waitFor(() => expect(activeField()?.id).toBe('sar-node-organisme.libelle'));
    press('ArrowDown', 'ArrowDown');
    await waitFor(() => expect(activeField()?.id).toBe('sar-node-organisme.numIdPro'));
    press('ArrowUp', 'ArrowUp');
    await waitFor(() => expect(activeField()?.id).toBe('sar-node-organisme.libelle'));
    press('J', 'KeyJ', { shiftKey: true });
    await waitFor(() => expect(activeField()?.id).toBe('sar-node-declarant.declarant_teleDS'));
    expect(document.activeElement).toBe(activeField());
    press('K', 'KeyK', { shiftKey: true });
    await waitFor(() => expect(activeField()?.id).toBe('sar-node-organisme.profession'));
    press('ت', 'KeyJ');
    await waitFor(() => expect(activeField()?.id).toBe('sar-node-organisme.libelle'));

    press('t', 'KeyT');
    expect(toReviewSwitch().getAttribute('aria-checked')).toBe('true');
    press('t', 'KeyT');
    expect(toReviewSwitch().getAttribute('aria-checked')).toBe('false');
    const find = screen.getByRole<HTMLInputElement>('searchbox', { name: 'sar:draft.find.label' });
    // French Mac layouts type + on the US / key.
    press('+', 'Slash');
    expect(document.activeElement).not.toBe(find);
    press('/', 'Period', { shiftKey: true });
    expect(document.activeElement).toBe(find);
    expect(find.value).toBe('');
  });

  it('accepts with Enter, rejects with R, undoes with U and edits with E on the active field', async () => {
    await renderDraft();
    vi.mocked(markSarReviewedFn).mockResolvedValueOnce({
      sar: written(draft, { [LIEU_NAISSANCE]: { reviewed: true } }),
    });
    focusOn(await findRow(LIEU_NAISSANCE));
    expect(activeField()?.id).toBe(`sar-node-${LIEU_NAISSANCE}`);
    press('Enter', 'Enter');
    await waitFor(() =>
      expect(markSarReviewedFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, paths: [LIEU_NAISSANCE] },
      }),
    );
    expect(await within(rowOf(LIEU_NAISSANCE)).findByText('sar:draft.status.accepted')).toBeTruthy();

    const accepted = written(draft, { [LIEU_NAISSANCE]: { reviewed: true } });
    const rejected = written(accepted, { [DATE_NAISSANCE]: { value: '', cleared: true } });
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar: rejected });
    focusOn(rowOf(DATE_NAISSANCE));
    press('r', 'KeyR');
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: { sarId: draft.id, version: accepted.version, fields: [{ path: DATE_NAISSANCE, value: '' }] },
      }),
    );
    expect(await within(rowOf(DATE_NAISSANCE)).findByText('sar:draft.status.cleared')).toBeTruthy();

    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({
      sar: written(rejected, { [DATE_NAISSANCE]: { value: '1980-04-01', cleared: false } }),
    });
    press('u', 'KeyU');
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: { sarId: draft.id, version: rejected.version, fields: [{ path: DATE_NAISSANCE, value: '1980-04-01' }] },
      }),
    );

    press('e', 'KeyE');
    const dateInput = within(rowOf(DATE_NAISSANCE)).getByRole<HTMLInputElement>('textbox');
    expect(document.activeElement).toBe(dateInput);
    expect(dateInput.value).not.toContain('e');
    press('Escape', 'Escape');
    expect(document.activeElement).toBe(rowOf(DATE_NAISSANCE));
    expect(sidePanel()).not.toBeNull();
    press('Escape', 'Escape');
    await waitFor(() => expect(sidePanel()).toBeNull());
  });

  it('selects a field with X and a section with A, accepts the selection with Enter, and clears it with Shift+A', async () => {
    await renderDraft();
    focusOn(await findRow(LIEU_NAISSANCE));
    press('x', 'KeyX');
    expect(await within(rowOf(LIEU_NAISSANCE)).findByText('sar:draft.selection.selected')).toBeTruthy();
    expect(screen.getByText('sar:draft.selection.count:1')).toBeTruthy();
    press('x', 'KeyX');
    await waitFor(() => expect(screen.queryByText('sar:draft.selection.count:1')).toBeNull());

    // AZERTY has A at the US Q.
    press('q', 'KeyA');
    expect(screen.queryByText(/^sar:draft.selection.count/)).toBeNull();
    press('a', 'KeyQ');
    const sectionFields = [
      'personnes.pp[pp-1].etatCivil.prenom[prenom-1]',
      'personnes.pp[pp-1].etatCivil.sexe',
      DATE_NAISSANCE,
      LIEU_NAISSANCE,
      'personnes.pp[pp-1].referencesFinancieres.referenceFinanciereIban[referenceFinanciereIban-1].lien',
      'personnes.pp[pp-1].referencesFinancieres.referenceFinanciereIban[referenceFinanciereIban-1].iban',
    ];
    expect(await screen.findByText(`sar:draft.selection.count:${sectionFields.length}`)).toBeTruthy();
    press('A', 'KeyA', { shiftKey: true });
    await waitFor(() => expect(screen.queryByText(/^sar:draft.selection.count/)).toBeNull());

    press('a', 'KeyA');
    await screen.findByText(`sar:draft.selection.count:${sectionFields.length}`);
    vi.mocked(markSarReviewedFn).mockResolvedValueOnce({ sar: draft });
    press('Enter', 'Enter');
    await waitFor(() => expect(markSarReviewedFn).toHaveBeenCalledTimes(1));
    expect(vi.mocked(markSarReviewedFn).mock.lastCall?.[0].data.paths).toEqual(expect.arrayContaining(sectionFields));
    expect(vi.mocked(markSarReviewedFn).mock.lastCall?.[0].data.paths).toHaveLength(sectionFields.length);
    await waitFor(() => expect(screen.queryByText(/^sar:draft.selection.count/)).toBeNull());
  });

  it("picks a Question's answers with 1–9 only while the Question has focus", async () => {
    await renderDraft();
    const question = within(await findRow('personnes.pp[pp-1].etatCivil.nationalite')).getByRole('listitem', {
      name: 'sar:draft.question.label',
    });
    press('2', 'Digit2');
    focusOn(rowOf(LIEU_NAISSANCE));
    press('2', 'Digit2');
    expect(chooseSarQuestionOptionFn).not.toHaveBeenCalled();

    vi.mocked(chooseSarQuestionOptionFn).mockResolvedValueOnce({ sar: written(draft, {}, { todos: [] }) });
    focusOn(within(question).getByRole('button', { name: 'Française' }));
    press('é', 'Digit2');
    await waitFor(() =>
      expect(chooseSarQuestionOptionFn).toHaveBeenCalledWith({
        data: { questionId: NATIONALITY_QUESTION, version: draft.version, optionIndex: 1 },
      }),
    );
  });

  it('runs the primary action with Mod+Enter and goes to the previous step with Mod+ArrowLeft', async () => {
    vi.mocked(generateSarFn).mockReturnValue(new Promise(() => undefined));
    renderTab();
    const generate = await screen.findByRole<HTMLButtonElement>('button', { name: 'sar:inputs.generate' });
    await waitFor(() => expect(generate.disabled).toBe(false));
    press('ArrowLeft', 'ArrowLeft', mod);
    expect(onSearchChange).not.toHaveBeenCalled();
    press('Enter', 'Enter', mod);
    await waitFor(() => expect(generateSarFn).toHaveBeenCalledTimes(1));

    cleanup();
    vi.mocked(createSarExportFn).mockReturnValue(new Promise(() => undefined));
    await renderDraft();
    focusOn(screen.getByRole('button', { name: 'sar:draft.back' }));
    press('Enter', 'Enter', mod);
    await waitFor(() => expect(createSarExportFn).toHaveBeenCalledTimes(1));
    press('ArrowLeft', 'ArrowLeft', mod);
    await waitFor(() => expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'inputs' }));
  });

  it('toggles the side panel with [ and (, opens its Case tab with H, goes to the case with O, and unregisters on unmount', async () => {
    await renderDraft();
    expect(sidePanel()).not.toBeNull();
    press('[', 'BracketLeft');
    await waitFor(() => expect(sidePanel()).toBeNull());
    // French layouts type ( on the 5 key, and a dead ^ at the US [.
    press('(', 'Digit5');
    await waitFor(() => expect(sidePanel()).not.toBeNull());
    press('Dead', 'BracketLeft');
    press('^', 'BracketLeft');
    expect(sidePanel()).not.toBeNull();
    press('(', 'Digit5');
    await waitFor(() => expect(sidePanel()).toBeNull());

    press('h', 'KeyH');
    const panel = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    expect(within(panel).getByRole('tab', { name: 'sar:panel.tabs.case' }).getAttribute('aria-selected')).toBe('true');
    press('o', 'KeyO');
    expect(onGoToCase).toHaveBeenCalledTimes(1);
    cleanup();
    press('o', 'KeyO', {}, document);
    expect(onGoToCase).toHaveBeenCalledTimes(1);
  });

  it.each(['?', '؟'])(
    'lists every key with %s, suspends the others while open, and closes with Escape',
    async (mark) => {
      await renderDraft();
      press(mark, 'Slash', { shiftKey: true });
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText('sar:shortcuts.title')).toBeTruthy();
      for (const group of ['fields', 'review', 'select', 'filter', 'questions', 'steps', 'case', 'other']) {
        expect(within(dialog).getByRole('heading', { name: `sar:shortcuts.groups.${group}` })).toBeTruthy();
      }
      const answers = within(dialog).getByText('sar:shortcuts.pick_answer').parentElement;
      expect([...(answers?.querySelectorAll('kbd') ?? [])].map((kbd) => kbd.textContent)).toEqual(['1', '9']);
      const panelRow = within(dialog).getByText('sar:shortcuts.toggle_panel').parentElement;
      expect([...(panelRow?.querySelectorAll('kbd') ?? [])].map((kbd) => kbd.textContent)).toEqual(['[', '(']);
      expect(within(dialog).queryByText(/go_to_step/)).toBeNull();

      press('j', 'KeyJ');
      press('t', 'KeyT');
      expect(activeField()).toBeNull();
      press('Escape', 'Escape');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(toReviewSwitch().getAttribute('aria-checked')).toBe('false');
      expect(sidePanel()).not.toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /sar:shortcuts\.open/ }));
      expect(await screen.findByRole('dialog')).toBeTruthy();
    },
  );

  it('leaves keys to a focused text field and to open dialogs', async () => {
    await renderDraft();
    const lieu = within(await findRow(LIEU_NAISSANCE)).getByRole('textbox');
    focusOn(lieu);
    for (const [key, code] of [
      ['j', 'KeyJ'],
      ['t', 'KeyT'],
      ['x', 'KeyX'],
      ['[', 'BracketLeft'],
      ['o', 'KeyO'],
      ['/', 'Slash'],
    ] as const) {
      press(key, code);
    }
    press('?', 'Slash', { shiftKey: true });
    press('Enter', 'Enter', mod);
    expect(activeField()?.id).toBe(`sar-node-${LIEU_NAISSANCE}`);
    expect(document.activeElement).toBe(lieu);
    expect(toReviewSwitch().getAttribute('aria-checked')).toBe('false');
    expect(screen.queryByText(/^sar:draft.selection.count/)).toBeNull();
    expect(sidePanel()).not.toBeNull();
    expect(onGoToCase).not.toHaveBeenCalled();
    expect(createSarExportFn).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();

    focusOn(rowOf(LIEU_NAISSANCE));
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    document.body.append(dialog);
    press('t', 'KeyT', {}, document);
    press('j', 'KeyJ', {}, document);
    expect(toReviewSwitch().getAttribute('aria-checked')).toBe('false');
    expect(activeField()?.id).toBe(`sar-node-${LIEU_NAISSANCE}`);
    dialog.remove();
    press('t', 'KeyT');
    expect(toReviewSwitch().getAttribute('aria-checked')).toBe('true');
  });
});
