import { type IterationDiff } from '@app-builder/models/scenario/iteration-diff';
import { type ScenarioIterationRule } from '@app-builder/models/scenario/iteration-rule';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ChangeSummaryTableRows } from './ChangeSummaryTable';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => (options ? `${key} ${JSON.stringify(options)}` : key),
  }),
}));
afterEach(cleanup);

const emptyDiff: IterationDiff = {
  trigger: { status: 'unchanged' },
  thresholds: [],
  schedule: null,
  screeningConfigs: { added: [], removed: [], modified: [] },
  rules: { added: [], removed: [], modified: [] },
};

const rule: ScenarioIterationRule = {
  id: 'r1',
  stableRuleId: 'r1',
  scenarioIterationId: 'i',
  displayOrder: 0,
  name: 'Big amount',
  description: '',
  aiDescription: '',
  ruleGroup: '',
  scoreModifier: 10,
  createdAt: '',
  formula: null,
};

describe('ChangeSummaryTableRows', () => {
  it.each<[string, IterationDiff, string[]]>([
    ['an empty diff', emptyDiff, ['scenarios:change_summary.no_changes']],
    [
      'a single change',
      { ...emptyDiff, trigger: { status: 'modified', before: null, after: null } },
      ['scenarios:change_table.trigger', 'scenarios:change_table.status_modified'],
    ],
    [
      'many changes',
      {
        ...emptyDiff,
        thresholds: [{ kind: 'review', before: 50, after: 60 }],
        rules: {
          added: [rule, rule],
          removed: [],
          modified: [{ stableRuleId: 'r1', before: rule, after: rule, changedFields: ['formula'] }],
        },
      },
      [
        'scenarios:change_table.added {"count":2}',
        'scenarios:change_table.modified {"count":1}',
        'scenarios:change_table.thresholds',
      ],
    ],
  ])('renders %s', (_, diff, expectedTexts) => {
    render(<ChangeSummaryTableRows diff={diff} />);
    for (const text of expectedTexts) expect(screen.getByText(text)).toBeTruthy();
  });
});
