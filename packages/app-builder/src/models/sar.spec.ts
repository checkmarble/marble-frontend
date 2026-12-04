import { type SarFormatSettingsDto, type SarJobDto } from 'marble-api';
import { describe, expect, it } from 'vitest';
import {
  adaptSarFormatParameters,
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
    ['nothing missing', 'text', 1, complete, []],
    ['blank input text', '  ', 1, complete, ['input_text_empty']],
    ['unreadable settings', 'text', 1, null, []],
    ['everything missing', '', 0, incomplete, ['input_text_empty', 'nothing_selected', 'format_parameters_incomplete']],
  ])('%s', (_, inputText, selectionCount, formatParameters, reasons) => {
    const blockers = generateDraftBlockers({ inputText, selectionCount, formatParameters });
    expect(blockers.map((b) => b.reason)).toEqual(reasons);
  });
});
