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
import {
  buildSarDraft,
  groupSarExportBlockers,
  sarConfidenceSummary,
  sarDraftFieldPosition,
  sarDraftReviewFields,
  sarItemLabel,
  sarValueStatus,
} from './sar-draft';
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

const tracfinSchema = adaptSarSchema(specDto as SarSpecDto);

describe('groupSarExportBlockers', () => {
  it('groups blocking issues and open blocking questions by draft section and deduplicates', () => {
    const sar = adaptSar(draftDto as SarDeclarationDto);
    const draft = buildSarDraft(tracfinSchema, sar);
    const groups = groupSarExportBlockers({
      draft,
      schema: tracfinSchema,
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

describe('sarDraftFieldPosition', () => {
  const fields = sarDraftReviewFields(buildSarDraft(tracfinSchema, adaptSar(draftDto as SarDeclarationDto)));

  it('places a path at its field, and a container at its first field, in draft order', () => {
    const birthPlace = sarDraftFieldPosition(fields, 'personnes.pp[pp-1].etatCivil.lieuNaissance');
    expect(birthPlace).toBe(fields.findIndex((field) => field.path === 'personnes.pp[pp-1].etatCivil.lieuNaissance'));
    expect(sarDraftFieldPosition(fields, 'personnes.pp[pp-1]')).toBe(
      fields.findIndex((field) => field.path.startsWith('personnes.pp[pp-1].')),
    );
    expect(sarDraftFieldPosition(fields, 'personnes.pp[pp-1]')).toBeLessThanOrEqual(birthPlace);
    expect(sarDraftFieldPosition(fields, 'nowhere.at.all')).toBe(-1);
  });
});

describe('groupSarExportBlockers with an export refusal', () => {
  it('lists an open blocking Question once, not again as its question_open refusal issue', () => {
    const sar = { ...adaptSar(draftDto as SarDeclarationDto), issues: [], todos: [] };
    const draft = buildSarDraft(tracfinSchema, sar);
    const path = 'personnes.pp[pp-1].etatCivil.lieuNaissance';
    const blockers = groupSarExportBlockers({
      draft,
      schema: tracfinSchema,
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
    const fields = buildSarRecap(tracfinSchema, sar, snapshot).sections.flatMap((section) => section.fields);
    expect(fields.find((f) => f.path === 'analyse')?.display).toBe('Original analysis');
    expect(fields.find((f) => f.path === precision)?.display).toBe('Other reason');
    expect(fields.some((f) => f.path.startsWith('contact.coordonnees.'))).toBe(false);
    expect(fields.some((f) => f.path.includes('.ppe.politiquementExpose'))).toBe(false);
  });

  it('labels people from the current values while retaining a unique rank', () => {
    const sar = adaptSar(dto);
    expect(sarItemLabel(tracfinSchema, sar, 'personnes.pp[pp-1]')).toBe('Paul Martin · Personne physique 1');
    expect(sarItemLabel(tracfinSchema, { ...sar, values: {} }, 'personnes.pp[pp-1]')).toBe('Personne physique 1');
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

describe('SAR confidence ratings and document rules', () => {
  it('resolves acting role, enforces Low notes and computes ratings progress', () => {
    const rHigh = adaptSarConfidenceRating({
      section_key: 'organisme',
      role: 'analyst',
      user_id: 'u-1',
      rating: 'high',
      note: null,
      updated_at: '2026-12-15T09:00:00Z',
      outdated: false,
    });
    const rLowEmpty = adaptSarConfidenceRating({
      section_key: 'personnes',
      role: 'analyst',
      user_id: 'u-1',
      rating: 'low',
      note: '   ',
      updated_at: '2026-12-15T09:01:00Z',
      outdated: false,
    });
    const rLowWithNote = { ...rLowEmpty, note: 'Missing birth place' };

    expect(isConfidenceRatingComplete(rHigh)).toBe(true);
    expect(isConfidenceRatingComplete(rLowEmpty)).toBe(false);
    expect(isConfidenceRatingComplete(rLowWithNote)).toBe(true);

    const roleCases = [
      [{ status: 'pending', allowedActions: ['send_for_review'] }, true, 'analyst'],
      [{ status: 'in_review', allowedActions: ['file', 'send_back'] }, true, 'validator'],
      [{ status: 'in_review', allowedActions: ['recall'] }, true, null],
      [{ status: 'filed', allowedActions: [] }, true, null],
      [{ status: 'pending', allowedActions: ['file'] }, false, null],
    ] as const;
    for (const [sar, confidenceRatings, expected] of roleCases) {
      expect(
        actingConfidenceRatingRole(
          { status: sar.status, allowedActions: [...sar.allowedActions] },
          { confidenceRatings, validation: true },
        ),
      ).toBe(expected);
    }

    expect(sarRatableSections({ ratingSections: null }, tracfinSchema).some((s) => s.key === 'work')).toBe(false);
    const sections = [
      { key: 'organisme', label: 'Organisme' },
      { key: 'personnes', label: 'Personnes' },
      { key: 'operations', label: 'Opérations' },
    ];
    expect(sarConfidenceRatingsProgress({ sections, ratings: [rHigh, rLowEmpty], role: 'analyst' })).toMatchObject({
      rated: 1,
      total: 3,
      complete: false,
      missingSections: [{ key: 'operations' }],
      missingNoteSections: [{ key: 'personnes' }],
    });
    expect(
      sarConfidenceRatingsProgress({
        sections,
        ratings: [rHigh, rLowWithNote, { ...rHigh, sectionKey: 'operations' }],
        role: 'analyst',
      }),
    ).toMatchObject({ rated: 3, total: 3, complete: true });
    expect(
      sarConfidenceRatingsProgress({
        sections,
        ratings: [rHigh, rLowWithNote, { ...rHigh, sectionKey: 'operations', outdated: true }],
        role: 'analyst',
      }),
    ).toMatchObject({ rated: 2, complete: false, missingSections: [], outdatedSections: [{ key: 'operations' }] });
  });

  it('enforces document format limits, identity rules, structured context flags and complement lookup', () => {
    const docDto = (
      id: string,
      overrides: Partial<Parameters<typeof adaptSarDocuments>[0]['documents'][number]> = {},
    ) => ({
      case_file_id: id,
      file_name: `${id}.pdf`,
      mime_type: 'application/pdf',
      size: 200,
      source: 'case_file' as const,
      created_at: '2026-12-15T09:00:00Z',
      selected: false,
      ...overrides,
    });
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
        docDto('f-1', {
          size: 500,
          selected: true,
          delivery_mode: 'embedded_xml',
          attachment_type: 'TA2',
          label: 'Too long label text',
        }),
        docDto('f-2', { size: 2000, source: 'comment' }),
        docDto('f-3', { mime_type: 'text/plain', size: 100, source: 'uploaded' }),
        docDto('f-4', { source: 'screening' }),
      ],
    });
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

    expect(
      adaptSarStructuredContext({
        analysis: { text: 'Suspicious', origin: 'llm', reviewed: false, max_length: 15000 },
        actions: { text: 'Frozen', origin: 'manual', reviewed: true, max_length: 8000 },
        composed_max_length: 23000,
        rewrite_supported: true,
      }),
    ).toMatchObject({
      analysis: { humanValue: false },
      actions: { humanValue: true },
    });
    expect(
      adaptSarStructuredContextProposal({ section: 'actions', proposed_text: 'Revised', rationale: ' Clearer ' }),
    ).toEqual({ section: 'actions', proposedText: 'Revised', rationale: 'Clearer' });

    const filed = { id: 'sar-1', receiptReference: 'ERMES-42', complementOfId: null };
    expect(
      sarComplementReceiptReference({ complementOfId: 'sar-1', complementOfReceiptReference: null }, [filed]),
    ).toBe('ERMES-42');
  });
});
