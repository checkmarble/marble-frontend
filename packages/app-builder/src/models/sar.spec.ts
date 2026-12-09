import { type SarFormatSettingsDto, type SarJobDto } from 'marble-api';
import { describe, expect, it } from 'vitest';
import {
  adaptSarFormatParameters,
  adaptSarInputMappings,
  adaptSarJob,
  generateDraftBlockers,
  isSarJobStuck,
  SAR_JOB_STUCK_AFTER_MS,
} from './sar';
import jobFailedDto from './sar-fixtures/job.failed.json';
import jobRunningDto from './sar-fixtures/job.running.json';
import settingsIncompleteDto from './sar-fixtures/settings.incomplete.json';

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
