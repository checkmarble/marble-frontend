import { type SarDeclarationDto, type SarFormatSettingsDto, type SarJobDto, type SarSpecDto } from 'marble-api';
import { describe, expect, it } from 'vitest';
import {
  adaptSar,
  adaptSarFormatParameters,
  adaptSarInputMappings,
  adaptSarJob,
  adaptSarStructuredContext,
  adaptSarStructuredContextProposal,
  adaptSarSummary,
  caseSars,
  generateDraftBlockers,
  isSarJobStuck,
  isSarSelectionFrozen,
  SAR_JOB_STUCK_AFTER_MS,
  type SarExport,
  type SarSummary,
  type SarTransition,
  sarComplementReceiptReference,
  sarFilingBlockers,
  sarSendBackComment,
} from './sar';
import {
  adaptSarDocuments,
  sarDocumentIssues,
  sarDocumentRequiresIdentity,
  sarDocumentSelectBlocker,
  sarDocumentsLimitState,
} from './sar-documents';
import { buildSarDraft, groupSarExportBlockers, sarConfidenceSummary, sarItemLabel, sarValueStatus } from './sar-draft';
import draftDto from './sar-fixtures/declaration.draft.json';
import jobFailedDto from './sar-fixtures/job.failed.json';
import jobRunningDto from './sar-fixtures/job.running.json';
import settingsIncompleteDto from './sar-fixtures/settings.incomplete.json';
import specDto from './sar-fixtures/spec.tracfin.json';
import {
  actingConfidenceRatingRole,
  adaptSarConfidenceRating,
  isConfidenceRatingComplete,
  sarConfidenceRatingsProgress,
  sarRatableSections,
} from './sar-ratings';
import { buildSarRecap } from './sar-recap';
import { adaptSarSchema } from './sar-schema';

describe('isSarJobStuck', () => {
  it('flags a running job without activity as stuck, never a failed one', () => {
    const running = adaptSarJob(jobRunningDto as SarJobDto);
    const lastActivity = Date.parse(running.lastActivityAt);
    expect(isSarJobStuck(running, lastActivity + SAR_JOB_STUCK_AFTER_MS - 1)).toBe(false);
    expect(isSarJobStuck(running, lastActivity + SAR_JOB_STUCK_AFTER_MS + 1)).toBe(true);
    const failed = adaptSarJob(jobFailedDto as SarJobDto);
    expect(isSarJobStuck(failed, Date.parse(failed.lastActivityAt) + 2 * SAR_JOB_STUCK_AFTER_MS)).toBe(false);
  });
});

describe('generateDraftBlockers', () => {
  const incomplete = adaptSarFormatParameters(settingsIncompleteDto as SarFormatSettingsDto);
  const complete = { ...incomplete, complete: true };

  it.each([
    ['nothing missing', 1, complete, []],
    ['unreadable settings', 1, null, []],
    ['everything missing', 0, incomplete, ['nothing_selected', 'format_parameters_incomplete']],
  ])('%s', (_, selectionCount, formatParameters, reasons) => {
    const blockers = generateDraftBlockers({ selectionCount, formatParameters });
    expect(blockers.map((b) => b.reason)).toEqual(reasons);
  });
});

describe('adaptSarInputMappings', () => {
  it('ranks mapped fields in SAR order, required only under required groups, and drops unmapped facts', () => {
    const fact = (template: string, fact_path: string, required: boolean) =>
      ({ kind: 'fact', template, min: 0, required, item_kind: 'account', fact_path }) as const;
    const mappings = adaptSarInputMappings(
      {
        tables: [
          {
            table: 'accounts',
            item_kind: 'account',
            fields: [
              { field: 'iban', item_kind: 'account', fact_path: 'iban' },
              { field: 'label', item_kind: 'account', fact_path: 'label' },
              { field: 'bic', item_kind: 'account', fact_path: 'bic' },
              { field: 'unknown', item_kind: 'account', fact_path: 'missing' },
            ],
          },
        ],
      },
      {
        sections: [
          { kind: 'group', template: 'compte', min: 1, children: [fact('compte.iban', 'iban', true)] },
          {
            kind: 'group',
            template: 'autres',
            min: 0,
            children: [fact('autres.label', 'label', true), fact('autres.bic', 'bic', false)],
          },
        ],
      },
    );
    expect(mappings).toEqual({
      accounts: {
        iban: { template: 'compte.iban', required: true, order: 0 },
        label: { template: 'autres.label', required: false, order: 1 },
        bic: { template: 'autres.bic', required: false, order: 2 },
      },
    });
  });
});

describe('groupSarExportBlockers', () => {
  it('groups blocking issues and open blocking questions by draft section and deduplicates', () => {
    const schema = adaptSarSchema(specDto as SarSpecDto);
    const sar = adaptSar(draftDto as SarDeclarationDto);
    const draft = buildSarDraft(schema, sar);
    const groups = groupSarExportBlockers({
      draft,
      schema,
      sar,
      refusalIssues: sar.issues.filter((i) => i.severity === 'blocking').slice(0, 1),
      questions: [
        {
          id: 'q-block',
          kind: 'question',
          status: 'open',
          blocking: true,
          severity: 'blocking',
          paths: ['personnes.pp[pp-1].etatCivil.lieuNaissance'],
          text: 'Confirm place of birth',
          options: [],
        },
        {
          id: 'q-non-blocking',
          kind: 'question',
          status: 'open',
          blocking: false,
          severity: null,
          paths: ['personnes.pp[pp-1].etatCivil.nationalite'],
          text: 'Optional question',
          options: [],
        },
      ],
    });
    const personsGroup = groups.find((g) => g.key === 'personnes');
    expect(personsGroup?.blockers.some((b) => b.kind === 'question' && b.questionId === 'q-block')).toBe(true);
    expect(personsGroup?.blockers.some((b) => b.kind === 'question' && b.questionId === 'q-non-blocking')).toBe(false);
    const contextGroup = groups.find((g) => g.key === 'context');
    expect(
      contextGroup?.blockers.filter(
        (b) => b.kind === 'issue' && b.path === 'context.information.correspondanceBancaire',
      ),
    ).toHaveLength(1);
  });
});

describe('groupSarExportBlockers with an export refusal', () => {
  it('lists an open blocking Question once, not again as its question_open refusal issue', () => {
    const schema = adaptSarSchema(specDto as SarSpecDto);
    const sar = { ...adaptSar(draftDto as SarDeclarationDto), issues: [], todos: [] };
    const draft = buildSarDraft(schema, sar);
    const path = 'personnes.pp[pp-1].etatCivil.lieuNaissance';
    const blockers = groupSarExportBlockers({
      draft,
      schema,
      sar,
      refusalIssues: [
        { path, code: 'question_open', severity: 'blocking', message: 'Confirm place of birth', params: {} },
        { path, code: 'question_open', severity: 'blocking', message: 'Unknown to the panel', params: {} },
      ],
      questions: [
        {
          id: 'q-block',
          kind: 'question',
          status: 'open',
          blocking: true,
          severity: 'blocking',
          paths: [path],
          text: 'Confirm place of birth',
          options: [],
        },
      ],
    }).flatMap((group) => group.blockers);
    expect(blockers.map((b) => [b.kind, b.message])).toEqual([
      ['issue', 'Unknown to the panel'],
      ['question', 'Confirm place of birth'],
    ]);
  });
});

describe('SAR declaration contract', () => {
  const dto = draftDto as SarDeclarationDto;
  const schema = adaptSarSchema(specDto as SarSpecDto);

  it('distinguishes mappings from AI suggestions and counts confirmed human values', () => {
    const sar = adaptSar({
      ...dto,
      context_truncated: true,
      document: {
        ...dto.document,
        values: {
          mapped: { origin: 'mapping', value: 'Lyon', sources: [], reviewed: false, cleared: false },
          confirmed: { origin: 'llm', value: 'Paris', sources: [], reviewed: true, cleared: false, human_value: true },
        },
      },
    });
    expect(sar.contextTruncated).toBe(true);
    expect(sarValueStatus(sar.values['mapped'] ?? null)).toBe('mapped');
    expect(sarConfidenceSummary(sar)).toEqual({ low: [], medium: [], high: [], humanCount: 1 });
  });

  it('distinguishes temporary generation locks from a failed job that wrote nothing', () => {
    const sar = adaptSar({
      ...dto,
      selection_frozen: false,
      generation: { status: 'failed', job_id: 'failed', error: 'failed' },
    });
    expect(isSarSelectionFrozen(sar)).toBe(false);
    expect(isSarSelectionFrozen({ ...sar, activeJobId: 'retry' })).toBe(true);
    expect(isSarSelectionFrozen({ ...sar, selectionFrozen: true })).toBe(true);
  });

  it('recaps the saved Analysis and Other precision without requiring absent optional groups', () => {
    const sar = adaptSar(dto);
    const analysis = sar.values['analyse']!;
    const container = 'context.natureSoupcon.natureSoupconPenale';
    const precision = 'context.natureSoupcon.autreNatureSoupconPenale';
    const snapshot = {
      ...sar,
      exportId: 'snapshot',
      items: { ...sar.items, [container]: ['1'] },
      values: {
        ...sar.values,
        analyse: { ...analysis, value: 'Original analysis' },
        [`${container}[1]`]: { ...analysis, value: 'NSP15' },
        [precision]: { ...analysis, value: 'Other reason' },
      },
    };
    const fields = buildSarRecap(schema, sar, snapshot).sections.flatMap((section) => section.fields);
    expect(fields.find((f) => f.path === 'analyse')?.display).toBe('Original analysis');
    expect(fields.find((f) => f.path === precision)?.display).toBe('Other reason');
    expect(fields.some((f) => f.path.startsWith('contact.coordonnees.'))).toBe(false);
    expect(fields.some((f) => f.path.includes('.ppe.politiquementExpose'))).toBe(false);
  });

  it('labels people from the current values while retaining a unique rank', () => {
    const sar = adaptSar(dto);
    expect(sarItemLabel(schema, sar, 'personnes.pp[pp-1]')).toBe('Paul Martin · Personne physique 1');
    expect(sarItemLabel(schema, { ...sar, values: {} }, 'personnes.pp[pp-1]')).toBe('Personne physique 1');
  });
});

describe('caseSars', () => {
  const summary = (id: string, createdAt: string, status: NonNullable<SarSummary['status']>) =>
    adaptSarSummary({
      id,
      case_id: 'case',
      format_key: 'tracfin:FR:1.4.0',
      version: 1,
      created_at: createdAt,
      updated_at: createdAt,
      status,
      filed_at: status === 'filed' ? createdAt : null,
      receipt_reference: status === 'filed' ? 'R-1' : null,
      cancelled_at: status === 'cancelled' ? createdAt : null,
    });
  const filed = summary('filed', '2026-12-03', 'filed');
  const cancelled = summary('cancelled', '2026-12-01', 'cancelled');
  const inReview = summary('in-review', '2026-11-20', 'in_review');

  it('keeps a Pending or In review SAR current, even under a newer filed one, and lists the rest newest first', () => {
    expect(filed).toMatchObject({ receiptReference: 'R-1', filedAt: '2026-12-03' });
    expect(cancelled.cancelledAt).toBe('2026-12-01');
    expect(caseSars([cancelled, inReview, filed], { lifecycle: true })).toEqual({
      current: inReview,
      history: [filed, cancelled],
    });
    expect(caseSars([cancelled, filed], { lifecycle: true })).toEqual({ current: null, history: [filed, cancelled] });
    // A SAR without a state behaves as Pending, and the switch off keeps the newest SAR whatever its state.
    const stateless = { ...inReview, status: null };
    expect(caseSars([stateless, filed], { lifecycle: true }).current).toBe(stateless);
    expect(caseSars([inReview, filed], { lifecycle: false })).toEqual({ current: filed, history: [] });
  });

  it('orders by creation instant, whatever the offset or fractional seconds', () => {
    const parisMorning = summary('paris', '2026-12-10T10:00:00+02:00', 'filed');
    const utcMorning = summary('utc', '2026-12-10T09:00:00Z', 'cancelled');
    expect(caseSars([parisMorning, utcMorning], { lifecycle: true }).history).toEqual([utcMorning, parisMorning]);
    const whole = summary('whole', '2026-12-10T09:00:00Z', 'pending');
    const later = summary('later', '2026-12-10T09:00:00.5Z', 'pending');
    expect(caseSars([later, whole], { lifecycle: true }).current).toBe(later);
  });
});

describe('sarSendBackComment', () => {
  const transition = (action: SarTransition['action'], createdAt: string): SarTransition => ({
    id: `${action}-${createdAt}`,
    action,
    from: 'in_review',
    to: 'pending',
    actorId: 'user',
    createdAt,
    note: action === 'send_back' ? 'Add the counterparty' : null,
    exportId: null,
  });

  it('shows the send back only while it is the last transition of a Pending SAR', () => {
    const sendBack = transition('send_back', '2026-12-10T09:00:00Z');
    const recall = transition('recall', '2026-12-10T09:00:00.5Z');
    expect(sarSendBackComment({ status: 'pending' }, [sendBack])).toBe(sendBack);
    expect(sarSendBackComment({ status: 'pending' }, [sendBack, recall])).toBeNull();
    expect(sarSendBackComment({ status: 'in_review' }, [sendBack])).toBeNull();
  });
});

describe('sarFilingBlockers', () => {
  const exportOf = (id: string, version: number, xsdCheck: SarExport['xsdCheck']): SarExport => ({
    id,
    sarId: 'sar',
    version,
    createdAt: '2026-12-10T10:00:00Z',
    xsdCheck,
    documents: [],
    artifacts: [],
  });
  const failed = { status: 'failed' as const, errors: [{ message: 'bad', line: 3, path: null }] };

  it.each([
    ['no export', null, null, false, ['no_export']],
    ['a newer version than the loaded SAR', exportOf('c', 5, null), null, false, ['outdated']],
    ['an unchecked latest export of the current version', exportOf('b', 4, null), null, false, []],
    ['a passed export', exportOf('b', 4, { status: 'passed', errors: [] }), null, false, []],
    ['a failed export', exportOf('b', 4, failed), null, false, ['xsd_failed']],
    [
      'an older export of an older version',
      exportOf('a', 3, null),
      exportOf('b', 4, null),
      false,
      ['outdated', 'not_latest'],
    ],
    ['documents changed after export', exportOf('b', 4, null), null, true, ['documents_outdated']],
  ])('%s', (_, selected, latest, documentsInvalidated, expected) => {
    expect(
      sarFilingBlockers({ sar: { version: 4 }, selected, latest: latest ?? selected, documentsInvalidated }),
    ).toEqual(expected);
  });
});

describe('MAR-2547 adapters: ratings, documents, structured context and complement', () => {
  it('adapts confidence ratings, resolves acting role, enforces Low notes and computes progress', () => {
    const schema = adaptSarSchema(specDto as SarSpecDto);
    const r1 = adaptSarConfidenceRating({
      section_key: 'organisme',
      role: 'analyst',
      user_id: 'u-1',
      rating: 'high',
      note: null,
      updated_at: '2026-12-15T09:00:00Z',
    });
    const rLowEmpty = adaptSarConfidenceRating({
      section_key: 'personnes',
      role: 'analyst',
      user_id: 'u-1',
      rating: 'low',
      note: '   ',
      updated_at: '2026-12-15T09:01:00Z',
    });
    const rLowWithNote = { ...rLowEmpty, note: 'Missing birth place' };

    expect(isConfidenceRatingComplete(r1)).toBe(true);
    expect(isConfidenceRatingComplete(rLowEmpty)).toBe(false);
    expect(isConfidenceRatingComplete(rLowWithNote)).toBe(true);

    expect(
      actingConfidenceRatingRole(
        { status: 'pending', allowedActions: ['send_for_review'] },
        { confidenceRatings: true, validation: true },
      ),
    ).toBe('analyst');
    expect(
      actingConfidenceRatingRole(
        { status: 'in_review', allowedActions: ['file', 'send_back'] },
        { confidenceRatings: true, validation: true },
      ),
    ).toBe('validator');
    expect(
      actingConfidenceRatingRole(
        { status: 'in_review', allowedActions: ['recall'] },
        { confidenceRatings: true, validation: true },
      ),
    ).toBeNull();
    expect(
      actingConfidenceRatingRole(
        { status: 'filed', allowedActions: [] },
        { confidenceRatings: true, validation: true },
      ),
    ).toBeNull();
    expect(
      actingConfidenceRatingRole(
        { status: 'pending', allowedActions: ['file'] },
        { confidenceRatings: false, validation: true },
      ),
    ).toBeNull();

    const sections = sarRatableSections({ ratingSections: null }, schema);
    expect(sections.some((s) => s.key === 'work')).toBe(false);
    const customSections = [
      { key: 'organisme', label: 'Organisme' },
      { key: 'personnes', label: 'Personnes' },
      { key: 'operations', label: 'Opérations' },
    ];
    const incomplete = sarConfidenceRatingsProgress({
      sections: customSections,
      ratings: [r1, rLowEmpty],
      role: 'analyst',
    });
    expect(incomplete).toMatchObject({ rated: 1, total: 3, complete: false });
    expect(incomplete.missingSections.map((s) => s.key)).toEqual(['operations']);
    expect(incomplete.missingNoteSections.map((s) => s.key)).toEqual(['personnes']);

    const complete = sarConfidenceRatingsProgress({
      sections: customSections,
      ratings: [r1, rLowWithNote, { ...r1, sectionKey: 'operations' }],
      role: 'analyst',
    });
    expect(complete).toMatchObject({ rated: 3, total: 3, complete: true });
  });

  it('adapts documents with format limits and identity rules, structured context, and complement receipts', () => {
    const state = adaptSarDocuments({
      version: 3,
      frozen: false,
      delivery_modes: ['embedded_xml', 'listed_only'],
      export_invalidated: true,
      constraints: {
        max_count: 1,
        max_file_size_bytes: 1000,
        max_total_size_bytes: 1500,
        allowed_mime_types: ['application/pdf'],
        label_max_length: 10,
        type_code_list: { name: 'pj', codes: [{ code: 'TA2', label: 'ID card' }] },
        identity_type_codes: ['TA2', 'TA3', 'TA5'],
      },
      documents: [
        {
          case_file_id: 'f-1',
          file_name: 'id.pdf',
          mime_type: 'application/pdf',
          size: 500,
          source: 'case_file',
          created_at: '2026-12-15T09:00:00Z',
          selected: true,
          delivery_mode: 'embedded_xml',
          attachment_type: 'TA2',
          label: 'Too long label text',
          identity_details: null,
        },
        {
          case_file_id: 'f-2',
          file_name: 'big.pdf',
          mime_type: 'application/pdf',
          size: 2000,
          source: 'comment',
          created_at: '2026-12-15T09:01:00Z',
          selected: false,
        },
        {
          case_file_id: 'f-3',
          file_name: 'note.txt',
          mime_type: 'text/plain',
          size: 100,
          source: 'uploaded',
          created_at: '2026-12-15T09:02:00Z',
          selected: false,
        },
        {
          case_file_id: 'f-4',
          file_name: 'extra.pdf',
          mime_type: 'application/pdf',
          size: 200,
          source: 'screening',
          created_at: '2026-12-15T09:03:00Z',
          selected: false,
        },
      ],
    });
    expect(state.exportInvalidated).toBe(true);
    expect(sarDocumentsLimitState(state.documents, state.constraints)).toMatchObject({
      linkedCount: 1,
      totalSizeBytes: 500,
      atMaxCount: true,
    });
    expect(sarDocumentRequiresIdentity('TA2', state.constraints)).toBe(true);
    expect(sarDocumentRequiresIdentity('TA1', state.constraints)).toBe(false);
    expect(sarDocumentIssues(state.documents[0]!, state.constraints)).toEqual([
      'label_too_long',
      'missing_identity_details',
    ]);
    expect(sarDocumentSelectBlocker(state.documents[1]!, state.documents, state.constraints)).toBe('file_too_large');
    expect(sarDocumentSelectBlocker(state.documents[2]!, state.documents, state.constraints)).toBe(
      'unsupported_mime_type',
    );
    expect(sarDocumentSelectBlocker(state.documents[3]!, state.documents, state.constraints)).toBe('max_count');

    const ctx = adaptSarStructuredContext({
      analysis: { text: 'Suspicious transfers', origin: 'llm', reviewed: false, max_length: 15000 },
      actions: { text: 'Account frozen', origin: 'manual', reviewed: true, max_length: 8000 },
      composed_max_length: 23000,
      rewrite_supported: true,
    });
    expect(ctx).toMatchObject({
      composedMaxLength: 23000,
      rewriteSupported: true,
      analysis: { origin: 'llm', humanValue: false, maxLength: 15000 },
      actions: { origin: 'manual', humanValue: true, maxLength: 8000 },
    });
    expect(
      adaptSarStructuredContextProposal({ section: 'actions', proposed_text: 'Revised', rationale: ' Clearer ' }),
    ).toEqual({ section: 'actions', proposedText: 'Revised', rationale: 'Clearer' });

    const filed = adaptSarSummary({
      id: 'sar-1',
      case_id: 'c',
      format_key: 'tracfin:FR:1.4.0',
      version: 1,
      created_at: '2026-12-10',
      updated_at: '2026-12-10',
      status: 'filed',
      receipt_reference: 'ERMES-42',
    });
    const comp = adaptSarSummary({
      id: 'sar-2',
      case_id: 'c',
      format_key: 'tracfin:FR:1.4.0',
      version: 1,
      created_at: '2026-12-15',
      updated_at: '2026-12-15',
      status: 'pending',
      complement_of: 'sar-1',
    });
    expect(sarComplementReceiptReference(comp, [filed, comp])).toBe('ERMES-42');
  });
});
