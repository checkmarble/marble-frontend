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
  type SarJob,
  type SarQuestion,
  type SarSelectedObject,
  type SarStep,
  type SarSummary,
} from '@app-builder/models/sar';
import { type SarAuditEvent } from '@app-builder/models/sar-case-agent';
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
  cancelSarJobFn,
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
  listSarAuditTrailFn,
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
  startSarPrefillFn,
  startSarReviewCheckFn,
  transitionSarFn,
  undoSarQuestionFn,
  updateSarDocumentsFn,
  updateSarFieldsFn,
  updateSarSelectionFn,
  updateSarStructuredContextFn,
  updateSarSuggestionsFn,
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
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

/** Review & file's own action bar: the side panel's readiness card repeats its primary action. */
function reviewFooter() {
  return within(screen.getByRole('contentinfo'));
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
  caseClients,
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
  caseClients?: CaseClient[];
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
          caseClients={caseClients}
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
  it('creates a SAR from the action bar, then swaps the action for the SAR tab', async () => {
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
    fireEvent.click(await screen.findByRole('button', { name: 'sar:create.button' }));
    expect((await screen.findByRole('combobox')).textContent).toContain('TRACFIN · FR · 1.4.0');

    vi.mocked(listCaseSarsFn).mockResolvedValue([summaryOf(fresh)]);
    vi.mocked(getSarFn).mockResolvedValue(fresh);
    fireEvent.click(screen.getByRole('button', { name: /sar:create.submit/ }));

    await waitFor(() =>
      expect(createSarFn).toHaveBeenCalledWith({ data: { caseId: fresh.caseId, formatKey: tracfin.key } }),
    );
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ to: '/cases/s/$caseId/sar' }));
    expect(await screen.findByText('sar:tab_state:sar:status.pending,1,3')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'sar:create.button' })).toBeNull();
  });
});

describe('SAR generation', () => {
  it('shows the server error on a failed generation and offers Resume', async () => {
    const job = { ...adaptSarJob(jobRunningDto), status: 'failed' as const, lastError: 'Task timed out' };
    vi.mocked(getSarJobFn).mockResolvedValue(job);
    renderTab({
      step: 'draft',
      sar: {
        ...generating,
        activeJobId: null,
        generation: { jobId: job.id, status: job.status, error: job.lastError },
      },
    });
    expect(await screen.findByText('sar:generation.failed')).toBeTruthy();
    expect(screen.getByText(job.lastError)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'sar:generation.resume' }).disabled).toBe(false);
    expect(within(await findRow(LIEU_NAISSANCE)).getByRole<HTMLInputElement>('textbox').disabled).toBe(false);
  });

  it('shows only the progress, and no document or issue, until the first generation ends', async () => {
    vi.mocked(getSarJobFn).mockResolvedValue(adaptSarJob(jobRunningDto));
    renderTab({ sar: { ...draft, activeJobId: jobRunningDto.id, generation: generating.generation }, step: 'draft' });
    expect(draft.issues.length).toBeGreaterThan(0);
    expect(await screen.findByRole('button', { name: 'sar:draft.back' })).toBeTruthy();
    expect(await screen.findByText('sar:panel.agent.working.title')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Personnes' })).toBeNull();
    expect(screen.queryByText('sar:panel.agent.issues.title')).toBeNull();
    expect(screen.queryByText(/La nationalité de Paul Martin/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'sar:export.generate' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'sar:recheck.button' })).toBeNull();
  });

  it('generates the draft from the objects and the analysis, and shows its progress', async () => {
    vi.setSystemTime(new Date(jobRunningDto.updated_at));
    vi.mocked(generateSarFn).mockResolvedValue({ job: adaptSarJob(jobStartedDto) });
    vi.mocked(getSarJobFn).mockResolvedValue(adaptSarJob(jobRunningDto));
    renderTab({ sar: analysed });

    const generate = (await screen.findAllByRole<HTMLButtonElement>('button', { name: /sar:inputs.generate/ }))[0]!;
    await waitFor(() => expect(generate.disabled).toBe(false));
    vi.mocked(getSarFn).mockResolvedValue(generating);
    fireEvent.click(generate);

    await waitFor(() => expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'draft' }));
    expect(updateSarStructuredContextFn).not.toHaveBeenCalled();
    expect(await screen.findByText('sar:generation.running')).toBeTruthy();
    expect(screen.getByText('sar:generation.running_hint')).toBeTruthy();
    expect(await screen.findByText('sar:generation.progress:5,6', {}, { timeout: 3000 })).toBeTruthy();
  });

  it('groups the tasks by kind in job order, with a counter when the kind repeats', async () => {
    const task = (kind: string, status: SarJob['status']) => ({ kind, status, error: null });
    vi.mocked(getSarJobFn).mockResolvedValue({
      ...adaptSarJob(jobRunningDto),
      tasks: [
        task('understanding', 'done'),
        task('fill_person', 'done'),
        task('fill_transaction', 'done'),
        task('fill_person', 'pending'),
        task('fill_transaction', 'running'),
        task('kind_of_a_future_format', 'pending'),
      ],
    });
    renderTab({ sar: generating, step: 'draft' });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:panel.agent.working.show_all_tasks:4' }));
    const card = screen.getByText('sar:panel.agent.working.title').closest<HTMLElement>('[role="status"]')!;
    const rows = within(card).getAllByRole('listitem');
    expect(rows.map((row) => row.lastElementChild?.textContent)).toEqual([
      'sar:panel.agent.working.task.understanding',
      'sar:panel.agent.working.task.counted:sar:panel.agent.working.task.fill_person,1,2',
      'sar:panel.agent.working.task.counted:sar:panel.agent.working.task.fill_transaction_batches,1,2',
      'sar:panel.agent.working.task.other',
    ]);
    expect(rows.map((row) => within(row).queryByText('common:loading') !== null)).toEqual([false, true, true, false]);
  });

  it('resumes a stalled job and refreshes the draft even after leaving the progress view', async () => {
    const job = adaptSarJob(jobRunningDto);
    vi.setSystemTime(new Date(Date.parse(job.lastActivityAt) + 360_000));
    vi.mocked(getSarJobFn).mockResolvedValue(job);
    vi.mocked(resumeSarJobFn).mockResolvedValue({ job: { ...job, lastActivityAt: new Date().toISOString() } });
    const { queryClient } = renderTab({ sar: generating, step: 'draft' });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:generation.resume' }));
    await waitFor(() => expect(resumeSarJobFn).toHaveBeenCalledWith({ data: { jobId: job.id } }));
    expect(await screen.findByText('sar:generation.running')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'sar:panel.hide' }));
    fireEvent.click(screen.getByRole('button', { name: /sar:steps.inputs/ }));
    await screen.findByRole('button', { name: 'sar:inputs.object_number:transactions,1' });
    vi.mocked(getSarFn).mockResolvedValue(draft);
    vi.mocked(getSarJobFn).mockResolvedValue({ ...job, status: 'done' });
    await act(() => queryClient.invalidateQueries({ queryKey: ['sar', 'job', job.id] }));
    await waitFor(() => expect(queryClient.getQueryData(['sar', 'declaration', draft.id])).toEqual(draft));
    fireEvent.click(screen.getByRole('button', { name: /sar:steps.draft/ }));
    expect(within(await findRow(LIEU_NAISSANCE)).getByRole<HTMLInputElement>('textbox').disabled).toBe(false);
  });
});

describe('SAR versions', () => {
  it('waits for field saves on Re-check and lets the analyst retry a failed write', async () => {
    const pending = Promise.withResolvers<{ sar: Sar }>();
    vi.mocked(updateSarFieldsFn).mockReturnValueOnce(pending.promise);
    renderTab({ sar: draft, step: 'draft' });
    const field = within(await findRow(LIEU_NAISSANCE)).getByRole<HTMLInputElement>('textbox');
    fireEvent.change(field, { target: { value: 'Nancy' } });
    fireEvent.blur(field);
    fireEvent.click(screen.getByRole('button', { name: 'sar:recheck.button' }));
    await screen.findByText('sar:save.saving');
    expect(startSarReviewCheckFn).not.toHaveBeenCalled();
    pending.reject(new Error('Network failure'));
    const retry = await screen.findByRole('button', { name: 'sar:save.retry' });
    expect(startSarReviewCheckFn).not.toHaveBeenCalled();
    expect(field.value).toBe('Nancy');
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({
      sar: written(draft, { [LIEU_NAISSANCE]: { value: 'Nancy', origin: 'manual' } }),
    });
    fireEvent.click(retry);
    await screen.findByText(/sar:save.saved:/);
    expect(updateSarFieldsFn).toHaveBeenCalledTimes(2);
  });

  it('saves edited analysis before exporting and uses the resulting version', async () => {
    const text = 'Analyst correction';
    const saved = { ...withAnalysis(draft, text), version: draft.version + 1 };
    const save = Promise.withResolvers<{ sar: Sar }>();
    vi.mocked(updateSarStructuredContextFn).mockReturnValueOnce(save.promise);
    vi.mocked(createSarExportFn).mockReturnValueOnce(new Promise(() => undefined));
    renderTab({ sar: draft, step: 'draft', tab: 'context' });
    const input = await screen.findByRole('textbox', { name: 'sar:draft.analysis' });
    fireEvent.change(input, { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'sar:export.generate' }));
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
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'sar:export.generating' }).disabled).toBe(true);
    expect(updateSarStructuredContextFn).toHaveBeenCalledTimes(1);
  });

  it('keeps unsaved analysis on a version conflict and blocks the export', async () => {
    vi.mocked(updateSarStructuredContextFn).mockResolvedValueOnce({
      error: 'sar_version_conflict',
      issues: [],
      message: '',
    });
    renderTab({ sar: draft, step: 'draft', tab: 'context' });
    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' });
    vi.mocked(getSarFn).mockResolvedValue({ ...withAnalysis(draft, 'Concurrent change'), version: draft.version + 1 });
    fireEvent.change(input, { target: { value: 'Local change' } });
    fireEvent.click(screen.getByRole('button', { name: 'sar:export.generate' }));
    await screen.findByText(/sar:refusal.sar_version_conflict/);
    await waitFor(() => expect(getSarFn).toHaveBeenCalledTimes(2));
    expect(input.value).toBe('Local change');
    expect(createSarExportFn).not.toHaveBeenCalled();
    expect(onSearchChange).not.toHaveBeenCalled();
  });

  it('never lets an older response replace the SAR on screen', async () => {
    const { queryClient } = renderTab({ sar: draft, step: 'draft', tab: 'context' });
    const inputText = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' });
    expect(inputText.value).toBe(draft.structuredContext.analysis.text);
    expect(screen.getByText('sar:draft.status.human')).toBeTruthy();
    const staleRead = Promise.withResolvers<Sar>();
    vi.mocked(getSarFn).mockReturnValueOnce(staleRead.promise);
    void queryClient.invalidateQueries({ queryKey: ['sar', 'declaration', draft.id] });

    vi.mocked(updateSarStructuredContextFn).mockResolvedValue({
      sar: { ...withAnalysis(draft, 'Saved text'), version: draft.version + 1 },
    });
    fireEvent.change(inputText, { target: { value: 'Saved text' } });
    fireEvent.click(screen.getByRole('button', { name: 'common:save' }));
    await waitFor(() => expect(updateSarStructuredContextFn).toHaveBeenCalled());

    staleRead.resolve(draft);
    await waitFor(() => expect(getSarFn).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(inputText.value).toBe('Saved text');
  });
});

async function fieldsOf(table: string, number: number) {
  const list = await waitFor(() => {
    const groups = document.querySelectorAll(
      `dl[aria-label="sar:inputs.table.fields:sar:inputs.object_number:${table},${number}"]`,
    );
    expect(groups.length).toBeGreaterThan(0);
    return groups;
  });
  return [...list].flatMap((dl) => [...dl.querySelectorAll('dt > span:first-child')].map((dt) => dt.textContent));
}

describe('SAR inputs', () => {
  it('queues rapid selection changes and locks both Generate buttons until the last write succeeds', async () => {
    const first = Promise.withResolvers<{ sar: Sar }>();
    const second = Promise.withResolvers<{ sar: Sar }>();
    vi.mocked(updateSarSelectionFn).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    renderTab({ sar: analysed });
    const generateButtons = () => screen.getAllByRole<HTMLButtonElement>('button', { name: /sar:inputs.generate/ });
    const checkbox = (number: number) =>
      screen.getByRole<HTMLInputElement>('checkbox', {
        name: `sar:inputs.table.declare_id:sar:inputs.object_number:transactions,${number}`,
      });
    await screen.findByRole('checkbox', {
      name: 'sar:inputs.table.declare_id:sar:inputs.object_number:transactions,4',
    });
    expect(generateButtons()).toHaveLength(2);
    fireEvent.click(checkbox(4));
    await waitFor(() => expect(updateSarSelectionFn).toHaveBeenCalledTimes(1));
    fireEvent.click(checkbox(1));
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
    fireEvent.click(
      await screen.findByRole('checkbox', {
        name: 'sar:inputs.table.declare_id:sar:inputs.object_number:transactions,4',
      }),
    );
    await waitFor(() => expect(updateSarSelectionFn).toHaveBeenCalledTimes(1));

    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' });
    fireEvent.change(input, { target: { value: 'First analysis' } });
    fireEvent.blur(input);
    fireEvent.click(screen.getByRole('button', { name: 'common:save' }));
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
      for (const button of screen.getAllByRole<HTMLButtonElement>('button', { name: /sar:inputs.generate/ })) {
        expect(button.disabled).toBe(false);
      }
    });
    expect(updateSarStructuredContextFn).toHaveBeenCalledTimes(1);
  });

  it('guards an unsaved analysis in the Inputs against a reload and a step change', async () => {
    renderTab();
    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' });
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
    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' });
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
    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' });
    fireEvent.change(input, { target: { value: 'Started' } });
    fireEvent.change(input, { target: { value: '' } });
    const drafted = { ...withAnalysis(empty, 'Drafted by the Case Agent.', 'llm'), version: empty.version + 1 };
    act(() => queryClient.setQueryData(['sar', 'declaration', draft.id], drafted));
    await waitFor(() => expect(input.value).toBe('Drafted by the Case Agent.'));
    fireEvent.click(screen.getByRole('button', { name: 'sar:export.generate' }));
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
    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' });
    const saved = input.value;
    const actions = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'common:actions' });
    fireEvent.change(actions, { target: { value: 'Not saved yet' } });
    fireEvent.change(input, { target: { value: 'Discarded text' } });
    fireEvent.blur(input);
    fireEvent.click(await screen.findByRole('button', { name: 'sar:save.discard' }));
    await waitFor(() => expect(input.value).toBe(saved));
    expect(actions.value).toBe('Not saved yet');

    vi.mocked(updateSarStructuredContextFn).mockResolvedValueOnce({
      sar: { ...withActions('Not saved yet'), version: draft.version + 1 },
    });
    fireEvent.click(screen.getByRole('button', { name: 'sar:export.generate' }));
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
    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' });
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
    const shown = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' });
    expect(shown.value).toBe(kept ? back : server.structuredContext.analysis.text);
    expect(screen.queryByRole('button', { name: 'common:save' }) !== null).toBe(kept);
    if (!kept) expect(screen.queryByRole('button', { name: 'sar:save.retry' })).toBeNull();
  });

  it('requires the analysis before the draft and lets the Case Agent draft it from the Inputs', async () => {
    vi.mocked(generateSarAnalysisFn).mockResolvedValue({ job: adaptSarJob(jobStartedDto) });
    renderTab();
    expect((await screen.findAllByText('sar:inputs.blockers.analysis_empty')).length).toBeGreaterThan(0);
    for (const button of screen.getAllByRole<HTMLButtonElement>('button', { name: /sar:inputs.generate/ })) {
      expect(button.disabled).toBe(true);
    }
    const draftAnalysis = await screen.findByRole<HTMLButtonElement>('button', { name: 'sar:inputs.analysis.draft' });
    await waitFor(() => expect(draftAnalysis.disabled).toBe(false));
    fireEvent.click(draftAnalysis);
    await waitFor(() =>
      expect(generateSarAnalysisFn).toHaveBeenCalledWith({ data: { sarId: fresh.id, overwrite: false } }),
    );
  });

  it("asks before replacing the analysis the Case Agent drafted, and never replaces the analyst's", async () => {
    vi.mocked(generateSarAnalysisFn).mockResolvedValue({ job: adaptSarJob(jobStartedDto) });
    renderTab({ sar: withAnalysis(fresh, 'Drafted by the Case Agent.', 'llm') });
    const redraft = await screen.findByRole<HTMLButtonElement>('button', { name: 'sar:inputs.analysis.redraft' });
    await waitFor(() => expect(redraft.disabled).toBe(false));
    fireEvent.click(redraft);
    expect(await screen.findByText('sar:inputs.analysis.replace_title')).toBeTruthy();
    expect(generateSarAnalysisFn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'sar:inputs.analysis.replace' }));
    await waitFor(() =>
      expect(generateSarAnalysisFn).toHaveBeenCalledWith({ data: { sarId: fresh.id, overwrite: true } }),
    );
    cleanup();

    renderTab({ sar: analysed });
    const blocked = await screen.findByRole<HTMLButtonElement>('button', { name: 'sar:inputs.analysis.redraft' });
    expect(blocked.disabled).toBe(true);
    expect(screen.getByText('sar:inputs.analysis.analyst_written')).toBeTruthy();
  });

  it('keeps the SAR visible without the Case Agent, but disables every generation and says why', async () => {
    renderTab({ sar: analysed, aiAvailable: false });
    const generate = await screen.findAllByRole<HTMLButtonElement>('button', { name: 'sar:inputs.generate' });
    expect(generate).toHaveLength(2);
    expect(generate.every((button) => button.disabled)).toBe(true);
    expect(screen.getAllByText('sar:refusal.sar_ai_unavailable')).toHaveLength(2);
    expect(
      (await screen.findByRole<HTMLButtonElement>('button', { name: /sar:inputs\.analysis\.(re)?draft/ })).disabled,
    ).toBe(true);
    fireEvent.keyDown(document, { key: 'Enter', code: 'Enter', ...MOD });
    expect(generateSarFn).not.toHaveBeenCalled();

    cleanup();
    renderTab({ sar: draft, step: 'draft', aiAvailable: false });
    expect((await screen.findByRole<HTMLButtonElement>('button', { name: 'sar:recheck.button' })).disabled).toBe(true);
  });

  it('shows table tabs and selects candidate objects directly in the table', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    renderTab();
    const checkbox = await screen.findByRole('checkbox', {
      name: 'sar:inputs.table.declare_id:sar:inputs.object_number:transactions,4',
    });
    expect(
      screen
        .getAllByRole('tab')
        .filter((tab) => !tab.closest('aside'))
        .map((tab) => tab.textContent),
    ).toEqual([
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

  it('keeps the table rows in place while objects are selected', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    renderTab({ selected: [], table: 'transactions' });
    await screen.findByRole('checkbox', {
      name: 'sar:inputs.table.declare_id:sar:inputs.object_number:transactions,3',
    });
    const rowIds = () =>
      screen
        .getAllByRole('checkbox', { name: /^sar:inputs\.table\.declare_id:/ })
        .map((checkbox) => checkbox.getAttribute('aria-label')?.split(':').at(-1));
    expect(rowIds()).toEqual(['transactions,1', 'transactions,2', 'transactions,3']);

    const candidates = candidatesDto.map(adaptSarCandidate);
    vi.mocked(listSarCandidatesFn).mockResolvedValue([...candidates].reverse());
    vi.mocked(getSarSelectionFn).mockResolvedValue(
      selection.filter((entry) => entry.table === 'transactions' && entry.objectId === 'tx-1002'),
    );
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'sar:inputs.table.declare_id:sar:inputs.object_number:transactions,3' }),
    );
    expect(rowIds()).toEqual(['transactions,1', 'transactions,2', 'transactions,3']);
    await waitFor(() => expect(listSarCandidatesFn).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(
        screen
          .getByRole('checkbox', { name: 'sar:inputs.table.declare_id:sar:inputs.object_number:transactions,3' })
          .getAttribute('aria-checked'),
      ).toBe('true'),
    );
    expect(rowIds()).toEqual(['transactions,1', 'transactions,2', 'transactions,3']);
  });

  it('filters table rows between All, Declared, and Context', async () => {
    renderTab({
      selected: selection.map((entry) =>
        entry.table === 'transactions' && entry.objectId === 'tx-1004' ? { ...entry, autoAdded: true } : entry,
      ),
    });
    await screen.findByRole('button', { name: 'sar:inputs.object_number:transactions,1' });
    expect(
      screen
        .getAllByRole('tab')
        .filter((tab) => !tab.closest('aside'))
        .slice(3)
        .map((tab) => tab.textContent),
    ).toEqual(['sar:inputs.table.all:4', 'sar:inputs.table.declared_tab:2', 'sar:inputs.table.context_tab:1']);

    fireEvent.click(screen.getByRole('tab', { name: 'sar:inputs.table.declared_tab:2' }));
    expect(screen.getByRole('button', { name: 'sar:inputs.object_number:transactions,1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'sar:inputs.object_number:transactions,2' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'sar:inputs.object_number:transactions,4' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'sar:inputs.object_number:transactions,3' })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'sar:inputs.table.context_tab:1' }));
    expect(screen.getByRole('button', { name: 'sar:inputs.object_number:transactions,4' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'sar:inputs.object_number:transactions,1' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'sar:inputs.object_number:transactions,3' })).toBeNull();
  });

  it('lists the object fields in the order of the data model and formats their values', async () => {
    renderTab({ table: 'transactions' });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:inputs.object_number:transactions,2' }));
    expect(await fieldsOf('transactions', 2)).toEqual(['object_id', 'date', 'amount', 'currency', 'account_id']);
    expect(screen.getByText('9,800.00')).toBeTruthy();
    expect(screen.queryByText('2026-03-03')).toBeNull();
  });

  it('labels the pivot in the object table', async () => {
    renderTab({ table: 'clients' });
    expect(
      await screen.findByRole('button', { name: 'sar:inputs.table.pivot:sar:inputs.object_number:clients,2' }),
    ).toBeTruthy();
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
    expect(await fieldsOf('accounts', 1)).toEqual(['object_id', 'iban', 'client_id']);
    expect(screen.getByRole('button', { name: 'sar:inputs.table.go_to:clients,cl-42' })).toBeTruthy();
  });

  it('lists a table without objects only when a candidate carries a link to it, without probing navigate', async () => {
    const candidates = candidatesDto.map(adaptSarCandidate);
    vi.mocked(listSarCandidatesFn).mockResolvedValue(
      candidates.map((candidate) =>
        candidate.objectId === 'cl-42'
          ? {
              ...candidate,
              links: [...candidate.links, { name: 'merchant', kind: 'to_many', targetTable: 'merchants' }],
            }
          : candidate,
      ),
    );
    renderTab();
    expect(await screen.findByRole('tab', { name: 'merchants' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'devices' })).toBeNull();
    expect(navigateSarFn).not.toHaveBeenCalled();
  });

  it('adds a candidate and a linked object from "Add", without ids or link names, storing reachedFrom', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    vi.mocked(navigateSarFn).mockResolvedValue({
      objects: ['acc-8', 'acc-9'].map((objectId) => ({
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
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderTab({ table: 'transactions' });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:inputs.table.add:transactions' }));
    const menu = await screen.findByRole('dialog');
    fireEvent.click(
      within(menu).getByRole('button', {
        name: 'sar:inputs.add.add_object:sar:inputs.object_number:transactions,4',
      }),
    );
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
    const accountOf = (client: number) =>
      `sar:inputs.add.add_object_from:sar:inputs.object_number:accounts,3,sar:inputs.object_number:clients,${client}`;
    const addFromSecondClient = await within(accountsMenu).findByRole('button', { name: accountOf(2) });
    expect(within(accountsMenu).getByRole('button', { name: accountOf(1) })).toBeTruthy();
    expect(within(accountsMenu).getAllByText('sar:inputs.object_number:accounts,3')).toHaveLength(1);
    expect(accountsMenu.textContent).not.toMatch(/acc-[89]|cl-42|cl-77|client_id/);
    expect(navigateSarFn).toHaveBeenCalledWith({
      data: { sarId: fresh.id, table: 'clients', objectId: 'cl-42', link: 'accounts.client_id', cursor: undefined },
    });
    fireEvent.click(addFromSecondClient);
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
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'sar:inputs.table.copy_object_id_of:sar:inputs.object_number:accounts,3',
      }),
    );
    expect(writeText).toHaveBeenCalledWith('acc-9');
  });

  it('keeps the linked objects it found when one link fails', async () => {
    const [linked] = candidatesDto.map(adaptSarCandidate);
    vi.mocked(navigateSarFn).mockImplementation(async ({ data }) => {
      if (data.objectId === 'cl-77') throw new Error('unavailable');
      const objects = data.objectId === 'cl-42' ? [{ ...linked!, table: 'accounts', objectId: 'acc-9' }] : [];
      return { objects, nextCursor: null };
    });
    renderTab({ table: 'accounts' });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:inputs.table.add:accounts' }));
    const menu = await screen.findByRole('dialog');
    expect(await within(menu).findByText('sar:inputs.add.linked_to:sar:inputs.object_number:clients,2')).toBeTruthy();
    expect(within(menu).getByText('common:global_error')).toBeTruthy();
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

  it('adds an object opened through a link with the link that leads to it', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    vi.mocked(listSarCandidatesFn).mockResolvedValue([]);
    const account = selection.find((entry) => entry.table === 'accounts')!;
    renderTab({
      selected: [{ ...account, snapshot: { ...account.snapshot, client_id: 'cl-42' } }],
      table: 'accounts',
      object: 'acc-7',
    });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:inputs.table.go_to:clients,cl-42' }));
    fireEvent.click(await screen.findByRole('button', { name: 'sar:inputs.table.add_object' }));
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

  it('does not offer to add an object that nothing in the SAR or the case leads to', async () => {
    vi.mocked(listSarCandidatesFn).mockResolvedValue([]);
    renderTab({ selected: [], table: 'clients', object: 'cl-99' });
    expect(await screen.findByText('sar:inputs.table.not_reachable')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'sar:inputs.table.add_object' })).toBeNull();
  });

  it('sets the Auto-added objects apart and leaves them out of "Select all"', async () => {
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    renderTab({
      table: 'transactions',
      selected: selection.map((entry) => (entry.objectId === 'tx-1004' ? { ...entry, autoAdded: true } : entry)),
    });
    const context = await screen.findByRole('region', { name: 'sar:inputs.table.context' });
    expect(within(context).getByText('sar:inputs.table.context_hint')).toBeTruthy();
    expect(within(context).getByRole('button', { name: 'sar:inputs.object_number:transactions,4' })).toBeTruthy();
    expect(within(context).queryByRole('button', { name: 'sar:inputs.object_number:transactions,1' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'sar:inputs.object_number:transactions,4' })).toHaveLength(1);

    const selectAll = screen.getByRole('checkbox', { name: 'sar:inputs.table.select_all' });
    expect(selectAll.getAttribute('aria-checked')).toBe('mixed');
    fireEvent.click(selectAll);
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

  it('selects only the rows a search shows, in writes the API accepts', async () => {
    const [template] = candidatesDto.map(adaptSarCandidate).filter((candidate) => candidate.table === 'transactions');
    const many = Array.from({ length: 230 }, (_, index) => ({
      ...template!,
      objectId: `${index < 210 ? 'cash' : 'card'}-${index}`,
      data: {},
    }));
    vi.mocked(listSarCandidatesFn).mockResolvedValue(many);
    vi.mocked(updateSarSelectionFn).mockResolvedValue({ sar: { ...fresh, version: 2 } });
    renderTab({ selected: [], table: 'transactions' });
    fireEvent.change(await screen.findByRole('textbox', { name: 'sar:inputs.table.search_label:transactions' }), {
      target: { value: 'cash' },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: 'sar:inputs.table.select_all' }));
    await waitFor(() => expect(updateSarSelectionFn).toHaveBeenCalledTimes(2));
    const added = vi.mocked(updateSarSelectionFn).mock.calls.map(([{ data }]) => data.add.map((ref) => ref.objectId));
    expect(added.map((ids) => ids.length)).toEqual([200, 10]);
    expect(added.flat().every((id) => id.startsWith('cash'))).toBe(true);
  });

  it('keeps the selection read-only once the draft exists', async () => {
    renderTab({ sar: generating, table: 'transactions' });
    const checkbox = await screen.findByRole('checkbox', {
      name: 'sar:inputs.table.declare_id:sar:inputs.object_number:transactions,1',
    });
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
const NOM_NAISSANCE = 'personnes.pp[pp-1].etatCivil.nomNaissance';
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
    fireEvent.click(await screen.findByRole('button', { name: 'sar:panel.agent.briefing.accept_high:501' }));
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
    fireEvent.click(within(row).getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: /NSP15/ }));
    fireEvent.keyDown(document, { key: 'Escape' });
    const text = await within(row).findByRole('textbox', { name: /sar:draft.precision.label/ });
    expect(addSarItemFn).not.toHaveBeenCalled();
    expect(updateSarFieldsFn).not.toHaveBeenCalled();
    fireEvent.change(text, { target: { value: 'Précision' } });
    fireEvent.click(within(row).getByRole('button', { name: 'sar:draft.precision.save' }));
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
    fireEvent.click(within(row).getByRole('button', { name: /^sar:draft.value.reject/ }));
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
    expect((await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' })).value).toBe(
      'Generated summary',
    );
    fireEvent.click(screen.getByRole('button', { name: 'sar:draft.value.accept' }));
    await waitFor(() =>
      expect(updateSarStructuredContextFn).toHaveBeenCalledWith({
        data: { sarId: sar.id, version: sar.version, section: 'analysis', accept: true },
      }),
    );
    expect(
      await within(screen.getByRole('textbox', { name: 'sar:draft.analysis' }).closest('section')!).findByText(
        'sar:draft.status.accepted',
      ),
    ).toBeTruthy();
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
    expect(screen.getByText(/sar:draft.summary_ready:/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'sar:draft.filter.blocking:5' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'sar:draft.filter.warnings:1' })).toBeTruthy();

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

    fireEvent.click(screen.getByRole('button', { name: 'sar:draft.back' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'sar:draft.back' })).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: /sar:steps.draft/ }));
    await findRow(LIEU_NAISSANCE);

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

  it('sends the saved value picked or typed back while another one is being saved', async () => {
    const sexe = 'personnes.pp[pp-1].etatCivil.sexe';
    const sar = written(draft, { [sexe]: { value: 'SEX1' }, [LIEU_NAISSANCE]: { value: 'Lyon' } });
    const pick = async (name: RegExp) => {
      fireEvent.click(within(rowOf(sexe)).getByRole('combobox', { name: 'Sexe' }));
      fireEvent.click(await screen.findByRole('option', { name }));
    };
    const lieu = () => within(rowOf(LIEU_NAISSANCE)).getByRole<HTMLInputElement>('textbox');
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
        first: ['SEX2', () => pick(/SEX2/)] as const,
        back: ['SEX1', () => pick(/SEX1/)] as const,
        shown: () => within(rowOf(sexe)).getByRole('combobox', { name: 'Sexe' }).textContent,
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
    const input = within(await findRow(LIEU_NAISSANCE)).getByRole<HTMLInputElement>('textbox');
    const saved = written(sar, { [LIEU_NAISSANCE]: { value: 'Paris' } });
    vi.mocked(updateSarFieldsFn).mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({ sar: saved });
    fireEvent.change(input, { target: { value: 'Paris' } });
    fireEvent.blur(input);
    fireEvent.click(await screen.findByRole('button', { name: 'sar:save.retry' }));
    await screen.findByText(/^sar:save.saved/);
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
    await screen.findByText(/^sar:save.saved/);
    expect(screen.queryByRole('button', { name: 'sar:save.retry' })).toBeNull();
  });

  it.each(['before', 'after'])(
    'saves an "other" code picked back over a failed or pending one, with its precision, when Generate is clicked %s that one lands',
    async (order) => {
      const code = 'personnes.pp[pp-1].activite.numeroIdentification.type';
      const precision = 'personnes.pp[pp-1].activite.nomAutreTypeRegistre';
      const other = written(draft, { [code]: { value: 'RN6' }, [precision]: { value: 'Companies House' } });
      const plain = written(other, { [code]: { value: 'RN1' }, [precision]: { value: '' } });
      const pick = async (next: string) => {
        fireEvent.click(within(rowOf(code)).getByRole('combobox', { name: 'Type' }));
        fireEvent.click(await screen.findByRole('option', { name: new RegExp(next) }));
        await waitFor(() => expect(within(rowOf(code)).getByRole('combobox').textContent).toContain(next));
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

      fireEvent.click(within(rowOf(code)).getByRole('combobox', { name: 'Type' }));
      fireEvent.click(await screen.findByRole('option', { name: /RN2/ }));
      await screen.findByRole('button', { name: 'sar:save.discard' });
      await pick('RN6');
      expect(screen.queryByRole('button', { name: 'sar:save.discard' })).toBeNull();

      await pick('RN1');
      await pick('RN6');
      if (order === 'before') fireEvent.click(screen.getByRole('button', { name: 'sar:export.generate' }));
      await act(async () => saving.resolve({ sar: plain }));
      if (order === 'after') {
        await screen.findByText(/^sar:save.saved|^sar:save.unsaved/);
        fireEvent.click(screen.getByRole('button', { name: 'sar:export.generate' }));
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
      fireEvent.click(within(rowOf(sexe)).getByRole('combobox', { name: 'Sexe' }));
      fireEvent.click(await screen.findByRole('option', { name: new RegExp(next) }));
    }
    saves[0]?.reject(new Error('network'));
    await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(2));
    saves[1]?.resolve({ sar: written(sar, {}) });
    await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(3));
    saves[2]?.reject(new Error('network'));
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar: written(sar, { [sexe]: { value: 'SEX2' } }) });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:save.retry' }));
    await waitFor(() => expect(within(rowOf(sexe)).getByRole('combobox').textContent).toContain('SEX2'));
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
    const input = within(await findRow(LIEU_NAISSANCE)).getByRole<HTMLInputElement>('textbox');
    const type = (value: string) => {
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value } });
      fireEvent.blur(input);
    };
    type('Paris');
    fireEvent.click(await within(rowOf(LIEU_NAISSANCE)).findByRole('button', { name: 'sar:draft.value.undo' }));
    await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(2));
    type('Metz');
    undoing.resolve({ sar: written(paris, { [LIEU_NAISSANCE]: { value: 'Lyon' } }) });
    expect(await screen.findByRole('button', { name: 'sar:save.retry' })).toBeTruthy();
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
      const input = within(await findRow(code)).getByRole<HTMLInputElement>('textbox');
      fireEvent.change(input, { target: { value: 'Temporary' } });
      fireEvent.click(screen.getByRole('button', { name: 'sar:export.generate' }));
      await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(1));
      fireEvent.change(input, { target: { value: 'Companies House' } });
      if (outcome === 'fails') saving.reject(new Error('network'));
      else saving.resolve({ sar: written(sar, { [precision]: { value: 'Temporary' } }) });
      await screen.findByText(outcome === 'fails' ? 'sar:save.blocked_by_error' : 'sar:save.blocked_by_unsaved');
      expect(input.value).toBe('Companies House');
      await waitFor(() => expect(screen.queryByRole('button', { name: 'sar:save.retry' })).toBeNull());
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
      fireEvent.click(within(rowOf(code)).getByRole('combobox', { name: 'Type' }));
      fireEvent.click(await screen.findByRole('option', { name: new RegExp(next) }));
      await waitFor(() => expect(within(rowOf(code)).getByRole('combobox').textContent).toContain(next));
    }
    saving.resolve({ sar: first });
    await screen.findByText(/^sar:save.saved/);
    fireEvent.click(await within(rowOf(code)).findByRole('button', { name: 'sar:draft.value.undo' }));
    await waitFor(() => expect(updateSarFieldsFn).toHaveBeenCalledTimes(3));
    expect(vi.mocked(updateSarFieldsFn).mock.lastCall?.[0].data.fields).toEqual([{ path: code, value: 'RN1' }]);
  });

  it('picks codes as "CODE · Label" from a select, searchable when long, with Unknown last, and several at once in a multi-select', async () => {
    vi.mocked(updateSarFieldsFn).mockResolvedValue({ sar: written(draft, {}) });
    renderTab({ sar: draft, step: 'draft' });
    const sexe = 'personnes.pp[pp-1].etatCivil.sexe';
    await findRow(sexe);
    fireEvent.click(within(rowOf(sexe)).getByRole('combobox', { name: 'Sexe' }));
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
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({
      sar: written(withNationality, { [`${nationalite}[nationalite-1]`]: { value: 'FR' } }),
    });
    fireEvent.click(within(rowOf(nationalite)).getByRole('combobox', { name: 'Nationalité' }));
    fireEvent.change(await screen.findByPlaceholderText('sar:field.search_placeholder'), {
      target: { value: 'France' },
    });
    fireEvent.click(await screen.findByRole('option', { name: 'FR · France' }));
    await waitFor(() =>
      expect(updateSarFieldsFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ fields: [{ path: `${nationalite}[+v0]`, value: 'FR' }] }),
      }),
    );
    expect(addSarItemFn).not.toHaveBeenCalled();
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
    fireEvent.click(within(rowOf(registre)).getByRole('combobox', { name: 'Type' }));
    fireEvent.click(await screen.findByRole('option', { name: 'RN6 · étranger' }));
    fireEvent.change(
      await within(rowOf(registre)).findByRole('textbox', {
        name: 'sar:draft.precision.label:Nom de l’autre registre',
      }),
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
    const person = await screen.findByRole('region', { name: 'Paul Martin · Personne physique 1' });
    fireEvent.click(
      within(person).getByRole('button', { name: 'sar:draft.list.add:Lien avec une autre personne physique' }),
    );
    await waitFor(() =>
      expect(addSarItemFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, container: 'personnes.pp[pp-1].lienAutrePp' },
      }),
    );

    const link = await screen.findByRole('region', { name: 'Lien avec une autre personne physique 1' });
    vi.mocked(addSarItemFn).mockResolvedValueOnce({ sar: written(withLink, {}) });
    fireEvent.click(within(link).getByRole('button', { name: 'sar:draft.list.add:Type de relation' }));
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
    fireEvent.click(within(person).getByRole('button', { name: 'sar:draft.list.add_value:Prénom' }));
    await waitFor(() =>
      expect(addSarItemFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ container: 'personnes.pp[pp-1].etatCivil.prenom' }),
      }),
    );

    vi.mocked(removeSarItemFn).mockResolvedValue({ sar: written(withLink, {}) });
    fireEvent.click(
      within(rowOf('personnes.pp[pp-1].etatCivil.prenom[prenom-1]')).getByRole('button', {
        name: 'sar:draft.list.remove_value:Prénom',
      }),
    );
    await waitFor(() =>
      expect(removeSarItemFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ item: 'personnes.pp[pp-1].etatCivil.prenom[prenom-1]' }),
      }),
    );
    fireEvent.click(
      within(person).getByRole('button', { name: 'sar:draft.list.remove:Paul Martin · Personne physique 1' }),
    );
    await waitFor(() =>
      expect(removeSarItemFn).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ item: 'personnes.pp[pp-1]' }),
      }),
    );
    expect(screen.queryByRole('button', { name: /sar:draft.list.add:Opération$/ })).toBeNull();
  });

  it('follows a reference to its item or object', async () => {
    renderTab({ sar: draft, step: 'draft' });
    const beneficiary = await findRow('work.transactions[transactions-1].beneficiairePersonne');
    fireEvent.click(
      within(beneficiary).getByRole('button', { name: 'sar:draft.reference.go_to:Paul Martin · Personne physique 1' }),
    );
    await waitFor(() => expect(rowOf('personnes.pp[pp-1]').scrollIntoView).toHaveBeenCalled());
    expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(rowOf('personnes.pp[pp-1]'));

    fireEvent.click(
      within(beneficiary).getByRole('button', {
        name: 'sar:draft.reference.preview:Paul Martin · Personne physique 1',
      }),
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

  it('scrolls to a reference in a collapsed section once its opening animation has really finished', async () => {
    renderTab({ sar: draft, step: 'draft' });
    const beneficiary = await findRow('work.transactions[transactions-1].beneficiairePersonne');
    const sectionToggle = document.getElementById('sar-node-personnes-content-toggle')!;
    if (sectionToggle.getAttribute('aria-expanded') === 'true') fireEvent.click(sectionToggle);
    expect(sectionToggle.getAttribute('aria-expanded')).toBe('false');

    // Radix starts the opening animation, then restarts it a render later: the first one is cancelled.
    const first = Promise.withResolvers<void>();
    const restarted = Promise.withResolvers<void>();
    let restartedDone = false;
    let calls = 0;
    class FakeKeyframeEffect {
      constructor(readonly target: Element) {}
      getComputedTiming() {
        return { endTime: 200 };
      }
    }
    vi.stubGlobal('KeyframeEffect', FakeKeyframeEffect);
    Object.defineProperty(document, 'getAnimations', {
      configurable: true,
      value: () => {
        const content = document.getElementById(sectionToggle.getAttribute('aria-controls') ?? '');
        if (!content || restartedDone) return [];
        const effect = new FakeKeyframeEffect(content);
        return [{ effect, playState: 'running', finished: calls++ === 0 ? first.promise : restarted.promise }];
      },
    });

    try {
      fireEvent.click(
        within(beneficiary).getByRole('button', {
          name: 'sar:draft.reference.go_to:Paul Martin · Personne physique 1',
        }),
      );
      await waitFor(() => expect(calls).toBeGreaterThan(0));
      await act(async () => {
        first.reject(new DOMException('cancelled', 'AbortError'));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).not.toContain(rowOf('personnes.pp[pp-1]'));

      restartedDone = true;
      restarted.resolve();
      await waitFor(() =>
        expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(rowOf('personnes.pp[pp-1]')),
      );
    } finally {
      Reflect.deleteProperty(document, 'getAnimations');
      vi.unstubAllGlobals();
    }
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

  it('keeps the draft visible and read-only while a Re-check runs', async () => {
    vi.mocked(getSarJobFn).mockResolvedValue({ ...adaptSarJob(jobRunningDto), id: REVIEW_JOB_ID, kind: 'review' });
    renderTab({ sar: { ...draft, activeJobId: REVIEW_JOB_ID }, step: 'draft' });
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

    fireEvent.click(screen.getByRole('switch', { name: /sar:draft.to_review_filter/ }));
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
    expect(screen.getByRole('switch', { name: /sar:draft.to_review_filter/ }).getAttribute('aria-checked')).toBe(
      'false',
    );
  });

  it('keeps edited and accepted fields under the "To review" filter until it is turned on again', async () => {
    const edited = written(
      draft,
      { [LIEU_NAISSANCE]: { value: 'Paris', origin: 'manual' } },
      { issues: draft.issues.filter((issue) => issue.path !== LIEU_NAISSANCE) },
    );
    vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar: edited });
    vi.mocked(markSarReviewedFn).mockResolvedValueOnce({
      sar: written(edited, { [DATE_NAISSANCE]: { reviewed: true } }),
    });
    renderTab({ sar: draft, step: 'draft' });
    await findRow(LIEU_NAISSANCE);
    const filter = () => screen.getByRole('switch', { name: /sar:draft.to_review_filter/ });
    fireEvent.click(filter());
    await waitFor(() => expect(document.getElementById(`sar-node-${NOM_NAISSANCE}`)).toBeNull());

    const lieu = within(rowOf(LIEU_NAISSANCE)).getByRole<HTMLInputElement>('textbox');
    fireEvent.change(lieu, { target: { value: 'Paris' } });
    fireEvent.blur(lieu);
    expect(await within(rowOf(LIEU_NAISSANCE)).findByText('sar:draft.status.human')).toBeTruthy();
    expect(within(rowOf(LIEU_NAISSANCE)).getByRole('button', { name: 'sar:draft.value.undo' })).toBeTruthy();

    fireEvent.click(within(rowOf(DATE_NAISSANCE)).getByRole('button', { name: 'sar:draft.value.accept' }));
    expect(await within(rowOf(DATE_NAISSANCE)).findByText('sar:draft.status.accepted')).toBeTruthy();
    expect(screen.getByText('sar:draft.section.to_review:6')).toBeTruthy();

    fireEvent.click(filter());
    await waitFor(() => expect(document.getElementById(`sar-node-${NOM_NAISSANCE}`)).not.toBeNull());
    fireEvent.click(filter());
    await waitFor(() => expect(document.getElementById(`sar-node-${LIEU_NAISSANCE}`)).toBeNull());
    expect(document.getElementById(`sar-node-${DATE_NAISSANCE}`)).toBeNull();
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
  it('switches between Case Agent and Case, links Questions to fields, and supports choose, answer, dismiss, and refused dismissal', async () => {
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
      severity: null,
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
      severity: null,
      paths: [],
      text: 'operation line not created: transactions/txn_009025 for Paul Martin (cl-42) on acc-7',
      options: [],
    };
    const beneficiaryQuestion: SarQuestion = {
      id: '5a700000-0000-4000-8000-00000000009a',
      kind: 'review_finding',
      status: 'open',
      blocking: false,
      severity: 'major',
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
    fireEvent.click(within(panel).getByRole('button', { name: 'sar:panel.agent.guided.show_all' }));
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
    fireEvent.click(within(reopened).getByRole('tab', { name: /sar:panel\.tabs\.case_agent/ }));
    fireEvent.click(within(reopened).getByRole('button', { name: 'sar:panel.agent.guided.show_all' }));

    // A Question with no paths hides the free-text input and links both table/id and bare known object IDs.
    const contextCard = within(reopened).getByRole('article', { name: /^operation line not created/ });
    expect(within(contextCard).queryByRole('textbox', { name: 'sar:panel.questions.answer_input' })).toBeNull();
    fireEvent.click(
      within(contextCard).getByRole('button', { name: 'sar:inputs.table.go_to:transactions,txn_009025' }),
    );
    expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'inputs', table: 'transactions', object: 'txn_009025' });
    const clientLink = within(contextCard).getByRole('button', { name: /^sar:draft\.reference\.go_to:Paul Martin/ });
    expect(clientLink.textContent).not.toContain('cl-42');
    expect(clientLink.title).toBe('cl-42');
    fireEvent.click(clientLink);
    await waitFor(() =>
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(rowOf('personnes.pp[pp-1]')),
    );
    fireEvent.click(
      within(contextCard).getByRole('button', { name: 'sar:draft.reference.go_to:Reference Financiere Iban 1' }),
    );
    await waitFor(() =>
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(
        rowOf('personnes.pp[pp-1].referencesFinancieres.referenceFinanciereIban[referenceFinanciereIban-1]'),
      ),
    );

    // A Question links to its field and jumps to it in Draft & edit.
    const blockingCard = await within(reopened).findByRole('article', { name: blockingQuestion.text });
    fireEvent.click(
      within(blockingCard).getByRole('button', { name: 'sar:panel.questions.go_to_field:Lieu de naissance' }),
    );
    await waitFor(() =>
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(rowOf(LIEU_NAISSANCE)),
    );

    // Dismissing a blocking Question is refused with a message.
    vi.mocked(dismissSarQuestionFn).mockResolvedValueOnce({ error: 'sar_question_not_dismissable', issues: [] });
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
    expect(within(rowOf(LIEU_NAISSANCE)).getByRole<HTMLInputElement>('textbox').value).toBe('Marseille');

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
        within(rowOf('personnes.pp[pp-1].etatCivil.nationalite')).getByRole('combobox', { name: 'Nationalité' })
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

  it('numbers the items of a Question that asks for the same field of several of them', async () => {
    const path = (index: number) => `work.transactions[transactions-${index}].beneficiaireLibre`;
    const question: SarQuestion = {
      id: '5a700000-0000-4000-8000-00000000009b',
      kind: 'question',
      status: 'open',
      blocking: false,
      severity: null,
      paths: [path(1), path(2)],
      text: 'Who received these payments?',
      options: [],
    };
    vi.mocked(listSarQuestionsFn).mockResolvedValue([question]);
    renderTab({ sar: draft, step: 'draft' });

    const card = within(await screen.findByRole('article', { name: question.text }));
    const select = card.getByRole('combobox', { name: 'sar:panel.questions.fields' });
    const labels = within(select)
      .getAllByRole('option')
      .map((option) => option.textContent ?? '');
    const group = schema.nodes['work.transactions[]']!.label;
    const field = schema.nodes['work.transactions[].beneficiaireLibre']!.label;
    expect(labels).toEqual([`${group} 1 · ${field}`, `${group} 2 · ${field}`]);
    for (const label of labels) {
      expect(card.getByRole('button', { name: `sar:panel.questions.go_to_field:${label}` })).toBeTruthy();
    }
  });

  describe('a Question on several fields, answered one at a time', () => {
    const payeeOf = (index: number) => `work.transactions[transactions-${index}].beneficiaireLibre`;
    const labelOf = (index: number) =>
      `${schema.nodes['work.transactions[]']!.label} ${index} · ${schema.nodes['work.transactions[].beneficiaireLibre']!.label}`;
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
        .queryAllByRole('button', { name: /^sar:panel\.questions\.go_to_field:/ })
        .map((link) => link.getAttribute('aria-label')?.replace('sar:panel.questions.go_to_field:', ''));
    const type = (card: HTMLElement, value: string) =>
      fireEvent.change(within(card).getByRole('textbox', { name: 'sar:panel.questions.answer_input' }), {
        target: { value },
      });
    const typedIn = (card: HTMLElement) =>
      within(card).getByRole<HTMLInputElement>('textbox', { name: 'sar:panel.questions.answer_input' }).value;
    const submit = (card: HTMLElement) =>
      fireEvent.click(within(card).getByRole('button', { name: 'sar:panel.questions.answer_submit' }));

    async function openPayees() {
      vi.mocked(listSarQuestionsFn).mockResolvedValue([earlier, payees]);
      renderTab({ sar: draft, step: 'draft' });
      fireEvent.change(await screen.findByRole('combobox', { name: 'sar:panel.agent.guided.jump_to_question' }), {
        target: { value: payees.id },
      });
      return screen.findByRole('article', { name: payees.text });
    }

    it('drops each answered field, and leaves the card only after the last one', async () => {
      const card = await openPayees();
      expect(fieldLinks(card)).toEqual([labelOf(1), labelOf(2), labelOf(3)]);

      let sar = draft;
      for (const [index, left] of [
        [1, [labelOf(2), labelOf(3)]],
        [2, [labelOf(3)]],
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
        expect(screen.getByRole('article', { name: payees.text })).toBe(card);
        expect(typedIn(card)).toBe('');
      }

      sar = written(sar, { [payeeOf(3)]: { value: 'Payee 3', humanValue: true } });
      vi.mocked(answerSarQuestionFn).mockResolvedValueOnce({ sar });
      vi.mocked(listSarQuestionsFn).mockResolvedValue([earlier]);
      type(card, 'Payee 3');
      submit(card);
      expect(await screen.findByRole('article', { name: earlier.text })).toBeTruthy();
      expect(screen.queryByRole('article', { name: payees.text })).toBeNull();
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
      await waitFor(() => expect(fieldLinks(card)).toEqual([labelOf(2), labelOf(3)]));
      type(card, 'Payee 2');
      refreshed.resolve([earlier, replacement]);
      const followed = await screen.findByRole('article', { name: replacement.text });
      expect(typedIn(followed)).toBe('Payee 2');
      expect(screen.queryByRole('article', { name: earlier.text })).toBeNull();
    });

    it('guides the Draft to the next Question when the backend closes this one on a partial answer', async () => {
      const card = await openPayees();
      vi.mocked(answerSarQuestionFn).mockResolvedValueOnce({
        sar: written(draft, { [payeeOf(1)]: { value: 'Payee 1', humanValue: true } }),
      });
      const refreshed = Promise.withResolvers<SarQuestion[]>();
      vi.mocked(listSarQuestionsFn).mockReturnValue(refreshed.promise);
      type(card, 'Payee 1');
      submit(card);
      const lastScrolled = () => vi.mocked(Element.prototype.scrollIntoView).mock.contexts.at(-1);
      await waitFor(() => expect(lastScrolled()).toBe(rowOf(payeeOf(2))));
      refreshed.resolve([earlier]);
      expect(await screen.findByRole('article', { name: earlier.text })).toBeTruthy();
      await waitFor(() => expect(lastScrolled()).toBe(rowOf(LIEU_NAISSANCE)));
    });

    it('keeps a typed answer with its field when others change in the Draft', async () => {
      const card = await openPayees();
      type(card, 'Payee 1');
      let sar = draft;
      const editInDraft = (value: string) => {
        sar = written(sar, { [payeeOf(1)]: { value, humanValue: true } });
        vi.mocked(updateSarFieldsFn).mockResolvedValueOnce({ sar });
        const input = within(rowOf(payeeOf(1))).getByRole('textbox');
        fireEvent.change(input, { target: { value } });
        fireEvent.blur(input);
      };
      editInDraft('Typed in the Draft');
      await waitFor(() => expect(fieldLinks(card)).toEqual([labelOf(2), labelOf(3)]));
      expect(typedIn(card)).toBe('');

      type(card, 'Payee 2');
      editInDraft('');
      await waitFor(() => expect(fieldLinks(card)).toEqual([labelOf(1), labelOf(2), labelOf(3)]));
      expect(typedIn(card)).toBe('Payee 2');
    });
  });

  it('runs an optional Re-check job, shows its progress, and surfaces its findings as Questions', async () => {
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
    expect(await within(panel).findByText('sar:panel.agent.briefing.title')).toBeTruthy();

    const result = (await screen.findByText('sar:recheck.found:1')).closest<HTMLElement>('[role="status"]')!;
    fireEvent.click(within(result).getByRole('button', { name: 'sar:recheck.show' }));
    const finding = within(panel).getByRole('article', { name: findingQuestion.text });
    await waitFor(() => expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(finding));
    fireEvent.click(within(result).getByRole('button', { name: 'sar:recheck.dismiss' }));
    expect(screen.queryByText('sar:recheck.found:1')).toBeNull();
  });

  it('says when a Re-check found nothing new', async () => {
    const job = { ...adaptSarJob(jobRunningDto), id: REVIEW_JOB_ID, kind: 'review' as const, status: 'done' as const };
    vi.mocked(startSarReviewCheckFn).mockResolvedValueOnce({ job });
    vi.mocked(getSarJobFn).mockResolvedValue(job);
    renderTab({ sar: draft, step: 'draft' });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:recheck.button' }));
    expect(await screen.findByText('sar:recheck.none_found')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'sar:recheck.show' })).toBeNull();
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
    vi.mocked(createSarExportFn).mockResolvedValue({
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
    // Every blocked attempt scrolls back to the top, where the issues show.
    const topScrolls = () =>
      vi.mocked(Element.prototype.scrollIntoView).mock.contexts.filter((element) => element === card.parentElement);
    await waitFor(() => expect(topScrolls()).toHaveLength(1));
    fireEvent.click(await screen.findByRole('button', { name: 'sar:export.generate' }));
    await waitFor(() => expect(topScrolls()).toHaveLength(2));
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

  it('lists what blocks a regeneration in Review & file, and keeps it while its Fix link opens the field', async () => {
    const path = 'personnes.pp[pp-1].implication';
    const issue = { path, code: 'required', message: 'implication is required', severity: 'blocking' as const };
    const sar: Sar = { ...draft, exportsCount: 1, issues: [{ ...issue, params: {} }] };
    vi.mocked(listSarQuestionsFn).mockResolvedValue([]);
    vi.mocked(listSarExportsFn).mockResolvedValue([makeExport(EXPORT_OLD_ID, draft.version - 1)]);
    vi.mocked(createSarExportFn).mockResolvedValue({ error: 'sar_export_blocked', issues: sar.issues });
    renderTab({ sar, step: 'review' });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:export.generate' }));
    const card = await screen.findByRole('alert', { name: 'sar:export.blocked.title' });
    fireEvent.click(await within(card).findByRole('button', { name: 'sar:export.blocked.fix' }));
    await waitFor(() => expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(rowOf(path)));
    expect(screen.getByRole('alert', { name: 'sar:export.blocked.title' })).toBeTruthy();
  });

  it('says a regeneration is blocked even when the schema cannot be read', async () => {
    const issue = { path: '', code: 'required', message: 'required', severity: 'blocking' as const, params: {} };
    vi.mocked(getSarSchemaFn).mockRejectedValue(new Error('network'));
    vi.mocked(listSarExportsFn).mockResolvedValue([makeExport(EXPORT_OLD_ID, draft.version - 1)]);
    vi.mocked(createSarExportFn).mockResolvedValue({ error: 'sar_export_blocked', issues: [issue] });
    renderTab({ sar: { ...draft, exportsCount: 1 }, step: 'review' });
    fireEvent.click(await screen.findByRole('button', { name: 'sar:export.generate' }));
    expect(await screen.findByRole('alert', { name: 'sar:export.blocked.title' })).toBeTruthy();
  });

  it('opens Review & file with the XML view, streaming download link, and dated export list after a successful export', async () => {
    const olderExport: SarExport = {
      id: EXPORT_OLD_ID,
      sarId: draft.id,
      version: 2,
      // Newest first by date: as strings, these two sort the other way round.
      createdAt: '2026-11-15T23:00:00Z',
      xsdCheck: null,
      documents: [],
      artifacts: [],
    };
    const latestExport: SarExport = {
      id: EXPORT_NEW_ID,
      sarId: draft.id,
      version: draft.version,
      createdAt: '2026-11-15T22:30:00-02:00',
      xsdCheck: null,
      documents: [],
      artifacts: [],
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
    // XML section starts collapsed by default with its download link still accessible in the header.
    const xmlSection = await screen.findByRole('region', { name: 'sar:review.xml_section' });
    expect(screen.queryByLabelText('sar:review.xml_view')).toBeNull();
    expect(within(xmlSection).queryByRole('button', { name: 'sar:review.xml_copy' })).toBeNull();
    const downloadLink = within(xmlSection).getByRole('link', { name: 'sar:review.download' });
    expect(downloadLink.getAttribute('href')).toBe(`/ressources/sar/export/${draft.id}/${EXPORT_NEW_ID}`);

    fireEvent.click(xmlSection.querySelector<HTMLElement>('[aria-expanded]')!);
    const xmlView = await screen.findByLabelText('sar:review.xml_view');
    expect(xmlView.textContent).toBe(latestXml);

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    fireEvent.click(within(xmlSection).getByRole('button', { name: 'sar:review.xml_copy' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(latestXml));
    expect(screen.getByLabelText('sar:review.xml_view')).toBeTruthy();

    // Previous exports list shows each export's formatted date and lets the analyst inspect older exports.
    const exportsSection = screen.getByRole('region', { name: 'sar:review.exports.title' });
    const exportItems = within(exportsSection).getAllByRole('listitem');
    expect(exportItems).toHaveLength(2);
    expect(exportItems[0]!.textContent).toContain('Nov 16, 2026');
    expect(exportItems[1]!.textContent).toContain('Nov 15, 2026');

    fireEvent.click(within(exportItems[1]!).getByRole('button'));
    await waitFor(() => expect(screen.getByLabelText('sar:review.xml_view').textContent).toBe(olderXml));

    expect(within(xmlSection).getByText('sar:review.historical')).toBeTruthy();
    expect(screen.getByText(`sar:review.outdated:2,${draft.version}`)).toBeTruthy();
    expect(screen.queryByText('sar:panel.agent.before_send.valid')).toBeNull();

    // Going back to Draft & edit works.
    fireEvent.click(screen.getByRole('button', { name: 'sar:review.back' }));
    expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'draft' });
  });

  it('orders Draft & edit questions by their fields, top to bottom, ahead of blocking-first priority', async () => {
    const lower: SarQuestion = {
      id: BLOCKING_QUESTION,
      kind: 'question',
      status: 'open',
      blocking: true,
      severity: 'blocking',
      paths: [LIEU_NAISSANCE],
      text: 'Confirm place of birth.',
      options: [],
    };
    const upper: SarQuestion = {
      id: NATIONALITY_QUESTION,
      kind: 'question',
      status: 'open',
      blocking: false,
      severity: null,
      paths: [NOM_NAISSANCE],
      text: 'Confirm birth name.',
      options: [],
    };
    vi.mocked(listSarQuestionsFn).mockResolvedValue([lower, upper]);
    renderTab({ sar: draft, step: 'draft' });
    const panel = await screen.findByRole('complementary', { name: 'sar:panel.label' });

    expect(await within(panel).findByText('sar:panel.agent.guided.next_up:1,2')).toBeTruthy();
    expect(within(panel).getByRole('article', { name: upper.text })).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: 'sar:panel.agent.guided.skip' }));
    expect(within(panel).getByText('sar:panel.agent.guided.next_up_blocking:2,2')).toBeTruthy();
    expect(within(panel).getByRole('article', { name: lower.text })).toBeTruthy();
  });

  it('shows Case Agent states across the flow: Inputs ready (A6), live drafting (A7), confidence briefing (A8), field focus (A9), guided questions + Undo (A3/A4), and issues triage (A10b)', async () => {
    renderTab({ sar: analysed, step: 'inputs' });
    const inputsPanel = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    expect(await within(inputsPanel).findByText('sar:panel.agent.inputs.ready')).toBeTruthy();
    expect(within(inputsPanel).queryByText('sar:panel.agent.inputs.prefill_placeholder')).toBeNull();
    cleanup();

    // A7 · Live task checklist in the side panel while a generation job runs.
    vi.mocked(getSarJobFn).mockResolvedValue(adaptSarJob(jobRunningDto));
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
      severity: null,
      paths: [],
      text: 'Optional check.',
      options: [],
    };
    vi.mocked(listSarQuestionsFn).mockResolvedValue([q2, q1]);
    renderTab({ sar: draft, step: 'draft' });
    const panel = await screen.findByRole('complementary', { name: 'sar:panel.label' });

    // A8 · Accept only high-confidence Case Agent values.
    fireEvent.click(await within(panel).findByText('sar:panel.agent.briefing.title'));
    const accepted = { ...draft, version: draft.version + 1 };
    vi.mocked(markSarReviewedFn).mockResolvedValueOnce({ sar: accepted });
    fireEvent.click(
      within(panel).getByRole('button', { name: `sar:panel.agent.briefing.accept_high:${highPaths.length}` }),
    );
    await waitFor(() =>
      expect(markSarReviewedFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, paths: highPaths },
      }),
    );

    if (lowPath) {
      fireEvent.click(within(panel).getByRole('button', { name: /sar:panel\.agent\.briefing\.review_low/ }));
      fireEvent.focus(rowOf(lowPath).querySelector<HTMLElement>('input, button')!);
      expect(await within(panel).findByText(/sar:panel.agent.focus.title/)).toBeTruthy();
      expect(within(panel).queryByText('sar:panel.agent.focus.alternatives_placeholder')).toBeNull();
    }

    // A3 · Guided mode pins blocking first (1 of 2), supports Skip for now, and A4 offers Undo after answering.
    expect(within(panel).getByText('sar:panel.agent.guided.next_up_blocking:1,2')).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: 'sar:panel.agent.guided.show_all' }));
    fireEvent.click(within(panel).getByRole('button', { name: 'sar:panel.agent.guided.start:2' }));
    await waitFor(() =>
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(rowOf(LIEU_NAISSANCE)),
    );
    expect(within(panel).getByRole('article', { name: q1.text })).toBeTruthy();
    expect(within(panel).queryByRole('article', { name: q2.text })).toBeNull();
    fireEvent.click(within(panel).getByRole('button', { name: 'sar:panel.agent.guided.skip' }));
    expect(within(panel).getByRole('article', { name: q2.text })).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: 'sar:panel.agent.guided.skip' }));

    const afterAnswer = written(accepted, { [LIEU_NAISSANCE]: { value: 'Nice', origin: 'manual' } });
    vi.mocked(answerSarQuestionFn).mockResolvedValueOnce({ sar: afterAnswer });
    vi.mocked(listSarQuestionsFn).mockResolvedValue([q2]);
    fireEvent.change(within(panel).getByRole('textbox', { name: 'sar:panel.questions.answer_input' }), {
      target: { value: 'Nice' },
    });
    fireEvent.click(within(panel).getByRole('button', { name: 'sar:panel.questions.answer_submit' }));
    const undoButton = await within(panel).findByRole('button', { name: 'sar:draft.value.undo' });
    expect(await within(panel).findByRole('article', { name: q2.text })).toBeTruthy();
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
    fireEvent.click(within(panel).getByText('sar:panel.agent.issues.title'));
    const filters = within(panel).getByRole('group', { name: 'sar:panel.agent.issues.title' });
    const warnings = within(filters).getByRole('button', { name: /sar:panel.agent.issues.warnings/ });
    fireEvent.click(warnings);
    expect(warnings.getAttribute('aria-pressed')).toBe('true');
    cleanup();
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

  it.each(['inputs', 'review'] as const)('marks every step complete once the SAR is filed, from %s', async (step) => {
    const stepNames = async (sar: Sar) => {
      renderTab({ sar, step });
      const stepper = within(await screen.findByRole('navigation', { name: 'sar:steps.label' }));
      return stepper.getAllByRole('button').map((button) => button.textContent);
    };
    expect((await stepNames(exported))[2]).toBe('3sar:steps.review');
    cleanup();
    const filedNames = await stepNames(makeFiledSar(exported));
    expect(filedNames).toHaveLength(3);
    for (const name of filedNames) expect(name).toMatch(/^sar:steps\./);
  });

  it('opens Filed and Cancelled SARs from the history read-only and offers Create SAR again', async () => {
    const filed = makeFiledSar(
      { ...draft, exportsCount: 2 },
      {
        receiptReference: 'TRF-2026-0042',
        filedAt: '2026-12-11',
        acknowledgment: { id: '5a700000-0000-4000-8000-000000000301', fileName: 'ar.pdf', size: 1200, createdAt: '' },
      },
    );
    vi.mocked(getSarFn).mockResolvedValue(filed);
    renderTab({
      sar: null,
      summaries: [
        {
          ...summaryOf(fresh),
          id: '5a700000-0000-4000-8000-0000000000c1',
          status: 'cancelled',
          createdAt: '2026-11-01',
          cancelReason: 'Opened on the wrong customer',
        },
        { ...summaryOf(draft), status: 'filed', filedAt: '2026-12-11', receiptReference: 'TRF-2026-0042' },
      ],
      capabilities: ALL_ON,
      caseDetail: { ...sampleCaseDetail, id: fresh.caseId },
    });

    const history = await screen.findByRole('region', { name: 'sar:history.title:2' });
    const [newest, oldest] = within(history).getAllByRole('listitem');
    expect(newest!.textContent).toContain('TRF-2026-0042');
    expect(oldest!.textContent).toContain('sar:status.cancelled');
    expect(within(oldest!).getByText('Opened on the wrong customer')).toBeTruthy();
    expect(within(newest!).queryByText('Opened on the wrong customer')).toBeNull();
    expect(screen.getByText('sar:history.no_current')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'sar:create.button' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'sar:tab_history:sar:status.filed' })).toBeTruthy();

    fireEvent.click(within(newest!).getByRole('button', { name: 'common:open' }));
    expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'review', sar: draft.id });
    expect((await screen.findAllByText(/sar:state.filed:TRACFIN,Dec 11, 2026,TRF-2026-0042/)).length).toBe(1);
    const artifacts = screen.getByRole('region', { name: 'sar:filing.artifacts' });
    expect(within(artifacts).getByRole('link', { name: 'sar:filing.download_acknowledgment' })).toBeTruthy();
    expect(
      within(artifacts)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual([
      `/ressources/sar/export/${draft.id}/${passed.id}`,
      `/ressources/sar/acknowledgment/${draft.id}/${filed.filing!.acknowledgment!.id}`,
    ]);
    expect(screen.queryByRole('button', { name: /sar:filing|sar:actions|sar:complement/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'sar:review.back' }));
    expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'draft', sar: draft.id });
    const lieu = within(await findRow(LIEU_NAISSANCE)).getByRole<HTMLInputElement>('textbox');
    expect(lieu.disabled).toBe(true);
    expect(screen.queryByText('sar:draft.read_only')).toBeNull();
    expect(screen.queryByRole('button', { name: 'sar:draft.value.accept' })).toBeNull();
    fireEvent.keyDown(document, { key: 'Enter', code: 'Enter' });
    fireEvent.keyDown(document, { key: 'e', code: 'KeyE' });
    expect(updateSarFieldsFn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'sar:history.back' }));
    expect(await screen.findByText('sar:history.no_current')).toBeTruthy();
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
    const analysis = await screen.findByRole('textbox', { name: 'sar:draft.analysis' });
    fireEvent.change(analysis, { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'sar:actions.cancel' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.change(dialog.getByRole('textbox'), { target: { value: 'Duplicate' } });
    const confirm = dialog.getByRole('button', { name: 'sar:actions.cancel' });
    fireEvent.click(confirm);
    await screen.findByText('sar:save.blocked_by_error');
    expect(transitionSarFn).not.toHaveBeenCalled();

    vi.mocked(transitionSarFn).mockResolvedValueOnce({ sar: cancelled });
    vi.mocked(listCaseSarsFn).mockResolvedValue([summaryOf(cancelled)]);
    vi.mocked(getSarFn).mockResolvedValue(cancelled);
    fireEvent.click(confirm);
    expect(await screen.findByRole('button', { name: 'sar:history.back' })).toBeTruthy();
    expect(transitionSarFn).toHaveBeenCalledWith({
      data: { action: 'cancel', sarId: pending.id, version: saved.version, reason: 'Duplicate' },
    });
    expect(onSearchChange).toHaveBeenLastCalledWith({ step: 'draft', tab: 'context', sar: pending.id });
    expect(screen.queryByText('sar:save.error')).toBeNull();
  });

  it('files only an eligible export, and reuses the uploaded proof on retry', async () => {
    const current: Sar = { ...exported, status: 'pending', allowedActions: ['file', 'cancel'] };
    const onCaseChanged = vi.fn();
    renderTab({ sar: current, step: 'review', capabilities: ALL_ON, onCaseChanged });

    expect(await screen.findByRole('link', { name: 'sar:tab_state:sar:status.pending,3,3' })).toBeTruthy();
    expect(await screen.findByRole('region', { name: 'sar:recap.persons' })).toBeTruthy();
    expect(screen.getByText(`sar:recap.source:${draft.version}`)).toBeTruthy();
    expect(screen.getByText('sar:xsd.passed_hint')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'sar:review.tabs.download' }));
    const exportsSection = await screen.findByRole('region', { name: 'sar:review.exports.title' });
    fireEvent.click(within(exportsSection).getAllByRole('button')[1]!);
    expect(await screen.findByText("Element 'montant' is not a valid decimal.")).toBeTruthy();
    expect(screen.getByRole('button', { name: 'sar:export.blocked.fix' })).toBeTruthy();
    expect(reviewFooter().getByRole<HTMLButtonElement>('button', { name: 'sar:filing.mark_as_filed' }).disabled).toBe(
      true,
    );

    fireEvent.click(within(exportsSection).getAllByRole('button')[0]!);
    const fileButton = reviewFooter().getByRole<HTMLButtonElement>('button', { name: 'sar:filing.mark_as_filed' });
    await waitFor(() => expect(fileButton.disabled).toBe(false));
    fireEvent.click(fileButton);
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('sar:filing.receipt_reference'), { target: { value: ' TRF-1 ' } });
    const proof = new File(['%PDF'], 'ar.pdf', { type: 'application/pdf' });
    fireEvent.change(within(dialog).getByLabelText(/^sar:filing\.acknowledgment/), { target: { files: [proof] } });

    const acknowledgment = { id: '5a700000-0000-4000-8000-000000000301', fileName: 'ar.pdf', size: 4, createdAt: '' };
    vi.mocked(uploadSarAcknowledgmentFn)
      .mockResolvedValueOnce({ error: 'sar_version_conflict', issues: [] })
      .mockResolvedValue({ acknowledgment });
    fireEvent.click(within(dialog).getByRole('button', { name: 'sar:filing.mark_as_filed' }));
    expect(await within(dialog).findByText('sar:filing.upload_failed')).toBeTruthy();
    expect(onCaseChanged).toHaveBeenCalledOnce();
    expect(listSarExportsFn).toHaveBeenCalledTimes(2);
    expect(transitionSarFn).not.toHaveBeenCalled();

    vi.mocked(transitionSarFn).mockRejectedValueOnce(new Error('network'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'sar:filing.retry' }));
    expect(await within(dialog).findByText('sar:filing.file_failed')).toBeTruthy();

    const filedSar = makeFiledSar(current, {
      receiptReference: 'TRF-1',
      filedAt: Temporal.Now.plainDateISO().toString(),
      acknowledgment,
    });
    vi.mocked(listCaseSarsFn).mockResolvedValue([summaryOf(filedSar)]);
    vi.mocked(transitionSarFn).mockResolvedValueOnce({ sar: filedSar });
    vi.mocked(getSarFn).mockResolvedValue(filedSar);
    fireEvent.click(within(dialog).getByRole('button', { name: 'sar:filing.retry' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByRole('button', { name: 'sar:history.back' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'sar:filing.artifacts' }).textContent).toContain('TRF-1');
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

  it.each([true, false])(
    'shows XSD results outside the Download view only with exportChecks (%s)',
    async (exportChecks) => {
      const current: Sar = { ...exported, status: 'pending', allowedActions: ['file', 'cancel'] };
      renderTab({ sar: current, step: 'review', capabilities: { ...ALL_ON, exportChecks } });
      const fileButton = () =>
        reviewFooter().getByRole<HTMLButtonElement>('button', { name: 'sar:filing.mark_as_filed' });
      await waitFor(() => expect(fileButton().disabled).toBe(false));
      expect(screen.queryByText('sar:panel.review.xsd_passed') !== null).toBe(exportChecks);
      fireEvent.click(fileButton());
      const dialog = await screen.findByRole('dialog');
      expect(dialog.querySelector('[data-xsd]') !== null).toBe(exportChecks);
    },
  );

  it('files without an acknowledgment of receipt, which is optional', async () => {
    const current: Sar = { ...exported, status: 'pending', allowedActions: ['file', 'cancel'] };
    renderTab({ sar: current, step: 'review', capabilities: ALL_ON });

    fireEvent.click(await screen.findByRole('tab', { name: 'sar:review.tabs.download' }));
    await screen.findByRole('region', { name: 'sar:review.exports.title' });
    const readiness = screen.getByRole('region', { name: 'sar:steps.review' });
    expect(within(readiness).getByRole('button', { name: 'sar:filing.mark_as_filed' })).toBeTruthy();
    const fileButton = reviewFooter().getByRole<HTMLButtonElement>('button', { name: 'sar:filing.mark_as_filed' });
    await waitFor(() => expect(fileButton.disabled).toBe(false));
    fireEvent.click(fileButton);
    const dialog = await screen.findByRole('dialog');
    const submit = within(dialog).getByRole<HTMLButtonElement>('button', { name: 'sar:filing.mark_as_filed' });
    expect(submit.disabled).toBe(true);
    fireEvent.change(within(dialog).getByLabelText('sar:filing.receipt_reference'), { target: { value: 'TRF-2' } });
    expect(submit.disabled).toBe(false);

    vi.mocked(transitionSarFn).mockRejectedValueOnce(new Error('network'));
    fireEvent.click(submit);
    expect(await within(dialog).findByText('sar:filing.file_failed_without_acknowledgment')).toBeTruthy();

    const filedSar = makeFiledSar(current, {
      receiptReference: 'TRF-2',
      filedAt: Temporal.Now.plainDateISO().toString(),
      acknowledgment: null,
    });
    vi.mocked(listCaseSarsFn).mockResolvedValue([summaryOf(filedSar)]);
    vi.mocked(transitionSarFn).mockResolvedValueOnce({ sar: filedSar });
    vi.mocked(getSarFn).mockResolvedValue(filedSar);
    fireEvent.click(within(dialog).getByRole('button', { name: 'sar:filing.retry' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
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
    const artifacts = await screen.findByRole('region', { name: 'sar:filing.artifacts' });
    expect(within(artifacts).queryByRole('link', { name: 'sar:filing.download_acknowledgment' })).toBeNull();
  });

  it('announces filing as coming soon while its switch is off, and offers it with the shipped switches', async () => {
    const pending: Sar = { ...exported, status: 'pending', allowedActions: ['file', 'cancel'] };
    renderTab({ sar: pending, step: 'review', capabilities: { ...ALL_ON, manualFiling: false } });
    const soon = await screen.findByRole('button', {
      name: 'sar:filing.mark_as_filed',
      description: 'sar:soon.filing',
    });
    expect(soon.hasAttribute('disabled')).toBe(true);

    cleanup();
    renderTab({ sar: pending, step: 'review', capabilities: SAR_CAPABILITIES });
    await screen.findByRole('tab', { name: 'sar:review.tabs.report' });
    expect(screen.queryByRole('button', { name: 'sar:filing.mark_as_filed', description: /sar:soon/ })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'sar:filing.mark_as_filed' }).length).toBeGreaterThan(0);
    expect(reviewFooter().getByRole('link', { name: 'sar:review.download' }).getAttribute('href')).toBe(
      `/ressources/sar/export/${draft.id}/${EXPORT_NEW_ID}`,
    );
    expect(screen.getByText('sar:review.next_steps.submit:TRACFIN')).toBeTruthy();
    // The backend does not serve supporting documents yet.
    expect(screen.queryByRole('tab', { name: /common:documents/ })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'sar:review.tabs.download' }));
    expect(await screen.findByText('sar:soon.export_checks')).toBeTruthy();
    expect(screen.queryByText(/sar:xsd\./)).toBeNull();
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

  it('manages Documents in Review & file between Report and Download, retries failed link without re-uploading, enforces limits, and shows frozen docs when Filed', async () => {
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
    await screen.findByRole('tab', { name: 'sar:review.tabs.report' });
    await waitFor(() => {
      const reviewTabs = screen
        .getAllByRole('tab')
        .filter((tab) => /sar:review\.tabs\.|common:documents/.test(tab.textContent ?? ''));
      expect(reviewTabs.map((t) => t.textContent)).toEqual([
        'sar:review.tabs.report',
        'common:documents1',
        'sar:review.tabs.download',
      ]);
    });
    fireEvent.click(await screen.findByRole('tab', { name: /common:documents/ }));
    expect(await screen.findByText('id-scan.pdf')).toBeTruthy();
    expect(screen.getAllByText('sar:documents.delivery.embedded_xml').length).toBeGreaterThan(0);
    expect(screen.getAllByText('sar:documents.delivery.listed_only').length).toBeGreaterThan(0);
    expect(
      screen.getByRole<HTMLInputElement>('checkbox', { name: 'sar:documents.select_file:notes.txt' }).disabled,
    ).toBe(true);

    // Selecting an identity attachment type reveals conditional identity details and requires document number.
    fireEvent.change(screen.getByLabelText('sar:documents.facts.type'), { target: { value: 'TA2' } });
    expect(screen.getByLabelText('sar:documents.facts.document_number')).toBeTruthy();
    const saveDetails = screen.getByRole<HTMLButtonElement>('button', { name: 'sar:documents.save_details' });
    expect(saveDetails.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('sar:documents.facts.document_number'), { target: { value: 'ID-9988' } });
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
    expect(await screen.findByText('sar:documents.export_invalidated')).toBeTruthy();
    expect(reviewFooter().getByRole<HTMLButtonElement>('button', { name: 'sar:filing.mark_as_filed' }).disabled).toBe(
      true,
    );

    // Add document: upload succeeds, link fails, retry links WITHOUT re-uploading.
    const pdf = new File(['%PDF'], 'wire.pdf', { type: 'application/pdf' });
    vi.mocked(uploadSarCaseDocumentFn).mockResolvedValueOnce({ caseFileId: FILE_UPLOADED, fileName: 'wire.pdf' });
    vi.mocked(updateSarDocumentsFn).mockRejectedValueOnce(new Error('link failed'));
    fireEvent.change(screen.getByLabelText('sar:documents.add_file_input'), { target: { files: [pdf] } });
    expect(await screen.findByText('sar:documents.link_failed:wire.pdf')).toBeTruthy();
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
    fireEvent.click(screen.getByRole('button', { name: 'sar:documents.retry_link' }));
    await waitFor(() => expect(screen.queryByText('sar:documents.link_failed:wire.pdf')).toBeNull());
    expect(uploadSarCaseDocumentFn).toHaveBeenCalledTimes(1);

    // Regenerating the report directly from the export-invalidated callout clears the warning.
    const refreshedExport = makeExport('5a700000-0000-4000-8000-000000000499', pending.version);
    vi.mocked(createSarExportFn).mockResolvedValueOnce({ export: refreshedExport });
    vi.mocked(listSarExportsFn).mockResolvedValue([refreshedExport, latestExport]);
    vi.mocked(listSarDocumentsFn).mockResolvedValue({ ...linkedDocs, exportInvalidated: false });
    fireEvent.click(screen.getByRole('button', { name: 'sar:export.generate' }));
    await waitFor(() => expect(screen.queryByText('sar:documents.export_invalidated')).toBeNull());
    expect(createSarExportFn).toHaveBeenCalledWith({ data: { sarId: pending.id, version: pending.version } });

    // Filed SAR shows frozen documents in Download alongside independent XML download and keeps Documents read-only.
    cleanup();
    const filedSar = makeFiledSar(exported, {
      filedAt: '2026-12-15',
      documents: [
        {
          caseFileId: FILE_A,
          fileName: 'id-scan.pdf',
          mimeType: 'application/pdf',
          size: 120_000,
          attachmentType: 'TA2',
          label: 'Scan',
          deliveryMode: 'embedded_xml',
        },
      ],
    });
    vi.mocked(listSarDocumentsFn).mockResolvedValue({ ...linkedDocs, frozen: true });
    renderTab({ sar: filedSar, step: 'review', capabilities: BLOCK2_ON });
    fireEvent.click(await screen.findByRole('button', { name: 'common:open' }));
    const frozenRegion = await screen.findByRole('region', { name: 'sar:documents.frozen_title' });
    expect(within(frozenRegion).getByText('id-scan.pdf')).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /sar:review\.download/ }).length).toBeGreaterThan(0);

    fireEvent.click(await screen.findByRole('tab', { name: /common:documents/ }));
    const docList = await screen.findByRole('list', { name: 'sar:documents.list_label' });
    expect(within(docList).getByText('id-scan.pdf')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'sar:documents.add' })).toBeNull();
    expect(
      within(docList).getByRole<HTMLInputElement>('checkbox', { name: 'sar:documents.select_file:id-scan.pdf' })
        .disabled,
    ).toBe(true);
  });

  it('shows Analysis only when the format has no Actions section', async () => {
    const sarWithoutActions: Sar = {
      ...draft,
      status: 'pending',
      structuredContext: {
        analysis: {
          text: 'Analysis only',
          draftText: null,
          origin: 'manual',
          reviewed: true,
          humanValue: true,
          maxLength: 23000,
          updatedAt: null,
        },
        actions: null,
        composedMaxLength: 23000,
        composedLength: 13,
        rewriteSupported: false,
      },
    };
    renderTab({ sar: sarWithoutActions, step: 'draft', tab: 'context', capabilities: BLOCK2_ON });

    const analysisBox = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' });
    expect(analysisBox.value).toBe('Analysis only');
    expect(screen.queryByRole('textbox', { name: 'common:actions' })).toBeNull();
    expect(screen.getByText('sar:draft.structured_context.help_analysis_only')).toBeTruthy();
    expect(screen.getByText('sar:draft.structured_context.composed_counter:13,23000')).toBeTruthy();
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

    const analysisBox = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'sar:draft.analysis' });
    const actionsBox = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'common:actions' });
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
    fireEvent.click(within(analysisSection).getByRole('button', { name: 'common:save' }));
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
    fireEvent.click(within(actionsSection).getByRole('button', { name: 'sar:draft.structured_context.revise' }));
    const proposalCard = await within(actionsSection).findByRole('region', {
      name: 'sar:draft.structured_context.proposal_title:common:actions',
    });
    expect(within(proposalCard).getByText('Account restricted and RFI issued.')).toBeTruthy();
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
    fireEvent.click(within(proposalCard).getByRole('button', { name: 'sar:draft.structured_context.apply_proposal' }));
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
    expect((await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'common:actions' })).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'sar:draft.structured_context.revise' })).toBeNull();
  });

  it('offers Draft a complement from a Filed SAR only when allowed and no current SAR exists, creates a linked Pending SAR and shows the relationship in history', async () => {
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
    fireEvent.click(await screen.findByRole('button', { name: 'common:open' }));

    const filedCard = await screen.findByRole('region', { name: 'sar:status.filed' });
    expect(within(filedCard).getByText('sar:panel.filed.receipt:ERMES-2026-001,Dec 14, 2026')).toBeTruthy();
    const draftComplement = within(filedCard).getByRole('button', { name: 'sar:complement.draft_button' });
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
    expect(await screen.findByText('sar:complement.of_receipt:ERMES-2026-001')).toBeTruthy();

    // History starts collapsed while a SAR is open; expanding it shows the complement relationship,
    // and opening a historical SAR collapses history again while hiding Draft a complement.
    const filedComplement = makeFiledSar(complementSar, { receiptReference: 'ERMES-2026-002' });
    cleanup();
    renderTab({
      sar: filedSar,
      summaries: [summaryOf(complementSar), summaryOf(filedComplement), summaryOf(filedSar)],
      step: 'review',
      capabilities: { ...BLOCK2_ON, documents: false },
    });
    const historyRegion = await screen.findByRole('region', { name: 'sar:history.title:2' });
    expect(within(historyRegion).queryByRole('list')).toBeNull();
    fireEvent.click(within(historyRegion).getByRole('heading', { name: 'sar:history.title:2' }));
    expect(await within(historyRegion).findByText('sar:complement.of_receipt:ERMES-2026-001')).toBeTruthy();
    const openButtons = within(historyRegion).getAllByRole('button', { name: 'common:open' });
    fireEvent.click(openButtons.at(-1)!);
    await waitFor(() => expect(within(historyRegion).queryByRole('list')).toBeNull());
    expect(screen.queryByRole('button', { name: 'sar:complement.draft_button' })).toBeNull();
  });

  it('supports collapsible sticky draft subheaders and separates multiple items in a list', async () => {
    const twoPersonsDraft: Sar = {
      ...draft,
      items: {
        ...draft.items,
        'personnes.pp': ['pp-1', 'pp-2'],
      },
      values: {
        ...draft.values,
        'personnes.pp[pp-2].etatCivil.nomNaissance': {
          value: 'Martin',
          origin: 'llm',
          confidence: 'high',
          reviewed: false,
          cleared: false,
          humanValue: false,
          sources: [],
          justification: null,
          computation: null,
        },
      },
    };
    renderTab({ sar: twoPersonsDraft, step: 'draft' });

    const sectionToggle = await waitFor(() => {
      const toggle = document.getElementById('sar-node-personnes-content-toggle');
      expect(toggle).not.toBeNull();
      return toggle!;
    });
    if (sectionToggle.getAttribute('aria-expanded') === 'false') fireEvent.click(sectionToggle);

    // Sticky top-level section header when open.
    expect(sectionToggle.className).toContain('sticky');

    const ppList = document.getElementById('sar-node-personnes.pp')!;
    // Visible separator between the two natural persons.
    expect(within(ppList).getAllByRole('none').length).toBeGreaterThanOrEqual(1);

    // Collapsing a person hides its fields; nested subgroups (e.g. Civil status, Address) are also sticky with decreasing z-index.
    const person1 = screen.getByRole('region', { name: /Personne physique 1/ });
    const person1Toggle = person1.querySelector<HTMLElement>('[aria-expanded]')!;
    expect(person1Toggle.getAttribute('aria-expanded')).toBe('true');
    const person1ContentId = person1Toggle.getAttribute('aria-controls');
    expect(person1ContentId && document.getElementById(person1ContentId)).toBeTruthy();
    expect(person1Toggle.className).toContain('sticky');

    const civilStatus = document.getElementById('sar-node-personnes.pp[pp-1].etatCivil')!;
    const civilStatusToggle = civilStatus.querySelector<HTMLElement>('[aria-expanded]')!;
    expect(civilStatusToggle.className).toContain('sticky');
    expect(Number(civilStatusToggle.style.zIndex)).toBeLessThan(Number(person1Toggle.style.zIndex));

    const address = document.getElementById('sar-node-personnes.pp[pp-1].coordonnees.adresse')!;
    const addressToggle = address.querySelector<HTMLElement>('[aria-expanded]')!;
    expect(addressToggle.className).toContain('sticky');
    expect(Number(addressToggle.style.zIndex)).toBeLessThan(Number(civilStatusToggle.style.zIndex));

    fireEvent.click(person1Toggle);
    expect(person1Toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(`sar-node-${NOM_NAISSANCE}`)).toBeNull();

    // Collapsing the list subheader hides all items inside it.
    const ppListToggle = ppList.querySelector<HTMLElement>('[aria-expanded]')!;
    fireEvent.click(ppListToggle);
    expect(ppListToggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('region', { name: /Personne physique 2/ })).toBeNull();

    // Expanding back restores items.
    fireEvent.click(ppListToggle);
    expect(screen.getByRole('region', { name: /Personne physique 2/ })).toBeTruthy();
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
  function activeField() {
    return document.querySelector<HTMLElement>('[data-sar-field][aria-current="true"]');
  }
  function toReviewSwitch() {
    return screen.getByRole('switch', { name: /sar:draft.to_review_filter/ });
  }
  function sidePanel() {
    return screen.queryByRole('complementary', { name: 'sar:panel.label' });
  }
  async function renderDraft() {
    renderTab({ sar: draft, step: 'draft' });
    await screen.findByRole('switch', { name: /sar:draft.to_review_filter/ });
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

  it('ignores rejection after collapsing the active field’s section', async () => {
    await renderDraft();
    focusOn(await findRow(LIEU_NAISSANCE));
    fireEvent.click(document.getElementById('sar-node-personnes-content-toggle')!);
    press('r', 'KeyR');
    expect(activeField()).toBeNull();
    expect(updateSarFieldsFn).not.toHaveBeenCalled();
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
    vi.mocked(markSarReviewedFn).mockRejectedValueOnce(new Error('Network failure'));
    press('Enter', 'Enter');
    await screen.findByText('sar:save.error');
    expect(screen.getByText(`sar:draft.selection.count:${sectionFields.length}`)).toBeTruthy();
    vi.mocked(markSarReviewedFn).mockResolvedValueOnce({ sar: draft });
    press('Enter', 'Enter');
    await waitFor(() => expect(markSarReviewedFn).toHaveBeenCalledTimes(2));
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
    renderTab({ sar: analysed });
    const generate = (await screen.findAllByRole<HTMLButtonElement>('button', { name: /sar:inputs.generate/ }))[0]!;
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
      const helpTrigger = screen.getByRole('button', { name: /sar:shortcuts\.open/ });
      focusOn(helpTrigger);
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
      await waitFor(() => expect(document.activeElement).toBe(helpTrigger));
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

describe('MAR-2548: Case Agent pre-fill, chat, Warning triage and Audit trail', () => {
  const PREFILL_JOB_ID = '5a700000-0000-4000-8000-000000000601';
  const MESSAGE_ID = '5a700000-0000-4000-8000-000000000602';
  const SUGGESTED_QUESTION = '5a700000-0000-4000-8000-000000000603';
  const prefilled: Sar = { ...fresh, prefill: { jobId: PREFILL_JOB_ID, status: 'done', error: null } };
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
  const withSuggestion = (state: 'suggested' | 'excluded') =>
    candidatesDto
      .map(adaptSarCandidate)
      .map((candidate) =>
        candidate.objectId === 'tx-1003'
          ? { ...candidate, suggestion: { state, reason: 'Same counterparty as tx-1001.', sources: [] } }
          : candidate,
      );

  it('pre-fills before the first Draft, briefs blocking first, lets the analyst exclude a suggestion, and blocks Generate on an open blocking Question', async () => {
    vi.mocked(startSarPrefillFn).mockResolvedValue({
      job: { ...adaptSarJob(jobStartedDto), id: PREFILL_JOB_ID, kind: 'prefill' },
    });
    renderTab({ sar: fresh, capabilities: on({ prefill: true }) });
    const panel = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    fireEvent.click(await within(panel).findByRole('button', { name: 'sar:panel.agent.prefill.start' }));
    await waitFor(() => expect(startSarPrefillFn).toHaveBeenCalledWith({ data: { sarId: fresh.id } }));
    cleanup();

    vi.mocked(listSarQuestionsFn).mockResolvedValue([blockingBeforeDraft]);
    vi.mocked(listSarCandidatesFn).mockResolvedValue(withSuggestion('suggested'));
    vi.mocked(updateSarSuggestionsFn).mockResolvedValue({ sar: { ...prefilled, version: fresh.version + 1 } });
    renderTab({ sar: prefilled, capabilities: on({ prefill: true }) });
    const briefing = await screen.findByRole('region', { name: 'sar:panel.agent.prefill.done' });
    expect(await within(briefing).findByText('sar:panel.agent.prefill.suggested:1')).toBeTruthy();
    expect(within(briefing).getByText('sar:panel.agent.prefill.blocking:1')).toBeTruthy();
    const question = await screen.findByRole('article', { name: blockingBeforeDraft.text });
    expect(within(question).getByText(/Same counterparty as tx-1001/)).toBeTruthy();
    expect((await screen.findAllByText('sar:inputs.blockers.blocking_questions:1')).length).toBeGreaterThan(0);
    for (const generate of screen.getAllByRole<HTMLButtonElement>('button', { name: /sar:inputs.generate/ })) {
      expect(generate.disabled).toBe(true);
    }

    fireEvent.click(screen.getByRole('tab', { name: 'sar:inputs.table.suggested_tab:1' }));
    expect(screen.getByRole('button', { name: 'sar:inputs.object_number:transactions,4' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'sar:inputs.object_number:transactions,1' })).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'sar:inputs.table.exclude_id:sar:inputs.object_number:transactions,4' }),
    );
    await waitFor(() =>
      expect(updateSarSuggestionsFn).toHaveBeenCalledWith({
        data: {
          sarId: fresh.id,
          version: fresh.version,
          updates: [{ table: 'transactions', objectId: 'tx-1003', state: 'excluded' }],
        },
      }),
    );
  });

  it('stops a running job and, with full Question Undo, reopens the answered Question in one write', async () => {
    vi.mocked(getSarJobFn).mockResolvedValue({
      ...adaptSarJob(jobRunningDto),
      id: PREFILL_JOB_ID,
      kind: 'prefill',
    });
    vi.mocked(cancelSarJobFn).mockResolvedValue({
      job: { ...adaptSarJob(jobRunningDto), id: PREFILL_JOB_ID, kind: 'prefill', status: 'failed' },
    });
    renderTab({
      sar: {
        ...fresh,
        activeJobId: PREFILL_JOB_ID,
        prefill: { jobId: PREFILL_JOB_ID, status: 'running', error: null },
      },
      capabilities: on({ prefill: true, stopJob: true }),
    });
    expect(await screen.findByText('sar:panel.agent.working.prefill_title')).toBeTruthy();
    expect(screen.getByText('sar:panel.agent.prefill.browsable')).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'sar:inputs.object_number:transactions,1' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'sar:panel.agent.working.stop' }));
    await waitFor(() => expect(cancelSarJobFn).toHaveBeenCalledWith({ data: { jobId: PREFILL_JOB_ID } }));
    cleanup();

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
    vi.mocked(listSarQuestionsFn).mockResolvedValue([question]);
    const answered = written(draft, { [LIEU_NAISSANCE]: { value: 'Nice', origin: 'manual' } });
    vi.mocked(answerSarQuestionFn).mockResolvedValueOnce({ sar: answered });
    vi.mocked(undoSarQuestionFn).mockResolvedValueOnce({ sar: written(answered, {}), question });
    renderTab({ sar: draft, step: 'draft', capabilities: on({ questionUndo: true }) });
    const panel = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    fireEvent.change(await within(panel).findByRole('textbox', { name: 'sar:panel.questions.answer_input' }), {
      target: { value: 'Nice' },
    });
    vi.mocked(listSarQuestionsFn).mockResolvedValue([]);
    fireEvent.click(within(panel).getByRole('button', { name: 'sar:panel.questions.answer_submit' }));
    const undo = await within(panel).findByRole('button', { name: 'sar:draft.value.undo' });
    expect(undo.getAttribute('title')).toBe('sar:panel.agent.undo.reopens');
    fireEvent.click(within(panel).getByRole('button', { name: /sar:panel.agent.undo.show_saved/ }));
    await waitFor(() =>
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(rowOf(LIEU_NAISSANCE)),
    );
    fireEvent.click(undo);
    await waitFor(() =>
      expect(undoSarQuestionFn).toHaveBeenCalledWith({
        data: { questionId: BLOCKING_QUESTION, version: answered.version },
      }),
    );
    expect(updateSarFieldsFn).not.toHaveBeenCalled();
  });

  it('asks the Case Agent about the focused Fact, cites sources, applies a proposal only after confirmation, refuses another, and refetches on a stale version', async () => {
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
    const panel = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    const chat = await within(panel).findByRole('region', { name: 'sar:chat.title' });
    expect(await within(chat).findByText(reply.text)).toBeTruthy();
    expect(within(chat).getByRole('button', { name: 'tx-1001' })).toBeTruthy();

    fireEvent.focus(rowOf(LIEU_NAISSANCE).querySelector<HTMLElement>('input, button')!);
    const input = within(chat).getByRole<HTMLTextAreaElement>('textbox', { name: 'sar:chat.input' });
    fireEvent.change(input, { target: { value: 'Why Lyon?' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() =>
      expect(postSarMessageFn).toHaveBeenCalledWith({
        data: { sarId: draft.id, version: draft.version, text: 'Why Lyon?', path: LIEU_NAISSANCE },
      }),
    );
    await waitFor(() => expect(input.value).toBe(''));
    fireEvent.click(within(chat).getByRole('button', { name: 'sar:chat.clear_scope' }));
    fireEvent.change(input, { target: { value: 'Draft kept' } });
    fireEvent.click(within(chat).getByRole('button', { name: 'sar:chat.suggestions.low_confidence' }));
    await waitFor(() =>
      expect(postSarMessageFn).toHaveBeenLastCalledWith({
        data: { sarId: draft.id, version: draft.version, text: 'sar:chat.suggestions.low_confidence' },
      }),
    );
    await waitFor(() => expect(within(chat).queryByRole('status')).toBeNull());
    expect(input.value).toBe('Draft kept');
    fireEvent.click(within(panel).getByRole('button', { name: /sar:panel.agent.focus.ask_about/ }));
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() =>
      expect(postSarMessageFn).toHaveBeenLastCalledWith({
        data: { sarId: draft.id, version: draft.version, text: 'Draft kept', path: LIEU_NAISSANCE },
      }),
    );

    const card = within(chat).getByRole('article', { name: proposal.label });
    fireEvent.click(within(card).getByRole('button', { name: 'sar:chat.proposal.apply' }));
    expect(decideSarMessageActionFn).not.toHaveBeenCalled();
    const accepted = written(draft, { [LIEU_NAISSANCE]: { value: 'Lyon 3e', origin: 'llm' } });
    vi.mocked(decideSarMessageActionFn).mockResolvedValueOnce({
      message: { ...reply, proposedActions: [{ ...proposal, status: 'accepted' }] },
      sar: accepted,
    });
    fireEvent.click(
      within(within(card).getByRole('group', { name: 'sar:chat.proposal.confirm_label' })).getByRole('button', {
        name: 'sar:chat.proposal.confirm_apply',
      }),
    );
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
    expect(await within(card).findByText('sar:chat.proposal.status.accepted')).toBeTruthy();
    expect(within(rowOf(LIEU_NAISSANCE)).getByDisplayValue('Lyon 3e')).toBeTruthy();
    cleanup();

    vi.mocked(decideSarMessageActionFn).mockReset();
    vi.mocked(decideSarMessageActionFn).mockResolvedValueOnce({ error: 'sar_version_conflict', issues: [] });
    renderTab({ sar: draft, step: 'draft', capabilities: on({ chat: true }) });
    const staleCard = await screen.findByRole('article', { name: proposal.label });
    vi.mocked(listSarMessagesFn).mockClear();
    fireEvent.click(within(staleCard).getByRole('button', { name: 'sar:chat.proposal.refuse' }));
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
    expect(await screen.findByText(/sar:refusal.sar_version_conflict/)).toBeTruthy();
    await waitFor(() => expect(listSarMessagesFn).toHaveBeenCalled());
    cleanup();

    renderTab({
      sar: { ...draft, status: 'filed' },
      summaries: [summaryOf(draft)],
      step: 'draft',
      capabilities: on({ chat: true, lifecycle: true }),
    });
    const locked = await screen.findByRole('article', { name: proposal.label });
    expect(within(locked).queryByRole('button', { name: 'sar:chat.proposal.apply' })).toBeNull();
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
    const panel = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    fireEvent.focus((await findRow(LIEU_NAISSANCE)).querySelector<HTMLElement>('input, button')!);
    const alternatives = await within(panel).findByRole('region', { name: 'sar:panel.agent.focus.alternatives' });
    expect(within(alternatives).getByText('sar:draft.confidence.medium')).toBeTruthy();
    fireEvent.click(
      within(alternatives).getByRole('button', { name: 'sar:panel.agent.focus.use_alternative:Lyon 3e' }),
    );
    expect(within(alternatives).getByText('sar:panel.agent.focus.replace:Lyon')).toBeTruthy();
    expect(updateSarFieldsFn).not.toHaveBeenCalled();
    fireEvent.click(within(alternatives).getByRole('button', { name: 'sar:panel.agent.focus.confirm_use' }));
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
    const panel = await screen.findByRole('complementary', { name: 'sar:panel.label' });

    const article = await within(panel).findByRole('article', { name: finding.text });
    const option = within(article).getByRole('button', { name: /Lyon \(69\)/ });
    expect(option.getAttribute('aria-description') ?? option.textContent).toMatch(/sar:panel.questions.replaces_human/);
    fireEvent.click(within(article).getByRole('button', { name: 'sar:panel.questions.keep_mine' }));
    fireEvent.change(within(article).getByRole('textbox', { name: 'sar:panel.questions.keep_reason' }), {
      target: { value: 'Confirmed on the ID card.' },
    });
    fireEvent.click(within(article).getByRole('button', { name: 'sar:panel.questions.keep_submit' }));
    await waitFor(() =>
      expect(dismissSarQuestionFn).toHaveBeenCalledWith({
        data: { questionId: REVIEW_FINDING_ID, reason: 'Confirmed on the ID card.' },
      }),
    );

    fireEvent.click(within(panel).getByText('sar:panel.agent.issues.title'));
    const blockingSection = within(panel).getByRole('region', { name: /sar:panel.agent.issues.blocking/ });
    expect(within(blockingSection).queryByRole('button', { name: /sar:panel.agent.issues.ignore/ })).toBeNull();
    fireEvent.click(within(panel).getByRole('button', { name: 'sar:panel.agent.issues.ignore_all:1' }));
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
    const ignored = await within(panel).findByRole('region', { name: 'sar:panel.agent.issues.ignored:1' });
    fireEvent.click(within(ignored).getByRole('button', { name: 'common:show' }));
    fireEvent.click(within(ignored).getByRole('button', { name: 'sar:inputs.table.restore' }));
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

  it('folds earlier steps to their counts and opens them in a searchable, filterable Audit trail', async () => {
    const event = (
      id: string,
      step: SarStep,
      kind: SarAuditEvent['kind'],
      actor: SarAuditEvent['actor'],
      summary: string,
      createdAt: string,
      path: string | null = null,
    ): SarAuditEvent => ({
      id,
      step,
      kind,
      actor,
      actorId: null,
      summary,
      path,
      detail: null,
      createdAt,
    });
    vi.mocked(listSarAuditTrailFn).mockResolvedValue([
      event('e4', 'draft', 'edit', 'analyst', 'Changed the place of birth', '2026-12-14T11:00:00Z', LIEU_NAISSANCE),
      event('e1', 'inputs', 'job', 'agent', 'Pre-fill done', '2026-12-14T09:00:00Z'),
      event('e2', 'inputs', 'question', 'agent', 'Asked about tx-1003', '2026-12-14T09:01:00Z'),
      event('e3', 'inputs', 'answer', 'analyst', 'Included tx-1003', '2026-12-14T09:05:00Z'),
    ]);
    renderTab({ sar: draft, step: 'draft', capabilities: on({ auditTrail: true }) });
    const panel = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    const folded = await within(panel).findByRole('list', { name: 'sar:audit.folded_label' });
    expect(folded.textContent).toContain(
      'sar:audit.step_heading:1,sar:steps.inputs · sar:audit.count.question:1 · sar:audit.count.answer:1 · sar:audit.count.job:1',
    );
    fireEvent.click(within(folded).getByRole('button', { name: 'sar:audit.show_step:sar:steps.inputs' }));

    const trail = await within(panel).findByRole('region', { name: 'sar:panel.tabs.audit_trail' });
    const inputs = within(trail).getByRole('region', { name: 'sar:steps.inputs' });
    expect(
      within(inputs)
        .getAllByRole('listitem')
        .map((item) => within(item).getByText(/tx-1003|Pre-fill/).textContent),
    ).toEqual(['Pre-fill done', 'Asked about tx-1003', 'Included tx-1003']);
    expect(within(trail).queryByRole('region', { name: 'sar:steps.draft' })).toBeNull();

    fireEvent.change(within(trail).getByRole('combobox', { name: 'sar:audit.filter.step' }), {
      target: { value: 'all' },
    });
    fireEvent.change(within(trail).getByRole('textbox', { name: 'sar:audit.search' }), { target: { value: 'place' } });
    expect(within(trail).getByText('Changed the place of birth')).toBeTruthy();
    expect(within(trail).queryByText('Pre-fill done')).toBeNull();
    fireEvent.change(within(trail).getByRole('combobox', { name: 'sar:audit.filter.actor' }), {
      target: { value: 'agent' },
    });
    expect(within(trail).getByText('sar:audit.no_match')).toBeTruthy();
    fireEvent.click(within(trail).getByRole('button', { name: 'sar:audit.clear_filters' }));
    expect(within(trail).getAllByRole('region')).toHaveLength(2);
    fireEvent.click(within(within(trail).getByRole('region', { name: 'sar:steps.draft' })).getByRole('button'));
    await waitFor(() =>
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(rowOf(LIEU_NAISSANCE)),
    );
  });

  it('keeps pre-fill, chat, warning triage and audit trail hidden and unfetched when switches are off', async () => {
    vi.mocked(listSarQuestionsFn).mockClear();
    vi.mocked(listSarAuditTrailFn).mockClear();
    renderTab({ sar: prefilled });
    await screen.findByRole('button', { name: 'sar:inputs.object_number:transactions,1' });
    expect(screen.queryByRole('tab', { name: /sar:inputs.table.suggested_tab/ })).toBeNull();
    expect(screen.queryByRole('region', { name: 'sar:panel.agent.prefill.done' })).toBeNull();
    expect(listSarQuestionsFn).not.toHaveBeenCalled();

    cleanup();
    renderTab({ sar: draft, step: 'draft' });
    const panel = await screen.findByRole('complementary', { name: 'sar:panel.label' });
    expect(screen.queryByRole('tab', { name: 'sar:panel.tabs.audit_trail' })).toBeNull();
    expect(screen.queryByRole('list', { name: 'sar:audit.folded_label' })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'sar:chat.input' })).toBeNull();
    fireEvent.click(within(panel).getByText('sar:panel.agent.issues.title'));
    expect(within(panel).queryByRole('button', { name: /sar:panel.agent.issues.ignore/ })).toBeNull();
    expect(listSarAuditTrailFn).not.toHaveBeenCalled();
  });
});
