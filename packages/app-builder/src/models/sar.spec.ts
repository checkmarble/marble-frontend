import {
  type SarDeclarationDto,
  type SarErrorDto,
  type SarFormatSettingsDto,
  type SarJobDto,
  type SarSpecDto,
} from 'marble-api';
import { describe, expect, it } from 'vitest';
import {
  adaptSar,
  adaptSarFormatParameters,
  adaptSarJob,
  adaptSarRefusal,
  currentSarSummary,
  generateDraftBlockers,
  isSarJobStuck,
  newestSar,
  SAR_JOB_STUCK_AFTER_MS,
} from './sar';
import freshDto from './sar-fixtures/declaration.fresh.json';
import generatedDto from './sar-fixtures/declaration.generated.json';
import failedDto from './sar-fixtures/declaration.generation-failed.json';
import preconditionsError from './sar-fixtures/error.generation-preconditions.json';
import versionConflictError from './sar-fixtures/error.version-conflict.json';
import jobFailedDto from './sar-fixtures/job.failed.json';
import jobRunningDto from './sar-fixtures/job.running.json';
import settingsIncompleteDto from './sar-fixtures/settings.incomplete.json';
import specDto from './sar-fixtures/spec.trimmed.json';
import { adaptSarSchema, sarFormatParameterSections, sarInputTextField } from './sar-schema';

const generated = adaptSar(generatedDto as SarDeclarationDto);
const fresh = adaptSar(freshDto as SarDeclarationDto);

describe('adaptSar', () => {
  it('reads the values, repeated items, issues and todos', () => {
    expect(generated.values['personnes.pp[pp-1].etatCivil.dateNaissance']).toMatchObject({
      value: '1980-04-01',
      origin: 'llm',
      sources: [{ table: 'clients', objectId: 'cl-42', field: 'birth_date', rawValue: '1980-04-01' }],
      reviewed: false,
      cleared: false,
    });
    expect(generated.values['context.natureSoupcon.natureSoupconPenale[natureSoupconPenale-1]']).toMatchObject({
      value: '',
      origin: 'manual',
      cleared: true,
    });
    const origins = new Set(Object.values(generated.values).map((v) => v.origin));
    expect(origins).toEqual(new Set(['llm', 'computed', 'org_setting', 'manual']));
    const confidences = new Set(Object.values(generated.values).map((v) => v.confidence));
    expect(confidences).toEqual(new Set([null, 'low', 'medium', 'high']));
    expect(generated.items['personnes.pp']).toEqual(['pp-1']);
    expect(generated.itemSources['personnes.pp[pp-1]']).toEqual([{ table: 'clients', objectId: 'cl-42' }]);
    expect(generated.issues.map((i) => i.severity)).toEqual(['blocking', 'blocking', 'warning']);
    expect(generated.todos.map((t) => t.kind)).toEqual([
      'issue',
      'issue',
      'question',
      'low_confidence',
      'review_finding',
      'issue',
    ]);
    expect(generated.todos.find((t) => t.kind === 'question')).toMatchObject({
      severity: 'blocking',
      paths: ['work.sensMontantTotal'],
      questionId: '5a700000-0000-4000-8000-000000000014',
    });
  });

  it.each([
    ['never generated', fresh, null],
    ['generated', generated, { status: 'done', jobId: '5a700000-0000-4000-8000-000000000005', error: null }],
    [
      'failed',
      adaptSar(failedDto as SarDeclarationDto),
      { status: 'failed', jobId: expect.any(String), error: 'technical error of the LLM provider' },
    ],
  ])('reads the generation state of a %s SAR', (_, sar, generation) => {
    expect(sar.generation).toEqual(generation);
  });
});

describe('newestSar', () => {
  it('never replaces a SAR with an older version of itself', () => {
    const older = { ...generated, version: generated.version - 1 };
    expect(newestSar(generated, older)).toBe(generated);
    expect(newestSar(older, generated)).toBe(generated);
    expect(newestSar(undefined, older)).toBe(older);
  });
});

describe('adaptSarSchema', () => {
  const schema = adaptSarSchema(specDto as SarSpecDto);

  it('separates the unknown code and keeps the other codes of a code list', () => {
    const country = schema.fields.find((f) => f.codeList?.name === 'liste_ref_pays.csv')?.codeList;
    expect(country?.unknown?.code).toBe('XX');
    expect(country?.codes.some((c) => c.code === 'XX')).toBe(false);
    const relations = schema.fields.find((f) => f.codeList?.name === 'liste_ref_relations.csv')?.codeList;
    expect(relations?.otherCodes).toHaveLength(7);
  });

  it('finds the Input text and the Format parameters', () => {
    expect(sarInputTextField(schema)).toMatchObject({ template: 'analyse', maxLength: 23000 });
    const parameters = sarFormatParameterSections(schema);
    expect(parameters.map((p) => p.section.name)).toEqual(['organisme', 'declarant', 'contact']);
    expect(parameters.flatMap((p) => p.fields).every((f) => f.nature === 'setting')).toBe(true);
    expect(parameters[0]?.fields.map((f) => f.template)).toContain('organisme.adresse.ville');
  });
});

describe('isSarJobStuck', () => {
  it('reads the job progress and flags a running job without activity as stuck', () => {
    const running = adaptSarJob(jobRunningDto as SarJobDto);
    expect(running).toMatchObject({ status: 'running', done: 5, total: 6 });
    const lastActivity = Date.parse(running.lastActivityAt);
    expect(isSarJobStuck(running, lastActivity + SAR_JOB_STUCK_AFTER_MS - 1)).toBe(false);
    expect(isSarJobStuck(running, lastActivity + SAR_JOB_STUCK_AFTER_MS + 1)).toBe(true);
    const failed = adaptSarJob(jobFailedDto as SarJobDto);
    expect(failed.lastError).not.toBeNull();
    expect(isSarJobStuck(failed, Date.parse(failed.lastActivityAt) + 2 * SAR_JOB_STUCK_AFTER_MS)).toBe(false);
  });
});

describe('adaptSarRefusal', () => {
  it('reads the explained refusals with their issues and ignores the others', () => {
    expect(adaptSarRefusal(versionConflictError.body)).toEqual({ error: 'sar_version_conflict', issues: [] });
    const preconditions = adaptSarRefusal(preconditionsError.body as SarErrorDto);
    expect(preconditions?.error).toBe('sar_generation_preconditions');
    expect(preconditions?.issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(['analysis_empty', 'selection_empty', 'setting_missing']),
    );
    expect(adaptSarRefusal({ message: 'no', error_code: 'sar_forbidden' })).toBeNull();
  });
});

describe('generateDraftBlockers', () => {
  const incomplete = adaptSarFormatParameters(settingsIncompleteDto as SarFormatSettingsDto);
  const complete = { ...incomplete, complete: true };

  it.each([
    ['nothing missing', 'text', 1, complete, []],
    ['blank input text', '  ', 1, complete, ['input_text_empty']],
    ['nothing selected', 'text', 0, complete, ['nothing_selected']],
    ['incomplete settings', 'text', 1, incomplete, ['format_parameters_incomplete']],
    ['unreadable settings', 'text', 1, null, []],
    ['everything missing', '', 0, incomplete, ['input_text_empty', 'nothing_selected', 'format_parameters_incomplete']],
  ])('%s', (_, inputText, selectionCount, formatParameters, reasons) => {
    const blockers = generateDraftBlockers({ inputText, selectionCount, formatParameters });
    expect(blockers.map((b) => b.reason)).toEqual(reasons);
  });
});

describe('currentSarSummary', () => {
  it('is the most recently created SAR', () => {
    const base = { caseId: 'c', formatKey: 'tracfin:FR:1.4.0', version: 1 };
    expect(currentSarSummary([])).toBeNull();
    expect(
      currentSarSummary([
        { ...base, id: 'old', createdAt: '2026-11-16T12:00:00Z' },
        { ...base, id: 'new', createdAt: '2026-11-16T13:00:00Z' },
      ])?.id,
    ).toBe('new');
  });
});
