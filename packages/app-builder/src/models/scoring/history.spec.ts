import { describe, expect, it } from 'vitest';
import { buildRiskLevelSteps, type RiskLevelHistoryEntry } from './history';

const entry = (id: string, riskLevel: number, createdAt: string): RiskLevelHistoryEntry => ({
  id,
  riskLevel,
  source: 'ruleset',
  createdAt,
});

const NOW = new Date('2025-06-01T00:00:00Z').getTime();
const time = (iso: string) => new Date(iso).getTime();

describe('buildRiskLevelSteps', () => {
  it('sorts entries and chains each step to the next one, the last running until now', () => {
    const steps = buildRiskLevelSteps(
      [entry('b', 2, '2025-03-01T00:00:00Z'), entry('a', 3, '2025-01-01T00:00:00Z')],
      NOW,
    );

    expect(steps.map(({ id, riskLevel, start, end }) => ({ id, riskLevel, start, end }))).toEqual([
      { id: 'a', riskLevel: 3, start: time('2025-01-01T00:00:00Z'), end: time('2025-03-01T00:00:00Z') },
      { id: 'b', riskLevel: 2, start: time('2025-03-01T00:00:00Z'), end: NOW },
    ]);
  });

  it('merges consecutive entries with the same level and source into one step', () => {
    const steps = buildRiskLevelSteps(
      [
        entry('a', 2, '2025-01-01T00:00:00Z'),
        entry('b', 2, '2025-02-01T00:00:00Z'),
        { ...entry('c', 2, '2025-03-01T00:00:00Z'), source: 'override' },
      ],
      NOW,
    );

    expect(steps.map(({ id, end }) => ({ id, end }))).toEqual([
      { id: 'a', end: time('2025-03-01T00:00:00Z') },
      { id: 'c', end: NOW },
    ]);
  });

  it('keeps an entry listed twice once', () => {
    const steps = buildRiskLevelSteps(
      [entry('a', 3, '2025-01-01T00:00:00Z'), entry('a', 3, '2025-01-01T00:00:00Z')],
      NOW,
    );

    expect(steps).toHaveLength(1);
  });

  it('drops entries with an invalid date', () => {
    expect(buildRiskLevelSteps([entry('a', 1, 'not a date')], NOW)).toEqual([]);
  });

  it('never ends a step before it starts', () => {
    const [step] = buildRiskLevelSteps([entry('a', 1, '2025-07-01T00:00:00Z')], NOW);

    expect(step?.end).toBe(step?.start);
  });
});
