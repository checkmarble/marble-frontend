import { FormatContext } from '@app-builder/contexts/FormatContext';
import { type CaseDetail } from '@app-builder/models/cases';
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
  type SarStep,
  type SarSummary,
} from '@app-builder/models/sar';
import { type SarDocumentsState } from '@app-builder/models/sar-documents';
import {
  candidatesDto,
  draftDto,
  freshDto,
  generatingDto,
  jobRunningDto,
  jobStartedDto,
  selectionDto,
  settingsCompleteDto,
  specDto,
} from '@app-builder/models/sar-fixtures';
import { adaptSarSchema } from '@app-builder/models/sar-schema';
import { getObjectDetailsFn } from '@app-builder/server-fns/data';
import {
  addSarItemFn,
  answerSarQuestionFn,
  chooseSarQuestionOptionFn,
  createSarExportFn,
  createSarFn,
  decideSarMessageActionFn,
  dismissSarQuestionFn,
  generateSarAnalysisFn,
  generateSarFn,
  getSarExportContentFn,
  getSarExportSnapshotFn,
  getSarFn,
  getSarFormatParametersFn,
  getSarJobFn,
  getSarSchemaFn,
  getSarSelectionFn,
  ignoreSarIssuesFn,
  listCaseSarsFn,
  listSarCandidatesFn,
  listSarDocumentsFn,
  listSarExportsFn,
  listSarFormatsFn,
  listSarMessagesFn,
  listSarQuestionsFn,
  markSarReviewedFn,
  navigateSarFn,
  postSarMessageFn,
  removeSarItemFn,
  resumeSarJobFn,
  rewriteSarStructuredContextSectionFn,
  startSarReviewCheckFn,
  transitionSarFn,
  undoSarQuestionFn,
  updateSarDocumentsFn,
  updateSarFieldsFn,
  updateSarSelectionFn,
  updateSarStructuredContextFn,
  uploadSarAcknowledgmentFn,
  uploadSarCaseDocumentFn,
} from '@app-builder/server-fns/sar';
import { DataModelContextProvider } from '@app-builder/services/data/data-model';
import { type DataModelPermissions } from '@app-builder/services/data/data-model-permissions';
import {
  SAR_CAPABILITIES,
  SAR_CAPABILITIES_OFF,
  type SarCapabilities,
  SarCapabilitiesContext,
} from '@app-builder/services/sar-capabilities';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { mockResizeObserver } from 'jsdom-testing-mocks';
import { useState } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import { Temporal } from 'temporal-polyfill';
import { Tabs, Tooltip } from 'ui-design-system';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SarCreateAction, SarTabLink } from './SarCaseNavigation';
import { SarTab, type SarTabSearch } from './SarTab';

type BlockerOptions = {
  enableBeforeUnload: () => boolean;
  shouldBlockFn: (args: { current: unknown; next: unknown }) => Promise<boolean>;
};
const { navigate, leaveGuard } = vi.hoisted(() => ({
  navigate: vi.fn(),
  leaveGuard: { options: null as BlockerOptions | null },
}));

vi.mock('@app-builder/server-fns/sar', () => ({
  addSarItemFn: vi.fn(),
  answerSarQuestionFn: vi.fn(),
  cancelSarJobFn: vi.fn(),
  chooseSarQuestionOptionFn: vi.fn(),
  createSarExportFn: vi.fn(),
  createSarFn: vi.fn(),
  decideSarMessageActionFn: vi.fn(),
  dismissSarQuestionFn: vi.fn(),
  generateSarFn: vi.fn(),
  generateSarAnalysisFn: vi.fn(),
  getSarExportContentFn: vi.fn(),
  getSarExportSnapshotFn: vi.fn(),
  getSarFn: vi.fn(),
  getSarFormatParametersFn: vi.fn(),
  getSarJobFn: vi.fn(),
  getSarSchemaFn: vi.fn(),
  getSarSelectionFn: vi.fn(),
  ignoreSarIssuesFn: vi.fn(),
  listCaseSarsFn: vi.fn(),
  listSarAuditTrailFn: vi.fn(),
  listSarCandidatesFn: vi.fn(),
  listSarDocumentsFn: vi.fn(),
  listSarExportsFn: vi.fn(),
  listSarFormatsFn: vi.fn(),
  listSarMessagesFn: vi.fn(),
  listSarQuestionsFn: vi.fn(),
  markSarReviewedFn: vi.fn(),
  navigateSarFn: vi.fn(),
  postSarMessageFn: vi.fn(),
  removeSarItemFn: vi.fn(),
  resumeSarJobFn: vi.fn(),
  rewriteSarStructuredContextSectionFn: vi.fn(),
  startSarPrefillFn: vi.fn(),
  startSarReviewCheckFn: vi.fn(),
  transitionSarFn: vi.fn(),
  undoSarQuestionFn: vi.fn(),
  updateSarDocumentsFn: vi.fn(),
  updateSarFieldsFn: vi.fn(),
  updateSarSelectionFn: vi.fn(),
  updateSarStructuredContextFn: vi.fn(),
  updateSarSuggestionsFn: vi.fn(),
  uploadSarAcknowledgmentFn: vi.fn(),
  uploadSarCaseDocumentFn: vi.fn(),
}));
vi.mock('@app-builder/server-fns/data', () => ({ getObjectDetailsFn: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@tanstack/react-router', () => ({
  isRedirect: () => false,
  useBlocker: (options: BlockerOptions) => {
    leaveGuard.options = options;
    return { status: 'idle' };
  },
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
  useNavigate: () => navigate,
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${Object.values(options).join(',')}` : key,
    i18n: { language: 'en' },
  }),
  Trans: ({ i18nKey }: { i18nKey: string }) => i18nKey,
}));
mockResizeObserver();
configure({ testIdAttribute: 'data-test' });

function getRecord(test: string, attribute: `data-${string}`, id: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(`[data-test="${test}"][${attribute}="${id}"]`);
  if (!element) throw new Error(`no ${test} for ${id}`);
  return element;
}

const findRecord = (...args: Parameters<typeof getRecord>) => waitFor(() => getRecord(...args));

async function saveStatus(status: 'saving' | 'saved' | 'error'): Promise<void> {
  await waitFor(() => expect(screen.getByTestId('sar-save-status').dataset['status']).toBe(status));
}

const questionCard = (id: string) => document.getElementById(`sar-question-${id}`);

async function findQuestionCard(id: string): Promise<HTMLElement> {
  return waitFor(() => {
    const card = questionCard(id);
    if (!card) throw new Error(`no card for ${id}`);
    return card;
  });
}

const fresh = adaptSar(freshDto);
function withAnalysis(sar: Sar, text: string, origin: 'manual' | 'llm' = 'manual'): Sar {
  const manual = origin === 'manual';
  const analysis = { ...sar.structuredContext.analysis, text, origin, reviewed: manual, humanValue: manual };
  return { ...sar, structuredContext: { ...sar.structuredContext, analysis } };
}
const analysed = withAnalysis(fresh, 'Funds moved through accounts opened the same week.');
const generating = adaptSar(generatingDto);
const draft = adaptSar(draftDto);
const selection = selectionDto.map(adaptSarSelectedObject);
const schema = adaptSarSchema(specDto);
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
  tableModel('merchants', ['object_id', 'name']),
  tableModel('devices', ['object_id', 'fingerprint']),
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

const on = (switches: Partial<SarCapabilities>): SarCapabilities => ({ ...SAR_CAPABILITIES_OFF, ...switches });
const MOD = /mac/i.test(`${navigator.platform} ${navigator.userAgent}`) ? { metaKey: true } : { ctrlKey: true };

function makeExport(
  id: string,
  version: number,
  xsdCheck: SarExport['xsdCheck'] = { status: 'passed', errors: [] },
): SarExport {
  return {
    id,
    sarId: draft.id,
    version,
    createdAt: version === draft.version ? '2026-12-10T10:00:00Z' : '2026-12-09T10:00:00Z',
    xsdCheck,
    documents: [],
    artifacts: [],
  };
}

function makeFiledSar(
  base: Sar,
  overrides: Partial<NonNullable<Sar['filing']>> & { allowedActions?: Sar['allowedActions'] } = {},
): Sar {
  const { allowedActions = [], ...filing } = overrides;
  return {
    ...base,
    status: 'filed',
    allowedActions,
    filing: {
      exportId: EXPORT_NEW_ID,
      receiptReference: 'ERMES-2026-001',
      filedAt: '2026-12-14',
      acknowledgment: null,
      documents: [],
      ...filing,
    },
  };
}

function makeDoc(
  caseFileId: string,
  fileName: string,
  overrides: Partial<SarDocumentsState['documents'][number]> = {},
): SarDocumentsState['documents'][number] {
  return {
    caseFileId,
    fileName,
    mimeType: 'application/pdf',
    size: 120_000,
    source: 'case_file',
    sourceLabel: null,
    createdAt: '2026-12-14T09:00:00Z',
    selected: false,
    deliveryMode: null,
    attachmentType: null,
    label: null,
    identityDetails: null,
    ...overrides,
  };
}

function summaryOf(sar: Sar): SarSummary {
  return {
    id: sar.id,
    caseId: sar.caseId,
    formatKey: sar.formatKey,
    version: sar.version,
    createdAt: '2026-11-16',
    status: sar.status,
    filedAt: sar.filing?.filedAt ?? null,
    receiptReference: sar.filing?.receiptReference ?? null,
    cancelledAt: sar.cancelledAt,
    cancelReason: sar.cancelReason,
    complementOfId: sar.complementOfId,
    complementOfReceiptReference: sar.complementOfReceiptReference,
  };
}

const onSearchChange = vi.fn<(search: SarTabSearch) => void>();
const onGoToCase = vi.fn<() => void>();

beforeEach(() => {
  vi.spyOn(toast, 'error');
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: false,
    media,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.mocked(getObjectDetailsFn).mockResolvedValue({ data: {} });
  vi.mocked(listSarQuestionsFn).mockResolvedValue([
    {
      id: NATIONALITY_QUESTION,
      kind: 'question',
      status: 'open',
      blocking: false,
      severity: null,
      paths: ['personnes.pp[pp-1].etatCivil.nationalite'],
      text: "La nationalité de Paul Martin n'apparaît pas dans les données. Laquelle déclarer ?",
      options: [{ label: 'Française' }, { label: 'Inconnue' }],
    },
  ]);
  vi.mocked(listSarExportsFn).mockResolvedValue([]);
  vi.mocked(getSarExportContentFn).mockResolvedValue('');
  vi.mocked(listSarCandidatesFn).mockResolvedValue(candidatesDto.map(adaptSarCandidate));
  vi.mocked(getSarSchemaFn).mockResolvedValue(schema);
  vi.mocked(getSarFormatParametersFn).mockResolvedValue(adaptSarFormatParameters(settingsCompleteDto));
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
  aiAvailable = true,
  caseDetail = { ...sampleCaseDetail, id: fresh.caseId },
  capabilities = SAR_CAPABILITIES_OFF,
  summaries,
  onCaseChanged,
  ...initialSearch
}: {
  sar?: Sar | null;
  selected?: SarSelectedObject[];
  canEditFormatParameters?: boolean;
  aiAvailable?: boolean;
  caseDetail?: CaseDetail;
  capabilities?: SarCapabilities;
  summaries?: SarSummary[];
  onCaseChanged?: () => void;
} & Partial<Omit<SarTabSearch, 'sar'>> = {}) {
  vi.mocked(listCaseSarsFn).mockResolvedValue(summaries ?? (sar ? [summaryOf(sar)] : []));
  if (sar) vi.mocked(getSarFn).mockResolvedValue(sar);
  vi.mocked(getSarSelectionFn).mockResolvedValue(selected);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  function Harness() {
    const [search, setSearch] = useState<SarTabSearch>({ step: 'inputs', ...initialSearch });
    return (
      <>
        <SarTab
          caseDetail={caseDetail}
          dataModel={dataModel}
          search={search}
          onSearchChange={(next) => {
            onSearchChange(next);
            setSearch(next);
          }}
          onGoToCase={onGoToCase}
          canEditFormatParameters={canEditFormatParameters}
          aiAvailable={aiAvailable}
          inboxName="PEP Sanctions"
          onCaseChanged={onCaseChanged}
        />
        <Tabs.Nav>
          <SarTabLink caseId={fresh.caseId} />
        </Tabs.Nav>
        <Toaster />
      </>
    );
  }
  render(
    <QueryClientProvider client={queryClient}>
      <FormatContext.Provider value={{ locale: 'en', timezone: 'UTC' }}>
        <DataModelContextProvider dataModel={dataModel} permissions={readOnlyDataModel}>
          <SarCapabilitiesContext.Provider value={capabilities}>
            <Tooltip.Provider>
              <Harness />
            </Tooltip.Provider>
          </SarCapabilitiesContext.Provider>
        </DataModelContextProvider>
      </FormatContext.Provider>
    </QueryClientProvider>,
  );
  return { queryClient };
}

describe('SAR creation', () => {
  it('creates a SAR from the action bar, then stops offering to create one', async () => {
    vi.mocked(listCaseSarsFn).mockResolvedValue([]);
    vi.mocked(createSarFn).mockResolvedValue(fresh);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Tabs.Nav>
          <SarTabLink caseId={fresh.caseId} />
        </Tabs.Nav>
        <SarCreateAction targetCase={{ id: fresh.caseId, name: 'Case 1010', inboxName: 'PEP Sanctions' }} />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByTestId('sar-create'));
    const submit = await screen.findByTestId<HTMLButtonElement>('sar-create-submit');
    await waitFor(() => expect(submit.disabled).toBe(false));

    vi.mocked(listCaseSarsFn).mockResolvedValue([summaryOf(fresh)]);
    vi.mocked(getSarFn).mockResolvedValue(fresh);
    fireEvent.click(submit);

    await waitFor(() =>
      expect(createSarFn).toHaveBeenCalledWith({ data: { caseId: fresh.caseId, formatKey: tracfin.key } }),
    );
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ to: '/cases/s/$caseId/sar' }));
    await waitFor(() => expect(screen.queryByTestId('sar-create')).toBeNull());
  });
});

describe('SAR generation', () => {
  it('resumes a stalled job and refreshes the draft even after leaving the progress view', async () => {
    const job = adaptSarJob(jobRunningDto);
    vi.setSystemTime(new Date(Date.parse(job.lastActivityAt) + 360_000));
    vi.mocked(getSarJobFn).mockResolvedValue(job);
    vi.mocked(resumeSarJobFn).mockResolvedValue({ job: { ...job, lastActivityAt: new Date().toISOString() } });
    const { queryClient } = renderTab({ sar: generating, step: 'draft' });
    fireEvent.click(await screen.findByTestId('sar-generation-resume'));
    await waitFor(() => expect(resumeSarJobFn).toHaveBeenCalledWith({ data: { jobId: job.id } }));

    fireEvent.click(screen.getByTestId('sar-side-panel-hide'));
    fireEvent.click(screen.getByTestId('sar-step-inputs'));
    await findRecord('sar-object-open', 'data-sar-object', 'tx-1001');
    vi.mocked(getSarFn).mockResolvedValue(draft);
    vi.mocked(getSarJobFn).mockResolvedValue({ ...job, status: 'done' });
    await act(() => queryClient.invalidateQueries({ queryKey: ['sar', 'job', job.id] }));
    await waitFor(() => expect(queryClient.getQueryData(['sar', 'declaration', draft.id])).toEqual(draft));
    fireEvent.click(screen.getByTestId('sar-step-draft'));
    expect(within(await findRow(LIEU_NAISSANCE)).getByTestId<HTMLInputElement>('sar-field-input').disabled).toBe(false);
  });
});

describe('SAR versions', () => {
  it('waits for field saves on Re-check and lets the analyst retry a failed write', async () => {
    const pending = Promise.withResolvers<{ sar: Sar }>();
    vi.mocked(updateSarFieldsFn).mockReturnValueOnce(pending.promise);
    renderTab({ sar: draft, step: 'draft' });
    const field = within(await findRow(LIEU_NAISSANCE)).getByTestId<HTMLInputElement>('sar-field-input');
    fireEvent.change(field, { target: { value: 'Nancy' } });
    fireEvent.blur(field);
    fireEvent.click(screen.getByTestId('sar-recheck'));
    await saveStatus('saving');
    expect(startSarReviewCheckFn).not.toHaveBeenCalled();
    pending.reject(new Error('Network failure'));
    const retry = await screen.findByTestId('sar-save-retry');
    expect(startSarReviewCheckFn).not.toHaveBeenCalled();
    expect(field.value).toBe('Nancy');
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({
      sar: written(draft, { [LIEU_NAISSANCE]: { value: 'Nancy', origin: 'manual' } }),
    });
    fireEvent.click(retry);
    await saveStatus('saved');
    expect(updateSarFieldsFn).toHaveBeenCalledTimes(2);
  });

  it('saves edited analysis before exporting and uses the resulting version', async () => {
    const text = 'Analyst correction';
    const saved = { ...withAnalysis(draft, text), version: draft.version + 1 };
    const save = Promise.withResolvers<{ sar: Sar }>();
    vi.mocked(updateSarStructuredContextFn).mockReturnValueOnce(save.promise);
    vi.mocked(createSarExportFn).mockReturnValueOnce(new Promise(() => undefined));
    renderTab({ sar: draft, step: 'draft', tab: 'context' });
    const input = await screen.findByTestId('sar-context-analysis');
    fireEvent.change(input, { target: { value: text } });
    fireEvent.click(screen.getByTestId('sar-export-generate'));
    await waitFor(() =>
      expect(updateSarStructuredContextFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, section: 'analysis', text },
      }),
    );
    expect(createSarExportFn).not.toHaveBeenCalled();
    save.resolve({ sar: saved });
    await waitFor(() =>
      expect(createSarExportFn).toHaveBeenCalledWith({ data: { sarId: draft.id, version: saved.version } }),
    );
    expect(screen.getByTestId<HTMLButtonElement>('sar-export-generate').disabled).toBe(true);
    expect(updateSarStructuredContextFn).toHaveBeenCalledTimes(1);
  });

  it('keeps unsaved analysis on a version conflict and blocks the export', async () => {
    vi.mocked(updateSarStructuredContextFn).mockResolvedValueOnce({
      error: 'sar_version_conflict',
      issues: [],
      message: '',
    });
    renderTab({ sar: draft, step: 'draft', tab: 'context' });
    const input = await screen.findByTestId<HTMLTextAreaElement>('sar-context-analysis');
    vi.mocked(getSarFn).mockResolvedValue({ ...withAnalysis(draft, 'Concurrent change'), version: draft.version + 1 });
    fireEvent.change(input, { target: { value: 'Local change' } });
    fireEvent.click(screen.getByTestId('sar-export-generate'));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    await waitFor(() => expect(getSarFn).toHaveBeenCalledTimes(2));
    expect(input.value).toBe('Local change');
    expect(createSarExportFn).not.toHaveBeenCalled();
    expect(onSearchChange).not.toHaveBeenCalled();
  });

  it('never lets an older response replace the SAR on screen', async () => {
    const { queryClient } = renderTab({ sar: draft, step: 'draft', tab: 'context' });
    const inputText = await screen.findByTestId<HTMLTextAreaElement>('sar-context-analysis');
    expect(inputText.value).toBe(draft.structuredContext.analysis.text);
    const staleRead = Promise.withResolvers<Sar>();
    vi.mocked(getSarFn).mockReturnValueOnce(staleRead.promise);
    void queryClient.invalidateQueries({ queryKey: ['sar', 'declaration', draft.id] });

    vi.mocked(updateSarStructuredContextFn).mockResolvedValue({
      sar: { ...withAnalysis(draft, 'Saved text'), version: draft.version + 1 },
    });
    fireEvent.change(inputText, { target: { value: 'Saved text' } });
    fireEvent.click(screen.getByTestId('sar-context-save'));
    await waitFor(() => expect(updateSarStructuredContextFn).toHaveBeenCalled());

    staleRead.resolve(draft);
    await waitFor(() => expect(getSarFn).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(inputText.value).toBe('Saved text');
  });
});

describe('SAR inputs', () => {
  it('queues rapid selection changes and locks both Generate buttons until the last write succeeds', async () => {
    const first = Promise.withResolvers<{ sar: Sar }>();
    const second = Promise.withResolvers<{ sar: Sar }>();
    vi.mocked(updateSarSelectionFn).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    renderTab({ sar: analysed });
    const generateButtons = () => screen.getAllByTestId<HTMLButtonElement>('sar-generate');
    await findRecord('sar-object-select', 'data-sar-object', 'tx-1003');
    fireEvent.click(getRecord('sar-object-select', 'data-sar-object', 'tx-1003'));
    await waitFor(() => expect(updateSarSelectionFn).toHaveBeenCalledTimes(1));
    fireEvent.click(getRecord('sar-object-select', 'data-sar-object', 'tx-1001'));
    for (const button of generateButtons()) {
      expect(button.disabled).toBe(true);
      fireEvent.click(button);
    }
    expect(generateSarFn).not.toHaveBeenCalled();
    first.resolve({ sar: { ...analysed, version: fresh.version + 1 } });
    await waitFor(() =>
      expect(updateSarSelectionFn).toHaveBeenLastCalledWith({
        data: {
          sarId: fresh.id,
          version: fresh.version + 1,
          add: [],
          remove: [{ table: 'transactions', objectId: 'tx-1001' }],
        },
      }),
    );
    expect(generateButtons().every((button) => button.disabled)).toBe(true);
    second.resolve({ sar: { ...analysed, version: fresh.version + 2 } });
    await waitFor(() => expect(generateButtons().every((button) => !button.disabled)).toBe(true));
  });

  it('saves the analysis on blur, after a running selection write and with its version, and unlocks Generate', async () => {
    const selecting = Promise.withResolvers<{ sar: Sar }>();
    const saving = Promise.withResolvers<{ sar: Sar }>();
    vi.mocked(updateSarSelectionFn).mockReturnValueOnce(selecting.promise);
    vi.mocked(updateSarStructuredContextFn).mockReturnValueOnce(saving.promise);
    renderTab();
    fireEvent.click(await findRecord('sar-object-select', 'data-sar-object', 'tx-1003'));
    await waitFor(() => expect(updateSarSelectionFn).toHaveBeenCalledTimes(1));

    const input = await screen.findByTestId<HTMLTextAreaElement>('sar-context-analysis');
    fireEvent.change(input, { target: { value: 'First analysis' } });
    fireEvent.blur(input);
    fireEvent.click(screen.getByTestId('sar-context-save'));
    expect(updateSarStructuredContextFn).not.toHaveBeenCalled();

    const selected = { ...fresh, version: fresh.version + 1 };
    selecting.resolve({ sar: selected });
    await waitFor(() =>
      expect(updateSarStructuredContextFn).toHaveBeenCalledWith({
        data: { sarId: fresh.id, version: selected.version, section: 'analysis', text: 'First analysis' },
      }),
    );
    expect(input.disabled).toBe(false);
    saving.resolve({ sar: { ...withAnalysis(selected, 'First analysis'), version: selected.version + 1 } });
    await waitFor(() => {
      for (const button of screen.getAllByTestId<HTMLButtonElement>('sar-generate')) {
        expect(button.disabled).toBe(false);
      }
    });
    expect(updateSarStructuredContextFn).toHaveBeenCalledTimes(1);
  });

  it('guards an unsaved analysis in the Inputs against a reload and a step change', async () => {
    renderTab();
    const input = await screen.findByTestId<HTMLTextAreaElement>('sar-context-analysis');
    const at = (step: SarStep) => ({ pathname: '/sar', search: { step } });
    expect(leaveGuard.options?.enableBeforeUnload()).toBe(false);
    fireEvent.change(input, { target: { value: 'Not saved yet' } });
    expect(leaveGuard.options?.enableBeforeUnload()).toBe(true);
    expect(await leaveGuard.options?.shouldBlockFn({ current: at('inputs'), next: at('draft') })).toBe(true);
    expect(await leaveGuard.options?.shouldBlockFn({ current: at('inputs'), next: at('inputs') })).toBe(false);
  });

  it('keeps and sends the saved text typed back while a blur save runs', async () => {
    const saving = Promise.withResolvers<{ sar: Sar }>();
    vi.mocked(updateSarStructuredContextFn)
      .mockReturnValueOnce(saving.promise)
      .mockReturnValueOnce(new Promise(() => undefined));
    renderTab({ sar: analysed });
    const input = await screen.findByTestId<HTMLTextAreaElement>('sar-context-analysis');
    const original = input.value;
    fireEvent.change(input, { target: { value: 'Changed' } });
    fireEvent.blur(input);
    fireEvent.change(input, { target: { value: original } });
    fireEvent.blur(input);
    const changed = { ...withAnalysis(analysed, 'Changed'), version: analysed.version + 1 };
    saving.resolve({ sar: changed });
    await waitFor(() =>
      expect(updateSarStructuredContextFn).toHaveBeenLastCalledWith({
        data: { sarId: fresh.id, version: changed.version, section: 'analysis', text: original },
      }),
    );
    expect(input.value).toBe(original);
  });

  it('shows an analysis drafted after the analyst cleared their own, and never saves over it', async () => {
    vi.mocked(createSarExportFn).mockReturnValueOnce(new Promise(() => undefined));
    const empty = withAnalysis(draft, '');
    const { queryClient } = renderTab({ sar: empty, step: 'draft', tab: 'context' });
    const input = await screen.findByTestId<HTMLTextAreaElement>('sar-context-analysis');
    fireEvent.change(input, { target: { value: 'Started' } });
    fireEvent.change(input, { target: { value: '' } });
    const drafted = { ...withAnalysis(empty, 'Drafted by the Case Agent.', 'llm'), version: empty.version + 1 };
    act(() => queryClient.setQueryData(['sar', 'declaration', draft.id], drafted));
    await waitFor(() => expect(input.value).toBe('Drafted by the Case Agent.'));
    fireEvent.click(screen.getByTestId('sar-export-generate'));
    await waitFor(() => expect(createSarExportFn).toHaveBeenCalled());
    expect(updateSarStructuredContextFn).not.toHaveBeenCalled();
  });

  it('drops the analysis of a discarded save, and keeps the other unsaved edits', async () => {
    vi.mocked(updateSarStructuredContextFn).mockRejectedValueOnce(new Error('network'));
    const withActions = (text: string): Sar => ({
      ...draft,
      structuredContext: { ...draft.structuredContext, actions: { ...draft.structuredContext.analysis, text } },
    });
    renderTab({ sar: withActions(''), step: 'draft', tab: 'context', capabilities: SAR_CAPABILITIES });
    const input = await screen.findByTestId<HTMLTextAreaElement>('sar-context-analysis');
    const saved = input.value;
    const actions = screen.getByTestId<HTMLTextAreaElement>('sar-context-actions');
    fireEvent.change(actions, { target: { value: 'Not saved yet' } });
    fireEvent.change(input, { target: { value: 'Discarded text' } });
    fireEvent.blur(input);
    fireEvent.click(await screen.findByTestId('sar-save-discard'));
    await waitFor(() => expect(input.value).toBe(saved));
    expect(actions.value).toBe('Not saved yet');

    vi.mocked(updateSarStructuredContextFn).mockResolvedValueOnce({
      sar: { ...withActions('Not saved yet'), version: draft.version + 1 },
    });
    fireEvent.click(screen.getByTestId('sar-export-generate'));
    await waitFor(() => expect(createSarExportFn).toHaveBeenCalled());
    expect(vi.mocked(updateSarStructuredContextFn).mock.calls.map(([arg]) => arg.data.text)).toEqual([
      'Discarded text',
      'Not saved yet',
    ]);
  });

  it.each([
    {
      name: 'the newest save lands after an older one failed',
      saves: ['First', 'Second'],
      outcomes: ['fails', 'lands'],
      back: '',
      kept: true,
    },
    {
      name: 'the older save lands and the newest one too',
      saves: ['First', 'Second'],
      outcomes: ['lands', 'lands'],
      back: 'First',
      kept: true,
    },
    {
      name: 'the save of that text fails after an older one landed',
      saves: ['First', ''],
      outcomes: ['lands', 'fails'],
      back: '',
      kept: true,
    },
    {
      name: 'that text landed and the newest save fails',
      saves: ['First', 'Second'],
      outcomes: ['lands', 'fails'],
      back: 'First',
      kept: true,
    },
    {
      name: 'the only save landed, its response was lost and that text is not sent yet',
      saves: ['First'],
      outcomes: ['lost'],
      back: '',
      kept: true,
    },
    {
      name: 'the only other save fails and the SAR cannot be read again',
      saves: ['First', ''],
      outcomes: ['offline'],
      back: '',
      kept: true,
    },
    {
      name: 'the only other save is refused and the Case Agent drafted meanwhile',
      saves: ['First', ''],
      outcomes: ['refused'],
      back: '',
      kept: false,
    },
    {
      name: 'the only other save landed but its response was lost',
      saves: ['First', ''],
      outcomes: ['lost', 'lands'],
      back: '',
      kept: false,
    },
  ])('settles an analysis typed back when $name', async ({ saves, outcomes, back, kept }) => {
    const empty = withAnalysis(draft, '');
    const drafted = { ...withAnalysis(empty, 'Drafted by the Case Agent.', 'llm'), version: empty.version + 5 };
    const pending = outcomes.map(() =>
      Promise.withResolvers<Awaited<ReturnType<typeof updateSarStructuredContextFn>>>(),
    );
    for (const { promise } of pending) vi.mocked(updateSarStructuredContextFn).mockReturnValueOnce(promise);
    renderTab({ sar: empty, step: 'draft', tab: 'context' });
    const input = await screen.findByTestId<HTMLTextAreaElement>('sar-context-analysis');
    for (const value of saves) {
      fireEvent.change(input, { target: { value } });
      fireEvent.blur(input);
    }
    fireEvent.change(input, { target: { value: back } });

    let server = empty;
    for (const [index, outcome] of outcomes.entries()) {
      await waitFor(() => expect(updateSarStructuredContextFn).toHaveBeenCalledTimes(index + 1));
      if (outcome === 'lost') {
        server = { ...withAnalysis(server, saves[index] ?? ''), version: server.version + 1 };
        vi.mocked(getSarFn).mockResolvedValue(server);
      }
      if (outcome === 'offline') vi.mocked(getSarFn).mockRejectedValue(new Error('network'));
      if (['fails', 'lost', 'offline'].includes(outcome)) pending[index]?.reject(new Error('network'));
      if (outcome === 'lands') {
        server = { ...withAnalysis(server, saves[index] ?? ''), version: server.version + 1 };
        pending[index]?.resolve({ sar: server });
      }
      if (outcome === 'refused') {
        server = drafted;
        vi.mocked(getSarFn).mockResolvedValue(drafted);
        pending[index]?.resolve({ error: 'sar_version_conflict', issues: [] });
      }
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    }
    expect(updateSarStructuredContextFn).toHaveBeenCalledTimes(outcomes.length);
    const shown = screen.getByTestId<HTMLTextAreaElement>('sar-context-analysis');
    expect(shown.value).toBe(kept ? back : server.structuredContext.analysis.text);
    expect(screen.queryByTestId('sar-context-save') !== null).toBe(kept);
    if (!kept) expect(screen.queryByTestId('sar-save-retry')).toBeNull();
  });

  it('requires the analysis before the draft and lets the Case Agent draft it from the Inputs', async () => {
    vi.mocked(generateSarAnalysisFn).mockResolvedValue({ job: adaptSarJob(jobStartedDto) });
    renderTab();
    for (const button of await screen.findAllByTestId<HTMLButtonElement>('sar-generate')) {
      expect(button.disabled).toBe(true);
    }
    const draftAnalysis = await screen.findByTestId<HTMLButtonElement>('sar-analysis-draft');
    await waitFor(() => expect(draftAnalysis.disabled).toBe(false));
    fireEvent.click(draftAnalysis);
    await waitFor(() =>
      expect(generateSarAnalysisFn).toHaveBeenCalledWith({ data: { sarId: fresh.id, overwrite: false } }),
    );
  });

  it("asks before replacing the analysis the Case Agent drafted, and never replaces the analyst's", async () => {
    vi.mocked(generateSarAnalysisFn).mockResolvedValue({ job: adaptSarJob(jobStartedDto) });
    renderTab({ sar: withAnalysis(fresh, 'Drafted by the Case Agent.', 'llm') });
    const redraft = await screen.findByTestId<HTMLButtonElement>('sar-analysis-draft');
    await waitFor(() => expect(redraft.disabled).toBe(false));
    fireEvent.click(redraft);
    const replace = await screen.findByTestId('sar-analysis-replace');
    expect(generateSarAnalysisFn).not.toHaveBeenCalled();
    fireEvent.click(replace);
    await waitFor(() =>
      expect(generateSarAnalysisFn).toHaveBeenCalledWith({ data: { sarId: fresh.id, overwrite: true } }),
    );
    cleanup();

    renderTab({ sar: analysed });
    const blocked = await screen.findByTestId<HTMLButtonElement>('sar-analysis-draft');
    expect(blocked.disabled).toBe(true);
  });

  it('promotes an auto-added context object without removing it', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    renderTab({ table: 'accounts' });
    fireEvent.click(await screen.findByTestId('sar-object-declare'));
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

  it('adds a candidate and a linked object from "Add", with the link that leads to it', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    vi.mocked(navigateSarFn).mockResolvedValue({
      objects: ['acc-9'].map((objectId) => ({
        table: 'accounts',
        objectId,
        reason: 'linked',
        data: { object_id: objectId, iban: 'FR7600000000000000000000009' },
        links: [],
        selected: false,
        autoAdded: false,
        reachedFrom: null,
      })),
      nextCursor: null,
    });
    renderTab({ table: 'transactions' });
    fireEvent.click(await screen.findByTestId('sar-add-object-menu'));
    fireEvent.click(await findRecord('sar-add-object', 'data-sar-object', 'tx-1003'));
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

    fireEvent.click(getRecord('sar-table-tab', 'data-sar-table', 'accounts'));
    fireEvent.click(await screen.findByTestId('sar-add-object-menu'));
    const addFromClient = await findRecord('sar-add-object', 'data-sar-source', 'cl-42');
    expect(navigateSarFn).toHaveBeenCalledWith({
      data: { sarId: fresh.id, table: 'clients', objectId: 'cl-42', link: 'accounts.client_id', cursor: undefined },
    });
    fireEvent.click(addFromClient);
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

  it('keeps the linked objects it found when one link fails', async () => {
    const [linked] = candidatesDto.map(adaptSarCandidate);
    vi.mocked(navigateSarFn).mockImplementation(async ({ data }) => {
      if (data.objectId === 'cl-77') throw new Error('unavailable');
      const objects = data.objectId === 'cl-42' ? [{ ...linked!, table: 'accounts', objectId: 'acc-9' }] : [];
      return { objects, nextCursor: null };
    });
    renderTab({ table: 'accounts' });
    fireEvent.click(await screen.findByTestId('sar-add-object-menu'));
    expect(await findRecord('sar-add-object', 'data-sar-object', 'acc-9')).toBeTruthy();
  });

  it('removes the active object from the SAR and can add an unselected one', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    renderTab({ table: 'transactions', object: 'tx-1001' });
    fireEvent.click(await screen.findByTestId('sar-object-toggle'));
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
    fireEvent.click(await screen.findByTestId('sar-object-toggle'));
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

  it('adds an object opened through a link with the link that leads to it', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    vi.mocked(listSarCandidatesFn).mockResolvedValue([]);
    const account = selection.find((entry) => entry.table === 'accounts')!;
    renderTab({
      selected: [{ ...account, snapshot: { ...account.snapshot, client_id: 'cl-42' } }],
      table: 'accounts',
      object: 'acc-7',
    });
    fireEvent.click(await screen.findByTestId('sar-object-go-to'));
    fireEvent.click(await screen.findByTestId('sar-object-toggle'));
    await waitFor(() =>
      expect(updateSarSelectionFn).toHaveBeenCalledWith({
        data: {
          sarId: fresh.id,
          version: fresh.version,
          add: [
            {
              table: 'clients',
              objectId: 'cl-42',
              reachedFrom: { table: 'accounts', objectId: 'acc-7', link: 'client_id' },
            },
          ],
          remove: [],
        },
      }),
    );
  });

  it('selects all the rows a search shows but the Auto-added ones, in writes the API accepts', async () => {
    const [template] = candidatesDto.map(adaptSarCandidate).filter((candidate) => candidate.table === 'transactions');
    const many = Array.from({ length: 230 }, (_, index) => ({
      ...template!,
      objectId: `${index < 210 ? 'cash' : 'card'}-${index}`,
      data: {},
    }));
    vi.mocked(listSarCandidatesFn).mockResolvedValue(many);
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    const [entry] = selection;
    renderTab({
      selected: [{ ...entry!, table: 'transactions', objectId: 'cash-0', autoAdded: true }],
      table: 'transactions',
    });
    fireEvent.change(await screen.findByTestId('sar-objects-search'), {
      target: { value: 'cash' },
    });
    fireEvent.click(screen.getByTestId('sar-objects-select-all'));
    await waitFor(() => expect(updateSarSelectionFn).toHaveBeenCalledTimes(2));
    const added = vi.mocked(updateSarSelectionFn).mock.calls.map(([{ data }]) => data.add.map((ref) => ref.objectId));
    expect(added.map((ids) => ids.length)).toEqual([200, 9]);
    expect(added.flat().every((id) => id.startsWith('cash-') && id !== 'cash-0')).toBe(true);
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
      humanValue: false,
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
const NATIONALITY_QUESTION = '5a700000-0000-4000-8000-000000000008';

describe('Draft & edit', () => {
  it('reviews a large high-confidence set in versioned batches, excluding values from settings', async () => {
    const source = draft.values[LIEU_NAISSANCE]!;
    const values: Sar['values'] = { setting: { ...source, origin: 'org_setting', confidence: null } };
    const paths = Array.from({ length: 501 }, (_, index) => `personnes.pp[${index}].etatCivil.lieuNaissance`);
    for (const path of paths) values[path] = { ...source, origin: 'llm', reviewed: false, confidence: 'high' };
    const large = { ...draft, values };
    vi.mocked(listSarQuestionsFn).mockResolvedValue([]);
    vi.mocked(markSarReviewedFn)
      .mockResolvedValueOnce({ sar: { ...large, version: large.version + 1 } })
      .mockResolvedValueOnce({ sar: { ...large, version: large.version + 2 } });
    renderTab({ sar: large, step: 'draft' });
    fireEvent.click(await screen.findByTestId('sar-accept-high-confidence'));
    await waitFor(() => expect(markSarReviewedFn).toHaveBeenCalledTimes(2));
    expect(vi.mocked(markSarReviewedFn).mock.calls.map(([arg]) => arg.data)).toEqual([
      { sarId: large.id, version: large.version, paths: paths.slice(0, 500) },
      { sarId: large.id, version: large.version + 1, paths: paths.slice(500) },
    ]);
  });

  it('stages a repeated Other code until its explanation can be submitted in the same field update', async () => {
    const container = 'context.natureSoupcon.natureSoupconPenale';
    const precision = 'context.natureSoupcon.autreNatureSoupconPenale';
    const added = written(draft, {}, { items: { ...draft.items, [container]: ['new'] } });
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({
      sar: written(added, { [`${container}[new]`]: { value: 'NSP15' }, [precision]: { value: 'Précision' } }),
    });
    renderTab({ sar: draft, step: 'draft' });
    const row = await findRow(container);
    fireEvent.click(within(row).getByTestId('sar-field-input'));
    fireEvent.click(await findRecord('select-option', 'data-option-value', 'NSP15'));
    fireEvent.keyDown(document, { key: 'Escape' });
    const text = await within(row).findByTestId('sar-precision-input');
    expect(addSarItemFn).not.toHaveBeenCalled();
    expect(updateSarFieldsFn).not.toHaveBeenCalled();
    fireEvent.change(text, { target: { value: 'Précision' } });
    fireEvent.click(within(row).getByTestId('sar-precision-save'));
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenCalledWith({
        data: {
          sarId: draft.id,
          version: draft.version,
          fields: [
            { path: `${container}[+v0]`, value: 'NSP15' },
            { path: precision, value: 'Précision' },
          ],
        },
      }),
    );
    expect(updateSarFieldsFn).toHaveBeenCalledTimes(1);
    expect(addSarItemFn).not.toHaveBeenCalled();
  });

  it('clears the precision when rejecting the Other code that needed it', async () => {
    const container = 'context.natureSoupcon.natureSoupconPenale';
    const precision = 'context.natureSoupcon.autreNatureSoupconPenale';
    const item = `${container}[agent]`;
    const sar = written(
      draft,
      {
        [item]: { value: 'NSP15', origin: 'llm', confidence: 'medium' },
        [precision]: { value: 'Crypto' },
      },
      { items: { ...draft.items, [container]: ['agent'] } },
    );
    vi.mocked(removeSarItemFn).mockResolvedValueOnce({ sar: { ...sar, version: sar.version + 1 } });
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar: { ...sar, version: sar.version + 2 } });
    renderTab({ sar, step: 'draft' });
    const row = await findRow(container);
    fireEvent.click(within(row).getByTestId('sar-value-reject'));
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenCalledWith({
        data: { sarId: sar.id, version: sar.version + 1, fields: [{ path: precision, value: '' }] },
      }),
    );
    expect(removeSarItemFn).toHaveBeenCalledWith({ data: { sarId: sar.id, version: sar.version, item } });
  });

  it('accepts the generated summary with its version and preserves its origin', async () => {
    const sar = withAnalysis(
      written(draft, { analyse: { value: 'Generated summary', origin: 'llm', reviewed: false } }),
      'Generated summary',
      'llm',
    );
    const analysis = { ...sar.structuredContext.analysis, reviewed: true };
    const accepted = { ...sar, version: sar.version + 1, structuredContext: { ...sar.structuredContext, analysis } };
    vi.mocked(updateSarStructuredContextFn).mockResolvedValue({ sar: accepted });
    renderTab({ sar, step: 'draft', tab: 'context' });
    expect((await screen.findByTestId<HTMLTextAreaElement>('sar-context-analysis')).value).toBe('Generated summary');
    fireEvent.click(screen.getByTestId('sar-context-accept'));
    await waitFor(() =>
      expect(updateSarStructuredContextFn).toHaveBeenCalledWith({
        data: { sarId: sar.id, version: sar.version, section: 'analysis', accept: true },
      }),
    );
  });

  it('accepts, edits, rejects and undoes values, and accepts every Case Agent value at once, with the SAR version', async () => {
    const accepted = written(draft, { [TYPE_OPERATION]: { reviewed: true } });
    vi.mocked(markSarReviewedFn).mockResolvedValueOnce({ sar: accepted });
    renderTab({ sar: draft, step: 'draft' });
    fireEvent.click(within(await findRow(TYPE_OPERATION)).getByTestId('sar-value-accept'));
    await waitFor(() =>
      expect(markSarReviewedFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, paths: [TYPE_OPERATION] },
      }),
    );
    await waitFor(() => expect(within(rowOf(TYPE_OPERATION)).queryByTestId('sar-value-accept')).toBeNull());

    vi.mocked(markSarReviewedFn).mockResolvedValueOnce({
      sar: written(accepted, { [LIEU_NAISSANCE]: { reviewed: true }, [DATE_NAISSANCE]: { reviewed: true } }),
    });
    fireEvent.click(screen.getByTestId('sar-accept-all'));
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
    await waitFor(() => expect(within(rowOf(LIEU_NAISSANCE)).queryByTestId('sar-value-accept')).toBeNull());

    cleanup();
    const edited = written(draft, { [LIEU_NAISSANCE]: { value: 'Paris', origin: 'manual' } });
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar: edited });
    renderTab({ sar: draft, step: 'draft' });
    const lieu = within(await findRow(LIEU_NAISSANCE)).getByTestId<HTMLInputElement>('sar-field-input');
    fireEvent.change(lieu, { target: { value: 'Paris' } });
    fireEvent.blur(lieu);
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, fields: [{ path: LIEU_NAISSANCE, value: 'Paris' }] },
      }),
    );
    expect(await within(rowOf(LIEU_NAISSANCE)).findByTestId('sar-value-undo')).toBeTruthy();

    fireEvent.click(screen.getByTestId('sar-draft-back'));
    await waitFor(() => expect(screen.queryByTestId('sar-draft-back')).toBeNull());
    fireEvent.click(screen.getByTestId('sar-step-draft'));
    await findRow(LIEU_NAISSANCE);

    const undone = written(edited, { [LIEU_NAISSANCE]: { value: 'Lyon', origin: 'manual' } });
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar: undone });
    fireEvent.click(within(rowOf(LIEU_NAISSANCE)).getByTestId('sar-value-undo'));
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: { sarId: draft.id, version: edited.version, fields: [{ path: LIEU_NAISSANCE, value: 'Lyon' }] },
      }),
    );
    await waitFor(() => expect(within(rowOf(LIEU_NAISSANCE)).queryByTestId('sar-value-undo')).toBeNull());

    const date = within(rowOf(DATE_NAISSANCE)).getByTestId<HTMLInputElement>('sar-field-input');
    fireEvent.change(date, { target: { value: '01/04/1980' } });
    fireEvent.blur(date);
    expect(updateSarFieldsFn).toHaveBeenCalledTimes(2);

    const rejected = written(undone, { [DATE_NAISSANCE]: { value: '', cleared: true } });
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar: rejected });
    fireEvent.click(within(rowOf(DATE_NAISSANCE)).getByTestId('sar-value-reject'));
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: { sarId: draft.id, version: undone.version, fields: [{ path: DATE_NAISSANCE, value: '' }] },
      }),
    );

    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({
      sar: written(rejected, { [DATE_NAISSANCE]: { value: '1980-04-01', cleared: false } }),
    });
    fireEvent.click(await within(rowOf(DATE_NAISSANCE)).findByTestId('sar-value-undo'));
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: { sarId: draft.id, version: rejected.version, fields: [{ path: DATE_NAISSANCE, value: '1980-04-01' }] },
      }),
    );
  });

  it('sends the saved value picked or typed back while another one is being saved', async () => {
    const sexe = 'personnes.pp[pp-1].etatCivil.sexe';
    const sar = written(draft, { [sexe]: { value: 'SEX1' }, [LIEU_NAISSANCE]: { value: 'Lyon' } });
    const pick = async (code: string) => {
      fireEvent.click(within(rowOf(sexe)).getByTestId('sar-field-input'));
      fireEvent.click(await findRecord('select-option', 'data-option-value', code));
    };
    const lieu = () => within(rowOf(LIEU_NAISSANCE)).getByTestId<HTMLInputElement>('sar-field-input');
    const type = (value: string) => {
      fireEvent.change(lieu(), { target: { value } });
      fireEvent.blur(lieu());
    };
    renderTab({ sar, step: 'draft' });
    await findRow(sexe);

    let server = sar;
    for (const { path, first, back, shown } of [
      {
        path: sexe,
        first: ['SEX2', () => pick('SEX2')] as const,
        back: ['SEX1', () => pick('SEX1')] as const,
        shown: () => within(rowOf(sexe)).getByTestId('sar-field-input').textContent,
      },
      {
        path: LIEU_NAISSANCE,
        first: ['Paris', () => type('Paris')] as const,
        back: ['Lyon', () => fireEvent.change(lieu(), { target: { value: 'Lyon' } })] as const,
        shown: () => lieu().value,
      },
    ]) {
      vi.mocked(updateSarFieldsFn).mockClear();
      const saving = Promise.withResolvers<{ sar: Sar }>();
      const changed = written(server, { [path]: { value: first[0] } });
      server = written(changed, { [path]: { value: back[0] } });
      vi.mocked(updateSarFieldsFn).mockReturnValueOnce(saving.promise).mockResolvedValueOnce({ sar: server });
      await first[1]();
      await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(1));
      await back[1]();
      await act(async () => saving.resolve({ sar: changed }));
      if (path === LIEU_NAISSANCE) fireEvent.blur(lieu());
      await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(2));
      expect(vi.mocked(updateSarFieldsFn).mock.lastCall?.[0].data.fields).toEqual([{ path, value: back[0] }]);
      await waitFor(() => expect(shown()).toContain(back[0]));
    }
  });

  it('follows the server again after a Retry, and drops a failed save the analyst already undid', async () => {
    const sar = written(draft, { [LIEU_NAISSANCE]: { value: 'Lyon' } });
    const { queryClient } = renderTab({ sar, step: 'draft' });
    const input = within(await findRow(LIEU_NAISSANCE)).getByTestId<HTMLInputElement>('sar-field-input');
    const saved = written(sar, { [LIEU_NAISSANCE]: { value: 'Paris' } });
    vi.mocked(updateSarFieldsFn).mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({ sar: saved });
    fireEvent.change(input, { target: { value: 'Paris' } });
    fireEvent.blur(input);
    fireEvent.click(await screen.findByTestId('sar-save-retry'));
    await saveStatus('saved');
    const later = written(saved, { [LIEU_NAISSANCE]: { value: 'Nice' } });
    act(() => queryClient.setQueryData(['sar', 'declaration', draft.id], later));
    await waitFor(() => expect(input.value).toBe('Nice'));

    const failing = Promise.withResolvers<{ sar: Sar }>();
    vi.mocked(updateSarFieldsFn).mockReturnValueOnce(failing.promise);
    fireEvent.change(input, { target: { value: 'Metz' } });
    fireEvent.blur(input);
    await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(3));
    fireEvent.change(input, { target: { value: 'Nice' } });
    failing.reject(new Error('network'));
    await saveStatus('saved');
    expect(screen.queryByTestId('sar-save-retry')).toBeNull();
  });

  it.each(['before', 'after'])(
    'saves an "other" code picked back over a failed or pending one, with its precision, when Generate is clicked %s that one lands',
    async (order) => {
      const code = 'personnes.pp[pp-1].activite.numeroIdentification.type';
      const precision = 'personnes.pp[pp-1].activite.nomAutreTypeRegistre';
      const other = written(draft, { [code]: { value: 'RN6' }, [precision]: { value: 'Companies House' } });
      const plain = written(other, { [code]: { value: 'RN1' }, [precision]: { value: '' } });
      const pick = async (next: string) => {
        fireEvent.click(within(rowOf(code)).getByTestId('sar-field-input'));
        fireEvent.click(await findRecord('select-option', 'data-option-value', next));
        await waitFor(() => expect(within(rowOf(code)).getByTestId('sar-field-input').textContent).toContain(next));
      };
      const saving = Promise.withResolvers<{ sar: Sar }>();
      vi.mocked(updateSarFieldsFn)
        .mockRejectedValueOnce(new Error('network'))
        .mockReturnValueOnce(saving.promise)
        .mockResolvedValueOnce({
          sar: written(plain, { [code]: { value: 'RN6' }, [precision]: { value: 'Companies House' } }),
        });
      renderTab({ sar: other, step: 'draft' });
      await findRow(code);

      fireEvent.click(within(rowOf(code)).getByTestId('sar-field-input'));
      fireEvent.click(await findRecord('select-option', 'data-option-value', 'RN2'));
      await screen.findByTestId('sar-save-discard');
      await pick('RN6');
      expect(screen.queryByTestId('sar-save-discard')).toBeNull();

      await pick('RN1');
      await pick('RN6');
      if (order === 'before') fireEvent.click(screen.getByTestId('sar-export-generate'));
      await act(async () => saving.resolve({ sar: plain }));
      if (order === 'after') {
        await waitFor(() => expect(screen.getByTestId('sar-save-status').dataset['status']).not.toBe('saving'));
        fireEvent.click(screen.getByTestId('sar-export-generate'));
      }
      await waitFor(() => expect(createSarExportFn).toHaveBeenCalled());
      expect(vi.mocked(updateSarFieldsFn).mock.lastCall?.[0].data.fields).toEqual([
        { path: code, value: 'RN6' },
        { path: precision, value: 'Companies House' },
      ]);
    },
  );

  it('keeps the last pick for Retry when the same one had already failed', async () => {
    const sexe = 'personnes.pp[pp-1].etatCivil.sexe';
    const sar = written(draft, { [sexe]: { value: 'SEX1' } });
    const saves = [0, 1, 2].map(() => Promise.withResolvers<{ sar: Sar }>());
    for (const { promise } of saves) vi.mocked(updateSarFieldsFn).mockReturnValueOnce(promise);
    renderTab({ sar, step: 'draft' });
    await findRow(sexe);
    for (const next of ['SEX2', 'SEX1', 'SEX2']) {
      fireEvent.click(within(rowOf(sexe)).getByTestId('sar-field-input'));
      fireEvent.click(await findRecord('select-option', 'data-option-value', next));
    }
    saves[0]?.reject(new Error('network'));
    await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(2));
    saves[1]?.resolve({ sar: written(sar, {}) });
    await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(3));
    saves[2]?.reject(new Error('network'));
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar: written(sar, { [sexe]: { value: 'SEX2' } }) });
    fireEvent.click(await screen.findByTestId('sar-save-retry'));
    await waitFor(() => expect(within(rowOf(sexe)).getByTestId('sar-field-input').textContent).toContain('SEX2'));
    expect(vi.mocked(updateSarFieldsFn).mock.lastCall?.[0].data.fields).toEqual([{ path: sexe, value: 'SEX2' }]);
  });

  it('keeps a value typed while Undo is saving, for Retry when its own save fails', async () => {
    const sar = written(draft, { [LIEU_NAISSANCE]: { value: 'Lyon' } });
    const paris = written(sar, { [LIEU_NAISSANCE]: { value: 'Paris', origin: 'manual' } });
    const undoing = Promise.withResolvers<{ sar: Sar }>();
    vi.mocked(updateSarFieldsFn)
      .mockResolvedValueOnce({ sar: paris })
      .mockReturnValueOnce(undoing.promise)
      .mockRejectedValueOnce(new Error('network'));
    renderTab({ sar, step: 'draft' });
    const input = within(await findRow(LIEU_NAISSANCE)).getByTestId<HTMLInputElement>('sar-field-input');
    const type = (value: string) => {
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value } });
      fireEvent.blur(input);
    };
    type('Paris');
    fireEvent.click(await within(rowOf(LIEU_NAISSANCE)).findByTestId('sar-value-undo'));
    await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(2));
    type('Metz');
    undoing.resolve({ sar: written(paris, { [LIEU_NAISSANCE]: { value: 'Lyon' } }) });
    expect(await screen.findByTestId('sar-save-retry')).toBeTruthy();
    expect(input.value).toBe('Metz');
  });

  it.each(['lands', 'fails'])(
    'never saves again nor exports a precision changed back while Generate was saving it, when that save %s',
    async (outcome) => {
      const code = 'personnes.pp[pp-1].activite.numeroIdentification.type';
      const precision = 'personnes.pp[pp-1].activite.nomAutreTypeRegistre';
      const sar = written(draft, { [code]: { value: 'RN6' }, [precision]: { value: 'Companies House' } });
      const saving = Promise.withResolvers<{ sar: Sar }>();
      vi.mocked(updateSarFieldsFn).mockReturnValueOnce(saving.promise);
      renderTab({ sar, step: 'draft' });
      const input = within(await findRow(code)).getByTestId<HTMLInputElement>('sar-precision-input');
      fireEvent.change(input, { target: { value: 'Temporary' } });
      fireEvent.click(screen.getByTestId('sar-export-generate'));
      await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(1));
      fireEvent.change(input, { target: { value: 'Companies House' } });
      if (outcome === 'fails') saving.reject(new Error('network'));
      else saving.resolve({ sar: written(sar, { [precision]: { value: 'Temporary' } }) });
      await waitFor(() => expect(toast.error).toHaveBeenCalled());
      expect(input.value).toBe('Companies House');
      await waitFor(() => expect(screen.queryByTestId('sar-save-retry')).toBeNull());
      expect(createSarExportFn).not.toHaveBeenCalled();
    },
  );

  it('undoes a code with the precision it had, not an older one', async () => {
    const code = 'personnes.pp[pp-1].activite.numeroIdentification.type';
    const precision = 'personnes.pp[pp-1].activite.nomAutreTypeRegistre';
    const other = written(draft, { [code]: { value: 'RN6' }, [precision]: { value: 'Companies House' } });
    const first = written(other, { [code]: { value: 'RN1' }, [precision]: { value: '' } });
    const second = written(first, { [code]: { value: 'RN2' } });
    const saving = Promise.withResolvers<{ sar: Sar }>();
    vi.mocked(updateSarFieldsFn)
      .mockReturnValueOnce(saving.promise)
      .mockResolvedValueOnce({ sar: second })
      .mockResolvedValueOnce({ sar: written(second, { [code]: { value: 'RN1' } }) });
    renderTab({ sar: other, step: 'draft' });
    await findRow(code);
    for (const next of ['RN1', 'RN2']) {
      fireEvent.click(within(rowOf(code)).getByTestId('sar-field-input'));
      fireEvent.click(await findRecord('select-option', 'data-option-value', next));
      await waitFor(() => expect(within(rowOf(code)).getByTestId('sar-field-input').textContent).toContain(next));
    }
    saving.resolve({ sar: first });
    await saveStatus('saved');
    fireEvent.click(await within(rowOf(code)).findByTestId('sar-value-undo'));
    await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(3));
    expect(vi.mocked(updateSarFieldsFn).mock.lastCall?.[0].data.fields).toEqual([{ path: code, value: 'RN1' }]);
  });

  it('saves the codes picked, one or several, and an Other code only along with its precision', async () => {
    const pick = async (path: string, code: string) => {
      fireEvent.click(within(await findRow(path)).getByTestId('sar-field-input'));
      fireEvent.click(await findRecord('select-option', 'data-option-value', code));
    };
    const expectSaved = (fields: { path: string; value: string }[]) =>
      waitFor(() => expect(updateSarFieldsFn).toHaveBeenLastCalledWith({ data: expect.objectContaining({ fields }) }));
    vi.mocked(updateSarFieldsFn).mockResolvedValue({ sar: written(draft, {}) });
    renderTab({ sar: draft, step: 'draft' });
    const sexe = 'personnes.pp[pp-1].etatCivil.sexe';
    await pick(sexe, 'SEX3');
    await expectSaved([{ path: sexe, value: 'SEX3' }]);

    const nationalite = 'personnes.pp[pp-1].etatCivil.nationalite';
    const withNationality = written(draft, {}, { items: { ...draft.items, [nationalite]: ['nationalite-1'] } });
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({
      sar: written(withNationality, { [`${nationalite}[nationalite-1]`]: { value: 'FR' } }),
    });
    await pick(nationalite, 'FR');
    await expectSaved([{ path: `${nationalite}[+v0]`, value: 'FR' }]);
    expect(addSarItemFn).not.toHaveBeenCalled();
    vi.mocked(removeSarItemFn).mockResolvedValueOnce({ sar: withNationality });
    fireEvent.click(await findRecord('select-option', 'data-option-value', 'FR'));
    await waitFor(() =>
      expect(removeSarItemFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ item: `${nationalite}[nationalite-1]` }),
      }),
    );

    await pick(TYPE_OPERATION, 'OT11');
    const save = await within(rowOf(TYPE_OPERATION)).findByTestId<HTMLButtonElement>('sar-precision-save');
    expect(save.disabled).toBe(true);
    expect(updateSarFieldsFn).not.toHaveBeenLastCalledWith({
      data: expect.objectContaining({ fields: [{ path: TYPE_OPERATION, value: 'OT11' }] }),
    });
    fireEvent.change(within(rowOf(TYPE_OPERATION)).getByTestId('sar-precision-input'), {
      target: { value: 'Prélèvement' },
    });
    fireEvent.click(save);
    await expectSaved([
      { path: TYPE_OPERATION, value: 'OT11' },
      { path: 'work.transactions[transactions-1].autretypeOperation', value: 'Prélèvement' },
    ]);
  });

  it('adds and removes repeated items, nested ones included', async () => {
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
    fireEvent.click(within(rowOf('personnes.pp[pp-1].lienAutrePp')).getByTestId('sar-item-add'));
    await waitFor(() =>
      expect(addSarItemFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, container: 'personnes.pp[pp-1].lienAutrePp' },
      }),
    );

    const relation = await findRow('personnes.pp[pp-1].lienAutrePp[lienAutrePp-1].typeRelation');
    vi.mocked(addSarItemFn).mockResolvedValueOnce({ sar: written(withLink, {}) });
    fireEvent.click(within(relation).getByTestId('sar-item-add'));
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
    fireEvent.click(within(rowOf('personnes.pp[pp-1].etatCivil.prenom')).getByTestId('sar-value-add'));
    await waitFor(() =>
      expect(addSarItemFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ container: 'personnes.pp[pp-1].etatCivil.prenom' }),
      }),
    );

    vi.mocked(removeSarItemFn).mockResolvedValue({ sar: written(withLink, {}) });
    fireEvent.click(within(rowOf('personnes.pp[pp-1].etatCivil.prenom[prenom-1]')).getByTestId('sar-value-remove'));
    await waitFor(() =>
      expect(removeSarItemFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ item: 'personnes.pp[pp-1].etatCivil.prenom[prenom-1]' }),
      }),
    );
    fireEvent.click(getRecord('sar-item-remove', 'data-sar-path', 'personnes.pp[pp-1]'));
    await waitFor(() =>
      expect(removeSarItemFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ item: 'personnes.pp[pp-1]' }),
      }),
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

describe('Side panel, Questions, Re-check, and Review & file', () => {
  describe('a Question on several fields, answered one at a time', () => {
    const payeeOf = (index: number) => `work.transactions[transactions-${index}].beneficiaireLibre`;
    const ask = (id: string, text: string, paths: string[]): SarQuestion => ({
      id,
      kind: 'question',
      status: 'open',
      blocking: false,
      severity: null,
      paths,
      text,
      options: [],
    });
    const earlier = ask('5a700000-0000-4000-8000-0000000000a0', 'Where was the person born?', [LIEU_NAISSANCE]);
    const payees = ask('5a700000-0000-4000-8000-0000000000a1', 'Who received these payments?', [
      payeeOf(1),
      payeeOf(2),
      payeeOf(3),
    ]);
    const fieldLinks = (card: HTMLElement) =>
      within(card)
        .queryAllByTestId('sar-question-field')
        .map((link) => link.dataset['sarPath']);
    const type = (card: HTMLElement, value: string) =>
      fireEvent.change(within(card).getByTestId('sar-field-input'), {
        target: { value },
      });
    const typedIn = (card: HTMLElement) => within(card).getByTestId<HTMLInputElement>('sar-field-input').value;
    const submit = (card: HTMLElement) => fireEvent.click(within(card).getByTestId('sar-question-answer'));

    async function openPayees() {
      vi.mocked(listSarQuestionsFn).mockResolvedValue([earlier, payees]);
      renderTab({ sar: draft, step: 'draft' });
      fireEvent.change(await screen.findByTestId('sar-question-jump'), {
        target: { value: payees.id },
      });
      return findQuestionCard(payees.id);
    }

    it('drops each answered field, and leaves the card only after the last one', async () => {
      const card = await openPayees();
      expect(fieldLinks(card)).toEqual([payeeOf(1), payeeOf(2), payeeOf(3)]);

      let sar = draft;
      for (const [index, left] of [
        [1, [payeeOf(2), payeeOf(3)]],
        [2, [payeeOf(3)]],
      ] as const) {
        const version = sar.version;
        sar = written(sar, { [payeeOf(index)]: { value: `Payee ${index}`, humanValue: true } });
        vi.mocked(answerSarQuestionFn).mockResolvedValueOnce({ sar });
        type(card, `Payee ${index}`);
        submit(card);
        await waitFor(() => expect(fieldLinks(card)).toEqual(left));
        expect(answerSarQuestionFn).toHaveBeenLastCalledWith({
          data: { questionId: payees.id, version, value: `Payee ${index}`, path: payeeOf(index) },
        });
        expect(questionCard(payees.id)).toBe(card);
        expect(typedIn(card)).toBe('');
      }

      sar = written(sar, { [payeeOf(3)]: { value: 'Payee 3', humanValue: true } });
      vi.mocked(answerSarQuestionFn).mockResolvedValueOnce({ sar });
      vi.mocked(listSarQuestionsFn).mockResolvedValue([earlier]);
      type(card, 'Payee 3');
      submit(card);
      expect(await findQuestionCard(earlier.id)).toBeTruthy();
      expect(questionCard(payees.id)).toBeNull();
    });

    it('follows the Question the backend asks instead about the fields left, with what is typed meanwhile', async () => {
      const card = await openPayees();
      const replacement = ask('5a700000-0000-4000-8000-0000000000a2', 'Who received the other two payments?', [
        payeeOf(2),
        payeeOf(3),
      ]);
      vi.mocked(answerSarQuestionFn).mockResolvedValueOnce({
        sar: written(draft, { [payeeOf(1)]: { value: 'Payee 1', humanValue: true } }),
      });
      const refreshed = Promise.withResolvers<SarQuestion[]>();
      vi.mocked(listSarQuestionsFn).mockReturnValue(refreshed.promise);
      type(card, 'Payee 1');
      submit(card);
      await waitFor(() => expect(fieldLinks(card)).toEqual([payeeOf(2), payeeOf(3)]));
      type(card, 'Payee 2');
      refreshed.resolve([earlier, replacement]);
      const followed = await findQuestionCard(replacement.id);
      expect(typedIn(followed)).toBe('Payee 2');
      expect(questionCard(earlier.id)).toBeNull();

      fireEvent.click(screen.getByTestId('sar-questions-guided-toggle'));
      expect(await findQuestionCard(earlier.id)).toBeTruthy();
      fireEvent.click(screen.getByTestId('sar-questions-guided-toggle'));
      await waitFor(() => expect(questionCard(earlier.id)).toBeNull());
      expect(typedIn(await findQuestionCard(replacement.id))).toBe('Payee 2');
    });

    it.each([
      { name: 'selected', open: openPayees },
      {
        name: 'shown first',
        open: async () => {
          vi.mocked(listSarQuestionsFn).mockResolvedValue([payees]);
          renderTab({ sar: draft, step: 'draft' });
          return findQuestionCard(payees.id);
        },
      },
      {
        name: 'typed in after Show all',
        open: async () => {
          vi.mocked(listSarQuestionsFn).mockResolvedValue([earlier, payees]);
          renderTab({ sar: draft, step: 'draft' });
          fireEvent.click(await screen.findByTestId('sar-questions-guided-toggle'));
          return findQuestionCard(payees.id);
        },
      },
    ])('keeps a typed answer when a Draft edit replaces the Question $name', async ({ open }) => {
      const card = await open();
      const replacement = ask('5a700000-0000-4000-8000-0000000000a2', 'Who received the other two payments?', [
        payeeOf(1),
        payeeOf(2),
      ]);
      type(card, 'Payee 1');
      const sar = written(draft, { [payeeOf(3)]: { value: 'Payee 3', humanValue: true } });
      vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar });
      vi.mocked(listSarQuestionsFn).mockResolvedValue([earlier, replacement]);
      const input = within(rowOf(payeeOf(3))).getByTestId('sar-field-input');
      fireEvent.change(input, { target: { value: 'Payee 3' } });
      fireEvent.blur(input);

      const followed = await findQuestionCard(replacement.id);
      expect(typedIn(followed)).toBe('Payee 1');
      vi.mocked(answerSarQuestionFn).mockResolvedValueOnce({
        sar: written(sar, { [payeeOf(1)]: { value: 'Payee 1', humanValue: true } }),
      });
      submit(followed);
      await waitFor(() =>
        expect(answerSarQuestionFn).toHaveBeenLastCalledWith({
          data: { questionId: replacement.id, version: sar.version, value: 'Payee 1', path: payeeOf(1) },
        }),
      );
    });

    it('keeps a typed answer with its field when others change in the Draft', async () => {
      const card = await openPayees();
      type(card, 'Payee 1');
      let sar = draft;
      const editInDraft = (value: string) => {
        sar = written(sar, { [payeeOf(1)]: { value, humanValue: true } });
        vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar });
        const input = within(rowOf(payeeOf(1))).getByTestId('sar-field-input');
        fireEvent.change(input, { target: { value } });
        fireEvent.blur(input);
      };
      editInDraft('Typed in the Draft');
      await waitFor(() => expect(fieldLinks(card)).toEqual([payeeOf(2), payeeOf(3)]));
      expect(typedIn(card)).toBe('');

      type(card, 'Payee 2');
      editInDraft('');
      await waitFor(() => expect(fieldLinks(card)).toEqual([payeeOf(1), payeeOf(2), payeeOf(3)]));
      expect(typedIn(card)).toBe('Payee 2');
    });
  });

  it('refetches the Questions once a Re-check job ends', async () => {
    const runningReviewJob = adaptSarJob({
      ...jobRunningDto,
      id: REVIEW_JOB_ID,
      kind: 'review',
      status: 'running',
      done: 1,
      total: 3,
    });
    const doneReviewJob = adaptSarJob({
      ...jobRunningDto,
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
      severity: 'major',
      paths: [LIEU_NAISSANCE],
      text: 'The place of birth does not match the identity document.',
      options: [{ label: 'Keep Lyon' }],
    };

    vi.setSystemTime(new Date(runningReviewJob.updatedAt));
    vi.mocked(listSarQuestionsFn).mockResolvedValue([]);
    vi.mocked(startSarReviewCheckFn).mockResolvedValueOnce({ job: runningReviewJob });
    vi.mocked(getSarJobFn).mockResolvedValue(doneReviewJob);

    renderTab({ sar: draft, step: 'draft' });
    const recheckButton = await screen.findByTestId('sar-recheck');

    vi.mocked(getSarFn)
      .mockResolvedValueOnce({ ...draft, activeJobId: REVIEW_JOB_ID })
      .mockResolvedValue({ ...draft, version: draft.version + 1, activeJobId: null });
    fireEvent.click(recheckButton);

    await waitFor(() => expect(startSarReviewCheckFn).toHaveBeenCalledWith({ data: { sarId: draft.id } }));

    vi.mocked(listSarQuestionsFn).mockResolvedValue([findingQuestion]);
    await waitFor(() => expect(questionCard(findingQuestion.id)).not.toBeNull(), { timeout: 3500 });
  });

  it.each([false, true])('undoes an answered Question in one write (reopening it: %s)', async (questionUndo) => {
    const question: SarQuestion = {
      id: BLOCKING_QUESTION,
      kind: 'question',
      status: 'open',
      blocking: true,
      severity: 'blocking',
      paths: [LIEU_NAISSANCE],
      text: 'Confirm place of birth.',
      options: [],
    };
    const previous = draft.values[LIEU_NAISSANCE]!.value;
    const answered = written(draft, { [LIEU_NAISSANCE]: { value: 'Nice', origin: 'manual' } });
    vi.mocked(listSarQuestionsFn).mockResolvedValue([question]);
    vi.mocked(answerSarQuestionFn).mockResolvedValueOnce({ sar: answered });
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({
      sar: written(answered, { [LIEU_NAISSANCE]: { value: previous, origin: 'manual' } }),
    });
    vi.mocked(undoSarQuestionFn).mockResolvedValueOnce({ sar: written(answered, {}), question });
    renderTab({ sar: draft, step: 'draft', capabilities: on({ questionUndo }) });
    const panel = await screen.findByTestId('sar-side-panel');
    fireEvent.change(await within(panel).findByTestId('sar-field-input'), {
      target: { value: 'Nice' },
    });
    vi.mocked(listSarQuestionsFn).mockResolvedValue([]);
    fireEvent.click(within(panel).getByTestId('sar-question-answer'));
    fireEvent.click(await within(panel).findByTestId('sar-answer-undo'));
    const [used, unused] = questionUndo
      ? [undoSarQuestionFn, updateSarFieldsFn]
      : [updateSarFieldsFn, undoSarQuestionFn];
    await waitFor(() =>
      expect(used).toHaveBeenCalledWith({
        data: questionUndo
          ? { questionId: BLOCKING_QUESTION, version: answered.version }
          : { sarId: draft.id, version: answered.version, fields: [{ path: LIEU_NAISSANCE, value: previous }] },
      }),
    );
    expect(unused).not.toHaveBeenCalled();
  });
});

describe('SAR life cycle, with its proposed contract switched on', () => {
  const ALL_ON = on({ lifecycle: true, exportRecap: true, exportChecks: true, manualFiling: true });
  const passed = makeExport(EXPORT_NEW_ID, draft.version);
  const failed = makeExport(EXPORT_OLD_ID, draft.version - 1, {
    status: 'failed',
    errors: [{ message: "Element 'montant' is not a valid decimal.", line: 42, path: 'operations[0].montant' }],
  });
  const exported: Sar = { ...draft, exportsCount: 2, lastExportAt: passed.createdAt };

  beforeEach(() => {
    vi.mocked(listSarExportsFn).mockResolvedValue([passed, failed]);
    vi.mocked(getSarExportContentFn).mockResolvedValue('<declaration />');
    vi.mocked(getSarExportSnapshotFn).mockImplementation(async ({ data }) => ({
      exportId: data.exportId,
      version: data.exportId === passed.id ? passed.version : failed.version,
      formatKey: draft.formatKey,
      values: draft.values,
      items: draft.items,
      itemSources: draft.itemSources,
    }));
  });

  it('blocks cancellation on a failed Analysis save and cancels with the saved version on retry', async () => {
    const pending: Sar = { ...draft, status: 'pending', allowedActions: ['cancel'] };
    const text = 'Final analysis';
    const saved = { ...withAnalysis(pending, text), version: pending.version + 1 };
    const cancelled: Sar = { ...saved, status: 'cancelled', allowedActions: [], cancelReason: 'Duplicate' };
    vi.mocked(updateSarStructuredContextFn)
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue({ sar: saved });
    renderTab({ sar: pending, step: 'draft', tab: 'context', capabilities: ALL_ON });
    const analysis = await screen.findByTestId('sar-context-analysis');
    fireEvent.change(analysis, { target: { value: text } });
    fireEvent.click(screen.getByTestId('sar-cancel'));
    fireEvent.change(await screen.findByTestId('sar-cancel-reason'), { target: { value: 'Duplicate' } });
    const confirm = screen.getByTestId('sar-cancel-submit');
    fireEvent.click(confirm);
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(transitionSarFn).not.toHaveBeenCalled();

    vi.mocked(transitionSarFn).mockResolvedValueOnce({ sar: cancelled });
    vi.mocked(listCaseSarsFn).mockResolvedValue([summaryOf(cancelled)]);
    vi.mocked(getSarFn).mockResolvedValue(cancelled);
    fireEvent.click(confirm);
    await waitFor(() =>
      expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'draft', tab: 'context', sar: pending.id }),
    );
    expect(transitionSarFn).toHaveBeenCalledWith({
      data: { action: 'cancel', sarId: pending.id, version: saved.version, reason: 'Duplicate' },
    });
  });

  it('files only an eligible export, and reuses the uploaded proof on retry', async () => {
    const current: Sar = { ...exported, status: 'pending', allowedActions: ['file', 'cancel'] };
    const onCaseChanged = vi.fn();
    renderTab({ sar: current, step: 'review', capabilities: ALL_ON, onCaseChanged });

    fireEvent.click(await screen.findByTestId('sar-review-tab-download'));
    fireEvent.click(await findRecord('sar-export-select', 'data-sar-export', failed.id));
    await waitFor(() => expect(screen.getByTestId<HTMLButtonElement>('sar-file').disabled).toBe(true));
    fireEvent.click(getRecord('sar-export-select', 'data-sar-export', passed.id));
    await waitFor(() => expect(screen.getByTestId<HTMLButtonElement>('sar-file').disabled).toBe(false));
    fireEvent.click(screen.getByTestId('sar-file'));
    fireEvent.change(await screen.findByTestId('sar-filing-receipt'), { target: { value: ' TRF-1 ' } });
    const proof = new File(['%PDF'], 'ar.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByTestId('sar-filing-acknowledgment'), { target: { files: [proof] } });

    const acknowledgment = { id: '5a700000-0000-4000-8000-000000000301', fileName: 'ar.pdf', size: 4, createdAt: '' };
    vi.mocked(uploadSarAcknowledgmentFn)
      .mockResolvedValueOnce({ error: 'sar_version_conflict', issues: [] })
      .mockResolvedValue({ acknowledgment });
    fireEvent.click(screen.getByTestId('sar-filing-submit'));
    expect(await screen.findByTestId('sar-filing-error')).toBeTruthy();
    expect(onCaseChanged).toHaveBeenCalledOnce();
    expect(listSarExportsFn).toHaveBeenCalledTimes(2);
    expect(transitionSarFn).not.toHaveBeenCalled();

    vi.mocked(transitionSarFn).mockRejectedValueOnce(new Error('network'));
    fireEvent.click(screen.getByTestId('sar-filing-submit'));
    expect(await screen.findByTestId('sar-filing-error')).toBeTruthy();

    const filedSar = makeFiledSar(current, {
      receiptReference: 'TRF-1',
      filedAt: Temporal.Now.plainDateISO().toString(),
      acknowledgment,
    });
    vi.mocked(listCaseSarsFn).mockResolvedValue([summaryOf(filedSar)]);
    vi.mocked(transitionSarFn).mockResolvedValueOnce({ sar: filedSar });
    vi.mocked(getSarFn).mockResolvedValue(filedSar);
    fireEvent.click(screen.getByTestId('sar-filing-submit'));
    await waitFor(() => expect(screen.queryByTestId('sar-filing-submit')).toBeNull());
    expect(uploadSarAcknowledgmentFn).toHaveBeenCalledTimes(2);
    expect(transitionSarFn).toHaveBeenCalledTimes(2);
    expect(transitionSarFn).toHaveBeenLastCalledWith({
      data: {
        action: 'file',
        sarId: draft.id,
        version: draft.version,
        exportId: passed.id,
        receiptReference: 'TRF-1',
        filedAt: Temporal.Now.plainDateISO().toString(),
        acknowledgmentId: acknowledgment.id,
      },
    });
    expect(onCaseChanged).toHaveBeenCalled();
  });

  it('files without an acknowledgment of receipt, which is optional', async () => {
    const current: Sar = { ...exported, status: 'pending', allowedActions: ['file', 'cancel'] };
    renderTab({ sar: current, step: 'review', capabilities: ALL_ON });

    fireEvent.click(await screen.findByTestId('sar-review-tab-download'));
    const fileButton = await screen.findByTestId<HTMLButtonElement>('sar-file');
    await waitFor(() => expect(fileButton.disabled).toBe(false));
    fireEvent.click(fileButton);
    const submit = await screen.findByTestId<HTMLButtonElement>('sar-filing-submit');
    expect(submit.disabled).toBe(true);
    fireEvent.change(screen.getByTestId('sar-filing-receipt'), { target: { value: 'TRF-2' } });
    expect(submit.disabled).toBe(false);

    vi.mocked(transitionSarFn).mockRejectedValueOnce(new Error('network'));
    fireEvent.click(submit);
    expect(await screen.findByTestId('sar-filing-error')).toBeTruthy();

    const filedSar = makeFiledSar(current, {
      receiptReference: 'TRF-2',
      filedAt: Temporal.Now.plainDateISO().toString(),
      acknowledgment: null,
    });
    vi.mocked(listCaseSarsFn).mockResolvedValue([summaryOf(filedSar)]);
    vi.mocked(transitionSarFn).mockResolvedValueOnce({ sar: filedSar });
    vi.mocked(getSarFn).mockResolvedValue(filedSar);
    fireEvent.click(submit);
    await waitFor(() => expect(screen.queryByTestId('sar-filing-submit')).toBeNull());
    expect(uploadSarAcknowledgmentFn).not.toHaveBeenCalled();
    expect(transitionSarFn).toHaveBeenLastCalledWith({
      data: {
        action: 'file',
        sarId: draft.id,
        version: draft.version,
        exportId: passed.id,
        receiptReference: 'TRF-2',
        filedAt: Temporal.Now.plainDateISO().toString(),
      },
    });
  });
});

describe('MAR-2547: Documents, Structured context and Complement', () => {
  const BLOCK2_ON = on({
    lifecycle: true,
    exportRecap: true,
    exportChecks: true,
    manualFiling: true,
    documents: true,
    complement: true,
  });
  const latestExport = makeExport(EXPORT_NEW_ID, draft.version);
  const exported: Sar = { ...draft, exportsCount: 1, lastExportAt: latestExport.createdAt };
  const FILE_A = '5a700000-0000-4000-8000-000000000401';
  const FILE_B = '5a700000-0000-4000-8000-000000000402';
  const FILE_UPLOADED = '5a700000-0000-4000-8000-000000000403';
  const COMPLEMENT_SAR_ID = '5a700000-0000-4000-8000-000000000501';

  beforeEach(() => {
    vi.mocked(listSarExportsFn).mockResolvedValue([latestExport]);
    vi.mocked(getSarExportContentFn).mockResolvedValue('<declaration/>');
    vi.mocked(getSarExportSnapshotFn).mockResolvedValue({
      exportId: latestExport.id,
      version: draft.version,
      formatKey: draft.formatKey,
      values: draft.values,
      items: draft.items,
      itemSources: draft.itemSources,
    });
  });

  it('saves document details, enforces limits, and retries a failed link without re-uploading', async () => {
    const baseDocs: SarDocumentsState = {
      version: draft.version,
      frozen: false,
      deliveryModes: ['embedded_xml', 'listed_only'],
      exportInvalidated: false,
      constraints: {
        maxCount: 2,
        maxFileSizeBytes: 5_000_000,
        maxTotalSizeBytes: 10_000_000,
        allowedMimeTypes: ['application/pdf'],
        labelMaxLength: 30,
        typeCodeList: {
          name: 'liste_ref_piece_jointe',
          codes: [
            { code: 'TA1', label: 'Bank statement' },
            { code: 'TA2', label: 'National ID card' },
          ],
        },
        identityTypeCodes: ['TA2', 'TA3', 'TA5'],
      },
      documents: [
        makeDoc(FILE_A, 'id-scan.pdf', {
          selected: true,
          deliveryMode: 'embedded_xml',
          attachmentType: 'TA1',
          label: 'Scan',
        }),
        makeDoc(FILE_B, 'notes.txt', { mimeType: 'text/plain', size: 500, source: 'comment' }),
      ],
    };
    const pending: Sar = { ...exported, status: 'pending', allowedActions: ['file'] };
    vi.mocked(listSarDocumentsFn).mockResolvedValue(baseDocs);

    renderTab({ sar: pending, step: 'review', capabilities: BLOCK2_ON });
    fireEvent.click(await screen.findByTestId('sar-review-tab-documents'));
    const unsupported = await findRecord('sar-document-select', 'data-sar-document', FILE_B);
    expect(unsupported.hasAttribute('disabled')).toBe(true);

    // Selecting an identity attachment type reveals conditional identity details and requires document number.
    fireEvent.change(screen.getByTestId('sar-document-type'), { target: { value: 'TA2' } });
    const saveDetails = screen.getByTestId<HTMLButtonElement>('sar-document-save');
    expect(saveDetails.disabled).toBe(true);
    fireEvent.change(screen.getByTestId('sar-document-documentNumber'), { target: { value: 'ID-9988' } });
    expect(saveDetails.disabled).toBe(false);

    const afterDetailsDocs: SarDocumentsState = {
      ...baseDocs,
      exportInvalidated: true,
      documents: [
        {
          ...baseDocs.documents[0]!,
          attachmentType: 'TA2',
          identityDetails: {
            documentNumber: 'ID-9988',
            issuingAuthority: '',
            issuingCountry: '',
            issueDate: '',
            expiryDate: '',
          },
        },
        baseDocs.documents[1]!,
      ],
    };
    vi.mocked(updateSarDocumentsFn).mockResolvedValueOnce({ sar: pending, documents: afterDetailsDocs });
    vi.mocked(listSarDocumentsFn).mockResolvedValue(afterDetailsDocs);
    fireEvent.click(saveDetails);
    await waitFor(() => expect(updateSarDocumentsFn).toHaveBeenCalledTimes(1));
    expect(await screen.findByTestId('sar-regenerate-export')).toBeTruthy();
    expect(screen.getByTestId<HTMLButtonElement>('sar-file').disabled).toBe(true);

    // Add document: upload succeeds, link fails, retry links WITHOUT re-uploading.
    const pdf = new File(['%PDF'], 'wire.pdf', { type: 'application/pdf' });
    vi.mocked(uploadSarCaseDocumentFn).mockResolvedValueOnce({ caseFileId: FILE_UPLOADED, fileName: 'wire.pdf' });
    vi.mocked(updateSarDocumentsFn).mockRejectedValueOnce(new Error('link failed'));
    fireEvent.change(screen.getByTestId('sar-document-file'), { target: { files: [pdf] } });
    const retryLink = await screen.findByTestId('sar-document-retry-link');
    expect(uploadSarCaseDocumentFn).toHaveBeenCalledTimes(1);

    const linkedDocs: SarDocumentsState = {
      ...afterDetailsDocs,
      documents: [
        ...afterDetailsDocs.documents,
        makeDoc(FILE_UPLOADED, 'wire.pdf', {
          size: 4,
          source: 'uploaded',
          selected: true,
          deliveryMode: 'embedded_xml',
        }),
      ],
    };
    vi.mocked(updateSarDocumentsFn).mockResolvedValueOnce({ sar: pending, documents: linkedDocs });
    vi.mocked(listSarDocumentsFn).mockResolvedValue(linkedDocs);
    fireEvent.click(retryLink);
    await waitFor(() => expect(screen.queryByTestId('sar-document-retry-link')).toBeNull());
    expect(uploadSarCaseDocumentFn).toHaveBeenCalledTimes(1);

    // Regenerating the report directly from the export-invalidated callout clears the warning.
    const refreshedExport = makeExport('5a700000-0000-4000-8000-000000000499', pending.version);
    vi.mocked(createSarExportFn).mockResolvedValueOnce({ export: refreshedExport });
    vi.mocked(listSarExportsFn).mockResolvedValue([refreshedExport, latestExport]);
    vi.mocked(listSarDocumentsFn).mockResolvedValue({ ...linkedDocs, exportInvalidated: false });
    fireEvent.click(screen.getByTestId('sar-regenerate-export'));
    await waitFor(() => expect(screen.queryByTestId('sar-regenerate-export')).toBeNull());
    expect(createSarExportFn).toHaveBeenCalledWith({ data: { sarId: pending.id, version: pending.version } });
  });

  it('edits, saves, accepts and rewrites Analysis and Actions independently and respects read-only', async () => {
    const section = (text: string, maxLength: number) => ({
      text,
      draftText: text || null,
      origin: 'llm' as const,
      reviewed: false,
      humanValue: false,
      maxLength,
      updatedAt: null,
    });
    const sarWithContext: Sar = {
      ...draft,
      status: 'pending',
      structuredContext: {
        analysis: section('', 15000),
        actions: section('Draft actions taken', 8000),
        composedMaxLength: 23000,
        composedLength: null,
        rewriteSupported: true,
      },
    };
    renderTab({
      sar: sarWithContext,
      step: 'draft',
      tab: 'context',
      capabilities: BLOCK2_ON,
    });

    const analysisBox = await screen.findByTestId<HTMLTextAreaElement>('sar-context-analysis');
    const actionsBox = screen.getByTestId<HTMLTextAreaElement>('sar-context-actions');
    // The Analysis section is the only source of the Analysis: empty here.
    expect(analysisBox.value).toBe('');
    expect(actionsBox.value).toBe('Draft actions taken');

    // Edit both sections, then save Analysis independently without losing Actions' unsaved edit.
    fireEvent.change(analysisBox, { target: { value: 'Updated analysis facts' } });
    fireEvent.change(actionsBox, { target: { value: 'Blocked outgoing transfers' } });
    const afterAnalysis: Sar = {
      ...sarWithContext,
      version: sarWithContext.version + 1,
      structuredContext: {
        ...sarWithContext.structuredContext!,
        analysis: {
          ...sarWithContext.structuredContext!.analysis,
          text: 'Updated analysis facts',
          origin: 'manual',
          humanValue: true,
        },
      },
    };
    vi.mocked(updateSarStructuredContextFn).mockResolvedValueOnce({ sar: afterAnalysis });
    const analysisSection = analysisBox.closest<HTMLElement>('[data-sar-context-section="analysis"]')!;
    fireEvent.click(within(analysisSection).getByTestId('sar-context-save'));
    await waitFor(() =>
      expect(updateSarStructuredContextFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: sarWithContext.version, section: 'analysis', text: 'Updated analysis facts' },
      }),
    );
    expect(actionsBox.value).toBe('Blocked outgoing transfers');

    // Request a Case Agent rewrite on Actions: never overwrites until confirmed.
    vi.mocked(rewriteSarStructuredContextSectionFn).mockResolvedValueOnce({
      proposal: { section: 'actions', proposedText: 'Account restricted and RFI issued.', rationale: 'More concise.' },
    });
    const actionsSection = actionsBox.closest<HTMLElement>('[data-sar-context-section="actions"]')!;
    fireEvent.click(within(actionsSection).getByTestId('sar-context-rewrite'));
    const applyProposal = await within(actionsSection).findByTestId('sar-context-apply-proposal');
    expect(actionsBox.value).toBe('Blocked outgoing transfers');

    const afterApply: Sar = {
      ...afterAnalysis,
      version: afterAnalysis.version + 1,
      structuredContext: {
        ...afterAnalysis.structuredContext!,
        actions: {
          ...afterAnalysis.structuredContext!.actions!,
          text: 'Account restricted and RFI issued.',
          origin: 'manual',
          humanValue: true,
        },
      },
    };
    vi.mocked(updateSarStructuredContextFn).mockResolvedValueOnce({ sar: afterApply });
    fireEvent.click(applyProposal);
    await waitFor(() =>
      expect(updateSarStructuredContextFn).toHaveBeenLastCalledWith({
        data: {
          sarId: draft.id,
          version: afterAnalysis.version,
          section: 'actions',
          text: 'Account restricted and RFI issued.',
        },
      }),
    );
    await waitFor(() => expect(actionsBox.value).toBe('Account restricted and RFI issued.'));

    cleanup();
    renderTab({
      sar: { ...afterApply, status: 'filed' },
      summaries: [summaryOf(draft)],
      step: 'draft',
      tab: 'context',
      capabilities: BLOCK2_ON,
    });
    expect((await screen.findByTestId<HTMLTextAreaElement>('sar-context-actions')).disabled).toBe(true);
    expect(screen.queryByTestId('sar-context-rewrite')).toBeNull();
  });

  it('drafts a complement linked to the Filed SAR', async () => {
    const filedSar = makeFiledSar(exported, { allowedActions: ['draft_complement'] });
    const complementSar: Sar = {
      ...draft,
      id: COMPLEMENT_SAR_ID,
      status: 'pending',
      allowedActions: ['cancel'],
      complementOfId: filedSar.id,
      complementOfReceiptReference: 'ERMES-2026-001',
    };

    const onCaseChanged = vi.fn();
    renderTab({
      sar: filedSar,
      summaries: [summaryOf(filedSar)],
      step: 'review',
      onCaseChanged,
      capabilities: { ...BLOCK2_ON, documents: false },
    });
    fireEvent.click(await screen.findByTestId('sar-history-open'));

    const panel = await screen.findByTestId('sar-side-panel');
    const draftComplement = await within(panel).findByTestId('sar-draft-complement');
    vi.mocked(createSarFn).mockResolvedValueOnce(complementSar);
    vi.mocked(listCaseSarsFn).mockResolvedValue([summaryOf(complementSar), summaryOf(filedSar)]);
    vi.mocked(getSarFn).mockImplementation(async ({ data }) =>
      data.sarId === COMPLEMENT_SAR_ID ? complementSar : filedSar,
    );
    fireEvent.click(draftComplement);

    await waitFor(() =>
      expect(createSarFn).toHaveBeenCalledWith({
        data: { caseId: filedSar.caseId, formatKey: filedSar.formatKey, complementOf: filedSar.id },
      }),
    );
    expect(onCaseChanged).toHaveBeenCalled();
  });
});

describe('Keyboard shortcuts', () => {
  const mod = MOD;
  type Modifiers = { shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean };
  function press(key: string, code: string, modifiers: Modifiers = {}, target?: Element | Document) {
    const at = target ?? document.activeElement ?? document;
    fireEvent.keyDown(at, { key, code, ...modifiers });
    fireEvent.keyUp(at, { key, code, ...modifiers });
  }
  function focusOn(element: HTMLElement) {
    act(() => element.focus());
  }
  async function renderDraft() {
    renderTab({ sar: draft, step: 'draft' });
    await findRow(LIEU_NAISSANCE);
  }

  it('accepts with Enter, rejects with R and undoes with U the active field', async () => {
    await renderDraft();
    vi.mocked(markSarReviewedFn).mockResolvedValueOnce({
      sar: written(draft, { [LIEU_NAISSANCE]: { reviewed: true } }),
    });
    focusOn(await findRow(LIEU_NAISSANCE));
    press('Enter', 'Enter');
    await waitFor(() =>
      expect(markSarReviewedFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, paths: [LIEU_NAISSANCE] },
      }),
    );
    await waitFor(() => expect(within(rowOf(LIEU_NAISSANCE)).queryByTestId('sar-value-accept')).toBeNull());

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
    await within(rowOf(DATE_NAISSANCE)).findByTestId('sar-value-undo');

    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({
      sar: written(rejected, { [DATE_NAISSANCE]: { value: '1980-04-01', cleared: false } }),
    });
    press('u', 'KeyU');
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: { sarId: draft.id, version: rejected.version, fields: [{ path: DATE_NAISSANCE, value: '1980-04-01' }] },
      }),
    );
  });

  it('ignores rejection after collapsing the active field’s section', async () => {
    await renderDraft();
    focusOn(await findRow(LIEU_NAISSANCE));
    fireEvent.click(document.getElementById('sar-node-personnes-content-toggle')!);
    press('r', 'KeyR');
    expect(updateSarFieldsFn).not.toHaveBeenCalled();
  });

  it('selects a field with X and a section with A, accepts the selection with Enter, and clears it with Shift+A', async () => {
    await renderDraft();
    focusOn(await findRow(LIEU_NAISSANCE));
    press('x', 'KeyX');
    await screen.findByTestId('sar-selection-accept');
    press('x', 'KeyX');
    await waitFor(() => expect(screen.queryByTestId('sar-selection-accept')).toBeNull());

    // AZERTY has A at the US Q.
    press('q', 'KeyA');
    expect(screen.queryByTestId('sar-selection-accept')).toBeNull();
    press('a', 'KeyQ');
    const sectionFields = [
      'personnes.pp[pp-1].etatCivil.prenom[prenom-1]',
      'personnes.pp[pp-1].etatCivil.sexe',
      DATE_NAISSANCE,
      LIEU_NAISSANCE,
      'personnes.pp[pp-1].referencesFinancieres.referenceFinanciereIban[referenceFinanciereIban-1].lien',
      'personnes.pp[pp-1].referencesFinancieres.referenceFinanciereIban[referenceFinanciereIban-1].iban',
    ];
    await screen.findByTestId('sar-selection-accept');
    press('A', 'KeyA', { shiftKey: true });
    await waitFor(() => expect(screen.queryByTestId('sar-selection-accept')).toBeNull());

    press('a', 'KeyA');
    await screen.findByTestId('sar-selection-accept');
    vi.mocked(markSarReviewedFn).mockRejectedValueOnce(new Error('Network failure'));
    press('Enter', 'Enter');
    await saveStatus('error');
    expect(screen.getByTestId('sar-selection-accept')).toBeTruthy();
    vi.mocked(markSarReviewedFn).mockResolvedValueOnce({ sar: draft });
    press('Enter', 'Enter');
    await waitFor(() => expect(markSarReviewedFn).toHaveBeenCalledTimes(2));
    expect(vi.mocked(markSarReviewedFn).mock.lastCall?.[0].data.paths).toEqual(expect.arrayContaining(sectionFields));
    expect(vi.mocked(markSarReviewedFn).mock.lastCall?.[0].data.paths).toHaveLength(sectionFields.length);
    await waitFor(() => expect(screen.queryByTestId('sar-selection-accept')).toBeNull());
  });

  it("picks a Question's answers with 1–9 only while the Question has focus", async () => {
    await renderDraft();
    const nationality = await findRow('personnes.pp[pp-1].etatCivil.nationalite');
    const option = nationality.querySelector<HTMLElement>('[data-sar-question-option]');
    if (!option) throw new Error('no option in the Draft');
    press('2', 'Digit2');
    focusOn(rowOf(LIEU_NAISSANCE));
    press('2', 'Digit2');
    expect(chooseSarQuestionOptionFn).not.toHaveBeenCalled();

    vi.mocked(chooseSarQuestionOptionFn).mockResolvedValueOnce({ sar: written(draft, {}, { todos: [] }) });
    focusOn(option);
    press('é', 'Digit2');
    await waitFor(() =>
      expect(chooseSarQuestionOptionFn).toHaveBeenCalledWith({
        data: { questionId: NATIONALITY_QUESTION, version: draft.version, optionIndex: 1 },
      }),
    );
  });

  it('runs the primary action with Mod+Enter and goes to the previous step with Mod+ArrowLeft', async () => {
    vi.mocked(generateSarFn).mockReturnValue(new Promise(() => undefined));
    renderTab({ sar: analysed });
    const generate = (await screen.findAllByTestId<HTMLButtonElement>('sar-generate'))[0]!;
    await waitFor(() => expect(generate.disabled).toBe(false));
    press('ArrowLeft', 'ArrowLeft', mod);
    expect(onSearchChange).not.toHaveBeenCalled();
    press('Enter', 'Enter', mod);
    await waitFor(() => expect(generateSarFn).toHaveBeenCalledTimes(1));

    cleanup();
    vi.mocked(createSarExportFn).mockReturnValue(new Promise(() => undefined));
    await renderDraft();
    focusOn(screen.getByTestId('sar-draft-back'));
    press('Enter', 'Enter', mod);
    await waitFor(() => expect(createSarExportFn).toHaveBeenCalledTimes(1));
    press('ArrowLeft', 'ArrowLeft', mod);
    await waitFor(() => expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'inputs' }));
  });

  it('changes nothing in the SAR from a focused text field or while a dialog is open', async () => {
    await renderDraft();
    focusOn(within(rowOf(LIEU_NAISSANCE)).getByTestId('sar-field-input'));
    press('r', 'KeyR');
    press('o', 'KeyO');
    press('Enter', 'Enter', mod);

    focusOn(rowOf(LIEU_NAISSANCE));
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    document.body.append(dialog);
    press('r', 'KeyR', {}, document);
    dialog.remove();
    expect(updateSarFieldsFn).not.toHaveBeenCalled();
    expect(createSarExportFn).not.toHaveBeenCalled();
    expect(onGoToCase).not.toHaveBeenCalled();

    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar: draft });
    press('r', 'KeyR');
    await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(1));
  });
});

describe('MAR-2548: Case Agent pre-fill, chat, Warning triage and Audit trail', () => {
  const PREFILL_JOB_ID = '5a700000-0000-4000-8000-000000000601';
  const MESSAGE_ID = '5a700000-0000-4000-8000-000000000602';
  const SUGGESTED_QUESTION = '5a700000-0000-4000-8000-000000000603';
  const prefilled: Sar = { ...analysed, prefill: { jobId: PREFILL_JOB_ID, status: 'done', error: null } };
  const blockingBeforeDraft: SarQuestion = {
    id: SUGGESTED_QUESTION,
    kind: 'question',
    status: 'open',
    blocking: true,
    severity: 'blocking',
    paths: [],
    text: 'Is tx-1003 part of the suspicion?',
    options: [],
    reason: 'Same counterparty as tx-1001.',
    objects: [{ table: 'transactions', objectId: 'tx-1003' }],
  };
  it('blocks Generate on a blocking Question asked before the first Draft', async () => {
    vi.mocked(listSarQuestionsFn).mockResolvedValue([blockingBeforeDraft]);
    renderTab({ sar: prefilled, capabilities: on({ prefill: true }) });
    await findQuestionCard(blockingBeforeDraft.id);
    for (const generate of screen.getAllByTestId<HTMLButtonElement>('sar-generate')) {
      expect(generate.disabled).toBe(true);
    }
  });

  it('asks the Case Agent about the focused Fact, applies a proposal only after confirmation, refuses another, and refetches on a stale version', async () => {
    const proposal = {
      id: 'set-place',
      label: 'Set place of birth',
      kind: 'set_values' as const,
      status: 'proposed' as const,
      changes: [{ path: LIEU_NAISSANCE, from: 'Lyon', to: 'Lyon 3e', replacesHumanValue: false }],
      object: null,
      section: null,
      text: null,
    };
    const reply = {
      id: MESSAGE_ID,
      role: 'agent' as const,
      text: 'The ID document says Lyon 3e.',
      path: LIEU_NAISSANCE,
      sources: [
        {
          kind: 'object' as const,
          label: 'tx-1001',
          object: { table: 'transactions', objectId: 'tx-1001' },
          reference: null,
        },
      ],
      proposedActions: [proposal],
      createdAt: '2026-12-15T09:00:00Z',
    };
    vi.mocked(listSarMessagesFn).mockResolvedValue([reply]);
    vi.mocked(postSarMessageFn).mockResolvedValue({ messages: [] });
    renderTab({ sar: draft, step: 'draft', capabilities: on({ chat: true }) });
    const panel = await screen.findByTestId('sar-side-panel');
    const card = await within(panel).findByTestId('sar-proposal');

    fireEvent.focus(rowOf(LIEU_NAISSANCE).querySelector<HTMLElement>('input, button')!);
    const input = within(panel).getByTestId<HTMLTextAreaElement>('sar-chat-input');
    fireEvent.change(input, { target: { value: 'Why Lyon?' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() =>
      expect(postSarMessageFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, text: 'Why Lyon?', path: LIEU_NAISSANCE },
      }),
    );
    await waitFor(() => expect(input.value).toBe(''));
    fireEvent.click(within(panel).getByTestId('sar-chat-clear-scope'));
    fireEvent.change(input, { target: { value: 'Draft kept' } });
    const [suggestion] = within(panel).getAllByTestId<HTMLButtonElement>('sar-chat-suggestion');
    if (!suggestion) throw new Error('no suggestion');
    fireEvent.click(suggestion);
    await waitFor(() =>
      expect(postSarMessageFn).toHaveBeenLastCalledWith({
        data: { sarId: draft.id, version: draft.version, text: suggestion.textContent },
      }),
    );
    await waitFor(() => expect(suggestion.disabled).toBe(false));
    expect(input.value).toBe('Draft kept');
    fireEvent.click(within(panel).getByTestId('sar-ask-about'));
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() =>
      expect(postSarMessageFn).toHaveBeenLastCalledWith({
        data: { sarId: draft.id, version: draft.version, text: 'Draft kept', path: LIEU_NAISSANCE },
      }),
    );

    fireEvent.click(within(card).getByTestId('sar-proposal-apply'));
    expect(decideSarMessageActionFn).not.toHaveBeenCalled();
    const accepted = written(draft, { [LIEU_NAISSANCE]: { value: 'Lyon 3e', origin: 'llm' } });
    vi.mocked(decideSarMessageActionFn).mockResolvedValueOnce({
      message: { ...reply, proposedActions: [{ ...proposal, status: 'accepted' }] },
      sar: accepted,
    });
    fireEvent.click(within(card).getByTestId('sar-inline-confirm'));
    await waitFor(() =>
      expect(decideSarMessageActionFn).toHaveBeenCalledWith({
        data: {
          sarId: draft.id,
          version: draft.version,
          messageId: MESSAGE_ID,
          actionId: proposal.id,
          decision: 'accept',
        },
      }),
    );
    await waitFor(() =>
      expect(within(rowOf(LIEU_NAISSANCE)).getByTestId<HTMLInputElement>('sar-field-input').value).toBe('Lyon 3e'),
    );
    cleanup();

    vi.mocked(decideSarMessageActionFn).mockReset();
    vi.mocked(decideSarMessageActionFn).mockResolvedValueOnce({ error: 'sar_version_conflict', issues: [] });
    renderTab({ sar: draft, step: 'draft', capabilities: on({ chat: true }) });
    const staleCard = await screen.findByTestId('sar-proposal');
    vi.mocked(listSarMessagesFn).mockClear();
    fireEvent.click(within(staleCard).getByTestId('sar-proposal-refuse'));
    await waitFor(() =>
      expect(decideSarMessageActionFn).toHaveBeenCalledWith({
        data: {
          sarId: draft.id,
          version: draft.version,
          messageId: MESSAGE_ID,
          actionId: proposal.id,
          decision: 'refuse',
        },
      }),
    );
    await waitFor(() => expect(listSarMessagesFn).toHaveBeenCalled());
    cleanup();

    renderTab({
      sar: { ...draft, status: 'filed' },
      summaries: [summaryOf(draft)],
      step: 'draft',
      capabilities: on({ chat: true, lifecycle: true }),
    });
    const locked = await screen.findByTestId('sar-proposal');
    expect(within(locked).queryByTestId('sar-proposal-apply')).toBeNull();
  });

  it('uses a ranked alternative only after confirming the replacement', async () => {
    const withAlternatives: Sar = {
      ...draft,
      values: {
        ...draft.values,
        [LIEU_NAISSANCE]: {
          ...draft.values[LIEU_NAISSANCE]!,
          alternatives: [
            { value: 'Lyon 3e', label: null, confidence: 'medium' },
            { value: 'Villeurbanne', label: null, confidence: 'low' },
          ],
        },
      },
    };
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({
      sar: written(withAlternatives, { [LIEU_NAISSANCE]: { value: 'Lyon 3e', origin: 'manual' } }),
    });
    renderTab({ sar: withAlternatives, step: 'draft' });
    const panel = await screen.findByTestId('sar-side-panel');
    fireEvent.focus((await findRow(LIEU_NAISSANCE)).querySelector<HTMLElement>('input, button')!);
    fireEvent.click(await findRecord('sar-alternative-use', 'data-sar-value', 'Lyon 3e'));
    const confirm = await within(panel).findByTestId('sar-inline-confirm');
    expect(updateSarFieldsFn).not.toHaveBeenCalled();
    fireEvent.click(confirm);
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, fields: [{ path: LIEU_NAISSANCE, value: 'Lyon 3e' }] },
      }),
    );
  });

  it('ignores and restores Warnings apart from Questions, never Blocking issues, and keeps a Human value with a reason', async () => {
    const finding: SarQuestion = {
      id: REVIEW_FINDING_ID,
      kind: 'review_finding',
      status: 'open',
      blocking: false,
      severity: 'minor',
      paths: [LIEU_NAISSANCE],
      text: 'Place of birth looks like free text.',
      options: [{ label: 'Lyon (69)', fills: [{ path: LIEU_NAISSANCE, value: 'Lyon (69)' }] }],
    };
    const human = written(
      draft,
      { [LIEU_NAISSANCE]: { value: 'Lyon', origin: 'manual', humanValue: true } },
      {
        version: draft.version,
      },
    );
    vi.mocked(listSarQuestionsFn).mockResolvedValue([finding]);
    const ignoredSar = {
      ...human,
      version: human.version + 1,
      issues: human.issues.map((issue) => (issue.severity === 'warning' ? { ...issue, ignored: true } : issue)),
    };
    vi.mocked(ignoreSarIssuesFn).mockResolvedValueOnce({ sar: ignoredSar });
    vi.mocked(ignoreSarIssuesFn).mockResolvedValueOnce({ sar: { ...human, version: human.version + 2 } });
    vi.mocked(dismissSarQuestionFn).mockResolvedValue({ dismissed: true });
    renderTab({ sar: human, step: 'draft', capabilities: on({ warningTriage: true }) });
    const panel = await screen.findByTestId('sar-side-panel');

    const article = await findQuestionCard(finding.id);
    fireEvent.click(within(article).getByTestId('sar-question-keep'));
    fireEvent.change(within(article).getByTestId('sar-question-keep-reason'), {
      target: { value: 'Confirmed on the ID card.' },
    });
    fireEvent.click(within(article).getByTestId('sar-question-keep-submit'));
    await waitFor(() =>
      expect(dismissSarQuestionFn).toHaveBeenCalledWith({
        data: { questionId: REVIEW_FINDING_ID, reason: 'Confirmed on the ID card.' },
      }),
    );

    fireEvent.click(within(panel).getByTestId('sar-issues-toggle'));
    expect(within(within(panel).getByTestId('sar-issues-blocking')).queryByTestId('sar-issue-ignore')).toBeNull();
    fireEvent.click(within(panel).getByTestId('sar-issues-ignore-all'));
    await waitFor(() =>
      expect(ignoreSarIssuesFn).toHaveBeenCalledWith({
        data: {
          sarId: draft.id,
          version: human.version,
          issues: [{ path: LIEU_NAISSANCE, code: 'free_text' }],
          ignored: true,
        },
      }),
    );
    fireEvent.click(await within(panel).findByTestId('sar-issues-show-ignored'));
    fireEvent.click(within(panel).getByTestId('sar-issue-restore'));
    await waitFor(() =>
      expect(ignoreSarIssuesFn).toHaveBeenLastCalledWith({
        data: {
          sarId: draft.id,
          version: ignoredSar.version,
          issues: [{ path: LIEU_NAISSANCE, code: 'free_text' }],
          ignored: false,
        },
      }),
    );
  });
});
