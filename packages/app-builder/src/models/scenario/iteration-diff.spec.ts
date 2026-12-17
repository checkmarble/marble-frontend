import { type AstNode, injectIdToNode, NewAstNode, stripIdFromNode } from '@app-builder/models/astNode/ast-node';
import { NewConstantAstNode } from '@app-builder/models/astNode/constant';
import { describe, expect, it } from 'vitest';

import { type ScreeningConfig } from '../screening-config';
import { type ScenarioIteration } from './iteration';
import {
  computeIterationDiff,
  defaultComparisonBase,
  defaultComparisonTarget,
  isEmptyIterationDiff,
} from './iteration-diff';
import { type ScenarioIterationRule } from './iteration-rule';

const formula = (constant: number) =>
  NewAstNode({ name: '>', children: [NewAstNode({ name: 'Payload' }), NewConstantAstNode({ constant })] });

const withFreshIds = (node: AstNode): AstNode => injectIdToNode(stripIdFromNode(node));

const rule = (stableRuleId: string, overrides: Partial<ScenarioIterationRule> = {}): ScenarioIterationRule => ({
  id: `${stableRuleId}-id`,
  stableRuleId,
  scenarioIterationId: 'iteration',
  displayOrder: 0,
  name: `Rule ${stableRuleId}`,
  description: '',
  aiDescription: '',
  ruleGroup: '',
  scoreModifier: 10,
  createdAt: '2026-01-01T00:00:00Z',
  formula: formula(100),
  ...overrides,
});

const config = (stableScreeningConfigId: string, overrides: ScreeningConfig = {}): ScreeningConfig => ({
  id: `${stableScreeningConfigId}-id`,
  stableScreeningConfigId,
  name: `Config ${stableScreeningConfigId}`,
  datasets: ['sanctions', 'peps'],
  threshold: 70,
  ...overrides,
});

const iteration = (overrides: Partial<ScenarioIteration> = {}): ScenarioIteration => ({
  id: 'iteration',
  scenarioId: 'scenario',
  version: 1,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  archived: false,
  versionNote: null,
  committedAt: null,
  committedBy: null,
  scoreReviewThreshold: 50,
  scoreBlockAndReviewThreshold: 70,
  scoreDeclineThreshold: 90,
  schedule: '',
  trigger: formula(1),
  screeningConfigs: [config('c1')],
  rules: [rule('r1'), rule('r2', { displayOrder: 1 })],
  ...overrides,
});

const base = iteration();

describe('computeIterationDiff', () => {
  it.each<[string, ScenarioIteration]>([
    ['identical iterations', iteration({ id: 'other' })],
    [
      'a display order change',
      iteration({ rules: [rule('r1', { displayOrder: 1 }), rule('r2', { displayOrder: 0 })] }),
    ],
    [
      'an AI description change',
      iteration({ rules: [rule('r1', { aiDescription: 'new' }), rule('r2', { displayOrder: 1 })] }),
    ],
    [
      'formulas and trigger equal except for node ids',
      iteration({
        trigger: withFreshIds(base.trigger!),
        rules: base.rules.map((r) => ({ ...r, formula: withFreshIds(r.formula!) })),
      }),
    ],
    ['datasets in another order', iteration({ screeningConfigs: [config('c1', { datasets: ['peps', 'sanctions'] })] })],
  ])('finds no change for %s', (_, target) => {
    expect(isEmptyIterationDiff(computeIterationDiff(base, target))).toBe(true);
  });

  it.each([
    {
      name: 'a renamed rule is the same rule, modified',
      rules: [rule('r1', { name: 'Renamed' }), rule('r2', { displayOrder: 1 })],
      expected: { added: [], removed: [], modified: ['r1'] },
    },
    {
      name: 'a rule deleted and recreated with the same name is removed + added',
      rules: [rule('r1-new', { name: 'Rule r1' }), rule('r2', { displayOrder: 1 })],
      expected: { added: ['r1-new'], removed: ['r1'], modified: [] },
    },
    {
      name: 'a duplicated rule is added',
      rules: [rule('r1'), rule('r2', { displayOrder: 1 }), rule('r3', { name: 'Rule r1' })],
      expected: { added: ['r3'], removed: [], modified: [] },
    },
  ])('$name', ({ rules, expected }) => {
    const diff = computeIterationDiff(base, iteration({ rules }));
    expect({
      added: diff.rules.added.map((r) => r.stableRuleId),
      removed: diff.rules.removed.map((r) => r.stableRuleId),
      modified: diff.rules.modified.map((m) => m.stableRuleId),
    }).toEqual(expected);
  });

  it('lists the changed fields of a modified rule, and does not depend on which side is older', () => {
    const target = iteration({
      rules: [
        rule('r1', { description: 'new', ruleGroup: 'group', scoreModifier: 20, formula: formula(200) }),
        rule('r3'),
      ],
    });

    const diff = computeIterationDiff(base, target);
    expect(diff.rules.modified.map((m) => m.changedFields)).toEqual([
      ['description', 'ruleGroup', 'scoreModifier', 'formula'],
    ]);
    expect(diff.rules.modified[0]?.after.scoreModifier).toBe(20);

    const reversed = computeIterationDiff(target, base);
    expect(reversed.rules.added).toEqual(diff.rules.removed);
    expect(reversed.rules.removed).toEqual(diff.rules.added);
    expect(reversed.rules.modified[0]?.before.scoreModifier).toBe(20);
  });

  it('compares the trigger, thresholds and schedule', () => {
    const diff = computeIterationDiff(
      base,
      iteration({
        trigger: formula(2),
        scoreReviewThreshold: 60,
        scoreDeclineThreshold: undefined,
        schedule: '0 9 * * *',
      }),
    );

    expect(diff.trigger).toMatchObject({ status: 'modified', before: base.trigger });
    expect(diff.thresholds).toEqual([
      { kind: 'review', before: 50, after: 60 },
      { kind: 'decline', before: 90, after: null },
    ]);
    expect(diff.schedule).toEqual({ before: '', after: '0 9 * * *' });
  });

  it('matches screening configs by stable id', () => {
    const diff = computeIterationDiff(
      iteration({ screeningConfigs: [config('c1'), config('c2')] }),
      iteration({
        screeningConfigs: [
          config('c1', { threshold: 80, triggerRule: formula(1) }),
          config('c3', { name: 'Config c2' }),
        ],
      }),
    );

    expect(diff.screeningConfigs.added.map((c) => c.stableScreeningConfigId)).toEqual(['c3']);
    expect(diff.screeningConfigs.removed.map((c) => c.stableScreeningConfigId)).toEqual(['c2']);
    expect(diff.screeningConfigs.modified.map((m) => [m.stableScreeningConfigId, m.changedFields])).toEqual([
      ['c1', ['threshold', 'triggerRule']],
    ]);
  });
});

describe('comparison defaults', () => {
  const draft = { id: 'draft', version: null, type: 'draft', archived: false } as const;
  const v1 = { id: 'v1', version: 1, type: 'version', archived: false } as const;
  const v2 = { id: 'v2', version: 2, type: 'live version', archived: false } as const;
  const v3 = { id: 'v3', version: 3, type: 'version', archived: false } as const;

  it.each([
    { iterations: [v1, v2, v3, draft], target: 'draft', base: 'v2' },
    { iterations: [v1, { ...v2, type: 'version' as const }, v3, draft], target: 'draft', base: 'v3' },
    { iterations: [v1, v2, v3], target: 'v2', base: 'v1' },
    { iterations: [v3, v1], target: 'v3', base: 'v1' },
    { iterations: [draft], target: 'draft', base: undefined },
    { iterations: [v1], target: 'v1', base: undefined },
  ])('targets $target and compares it with $base', ({ iterations, target, base }) => {
    const defaultTarget = defaultComparisonTarget<(typeof iterations)[number]>(iterations);
    expect(defaultTarget?.id).toBe(target);
    expect(defaultTarget && defaultComparisonBase(iterations, defaultTarget)?.id).toBe(base);
  });
});
