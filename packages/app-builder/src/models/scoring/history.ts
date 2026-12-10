import { type ScoringScore } from 'marble-api';

export type RiskLevelHistoryEntry = {
  id: string;
  riskLevel: number;
  source: ScoringScore['source'];
  createdAt: string;
};

export function adaptRiskLevelHistoryEntry(dto: ScoringScore): RiskLevelHistoryEntry {
  return { id: dto.id, riskLevel: dto.risk_level, source: dto.source, createdAt: dto.created_at };
}

export type RiskLevelStep = RiskLevelHistoryEntry & { start: number; end: number };

// Dedupes by id: the panel appends its current score, which the history usually already holds.
export function buildRiskLevelSteps(entries: RiskLevelHistoryEntry[], now: number): RiskLevelStep[] {
  const byId = new Map<string, RiskLevelHistoryEntry & { start: number }>();
  for (const entry of entries) {
    const start = new Date(entry.createdAt).getTime();
    if (!Number.isNaN(start)) byId.set(entry.id, { ...entry, start });
  }
  const sorted = [...byId.values()]
    .sort((a, b) => a.start - b.start)
    .filter(
      (entry, index, all) => entry.riskLevel !== all[index - 1]?.riskLevel || entry.source !== all[index - 1]?.source,
    );

  return sorted.map((entry, index) => ({
    ...entry,
    end: Math.max(entry.start, sorted[index + 1]?.start ?? now),
  }));
}
