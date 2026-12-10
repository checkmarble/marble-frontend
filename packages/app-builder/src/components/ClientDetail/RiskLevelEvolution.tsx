import { Spinner } from '@app-builder/components/Spinner';
import {
  buildRiskLevelSteps,
  getScoringLevelLabel,
  type MaxRiskLevel,
  type RiskLevelHistoryEntry,
  type RiskLevelStep,
  SCORING_LEVELS_COLORS,
} from '@app-builder/models/scoring';
import { useRiskLevelHistoryQuery } from '@app-builder/queries/scoring/get-risk-level-history';
import { useFormatDateTime } from '@app-builder/utils/format';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { match } from 'ts-pattern';
import { cn, Tag, Tooltip, Typo } from 'ui-design-system';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_X_TICKS = 5;

type RiskLevelEvolutionProps = {
  objectType: string;
  objectId: string;
  maxRiskLevel: MaxRiskLevel;
  /** The score shown in the panel, added to the history in case the history doesn't have it yet. */
  currentEntry: RiskLevelHistoryEntry;
};

export function RiskLevelEvolution({ objectType, objectId, maxRiskLevel, currentEntry }: RiskLevelEvolutionProps) {
  const { t } = useTranslation(['client360']);
  const historyQuery = useRiskLevelHistoryQuery(objectType, objectId);

  return (
    <div className="flex flex-col gap-sm border border-grey-border rounded-md p-md">
      <Typo variant="subtitle1" className="font-medium">
        {t('client360:client_detail.score_panel.risk_evolution.title')}
      </Typo>
      {match(historyQuery)
        .with({ isPending: true }, () => (
          <div className="flex justify-center py-md">
            <Spinner className="size-6" />
          </div>
        ))
        .with({ isError: true }, () => (
          <p className="text-s text-grey-secondary">
            {t('client360:client_detail.score_panel.risk_evolution.unavailable')}
          </p>
        ))
        .otherwise(({ data }) => (
          <RiskLevelEvolutionChart entries={[...(data?.history ?? []), currentEntry]} maxRiskLevel={maxRiskLevel} />
        ))}
    </div>
  );
}

function getCalendarTicks(start: number, end: number, byMonth: boolean): number[] {
  const cursor = new Date(start);
  cursor.setHours(0, 0, 0, 0);
  if (byMonth) cursor.setDate(1);
  const advance = () => (byMonth ? cursor.setMonth(cursor.getMonth() + 1) : cursor.setDate(cursor.getDate() + 1));

  const ticks: number[] = [];
  for (advance(); cursor.getTime() <= end; advance()) ticks.push(cursor.getTime());

  const stride = Math.ceil(ticks.length / MAX_X_TICKS);
  return ticks.filter((_, index) => (ticks.length - 1 - index) % stride === 0);
}

function RiskLevelEvolutionChart({
  entries,
  maxRiskLevel,
}: {
  entries: RiskLevelHistoryEntry[];
  maxRiskLevel: MaxRiskLevel;
}) {
  const { t } = useTranslation(['client360', 'user-scoring']);
  const formatDateTime = useFormatDateTime();
  // Fixed on mount so the last step and the axis don't move while the panel is open.
  const [now] = useState(() => Date.now());

  const { steps, domainStart, domainEnd } = useMemo(() => {
    const steps = buildRiskLevelSteps(entries, now);
    const domainStart = steps[0]?.start ?? now;
    // At least one day, so a score computed seconds ago still draws a visible segment.
    const domainEnd = Math.max(steps[steps.length - 1]?.end ?? now, domainStart + DAY_MS);
    return { steps, domainStart, domainEnd };
  }, [entries, now]);

  const levels = Array.from({ length: maxRiskLevel }, (_, index) => maxRiskLevel - index);
  const colors = SCORING_LEVELS_COLORS[maxRiskLevel];
  const xPct = (time: number) => ((time - domainStart) / (domainEnd - domainStart)) * 100;
  const yPct = (riskLevel: number) => {
    const clamped = Math.min(maxRiskLevel, Math.max(1, riskLevel));
    return ((maxRiskLevel - clamped + 0.5) / maxRiskLevel) * 100;
  };

  const byMonth = domainEnd - domainStart >= 60 * DAY_MS;
  const tickFormat: Intl.DateTimeFormatOptions = byMonth
    ? { month: 'short', year: 'numeric' }
    : { day: 'numeric', month: 'short' };
  const ticks = getCalendarTicks(domainStart, domainEnd, byMonth).map((time) => ({
    pct: xPct(time),
    label: formatDateTime(new Date(time), tickFormat),
  }));

  return (
    <div className="flex flex-col">
      <span className="px-sm pb-xs text-small text-grey-primary">{t('client360:client_detail.risk_level')}</span>
      <div
        className="grid grid-cols-[auto_1fr] px-sm"
        role="img"
        aria-label={t('client360:client_detail.score_panel.risk_evolution.title')}
      >
        <div className="flex h-[175px] flex-col items-end px-xs" aria-hidden="true">
          {levels.map((level) => (
            <span key={level} className="flex flex-1 items-center text-small text-grey-placeholder">
              {getScoringLevelLabel(t, maxRiskLevel, level)}
            </span>
          ))}
        </div>

        <div className="relative h-[175px] border-l border-grey-disabled">
          <div className="absolute inset-x-0 bottom-0 border-t border-dashed border-grey-border" />
          {levels.map((level) => (
            <div
              key={level}
              className="absolute inset-x-0 border-t border-dashed border-grey-border"
              style={{ top: `${yPct(level)}%` }}
            />
          ))}
          <div className="absolute inset-y-0 left-0 right-md">
            {steps.map((step, index) => {
              const previous = steps[index - 1];
              const color = colors[step.riskLevel] ?? 'currentColor';
              return (
                <RiskLevelStepMarks
                  key={step.id}
                  step={step}
                  color={color}
                  left={xPct(step.start)}
                  width={xPct(step.end) - xPct(step.start)}
                  top={yPct(step.riskLevel)}
                  previousTop={previous ? yPct(previous.riskLevel) : undefined}
                  isLast={index === steps.length - 1}
                  maxRiskLevel={maxRiskLevel}
                />
              );
            })}
          </div>
        </div>

        <div />
        <div className="relative mt-xs mr-md h-[17px]" aria-hidden="true">
          {ticks.map((tick) => (
            <span
              key={tick.pct}
              className="absolute -translate-x-1/2 whitespace-nowrap text-small text-grey-placeholder"
              style={{ left: `${tick.pct}%` }}
            >
              {tick.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function RiskLevelStepMarks({
  step,
  color,
  left,
  width,
  top,
  previousTop,
  isLast,
  maxRiskLevel,
}: {
  step: RiskLevelStep;
  color: string;
  left: number;
  width: number;
  top: number;
  previousTop: number | undefined;
  isLast: boolean;
  maxRiskLevel: MaxRiskLevel;
}) {
  const { t } = useTranslation(['client360', 'user-scoring']);
  const formatDateTime = useFormatDateTime();
  const isOverride = step.source === 'override';
  const formatDate = (time: number) => formatDateTime(new Date(time), { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <>
      {previousTop !== undefined && previousTop !== top ? (
        <div
          className="absolute w-0.5 -translate-x-1/2"
          style={{
            left: `${left}%`,
            top: `${Math.min(previousTop, top)}%`,
            height: `${Math.abs(previousTop - top)}%`,
            backgroundColor: color,
          }}
        />
      ) : null}
      <Tooltip.Default
        delayDuration={0}
        content={
          <div className="flex flex-col gap-xs text-small">
            <div className="flex items-center gap-xs">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
              <span className="font-medium">{getScoringLevelLabel(t, maxRiskLevel, step.riskLevel)}</span>
              {isOverride ? <Tag color="grey">{t('client360:client_detail.score_panel.source_override')}</Tag> : null}
            </div>
            <span className="text-grey-secondary">
              {isLast
                ? t('client360:client_detail.score_panel.risk_evolution.since', { date: formatDate(step.start) })
                : t('client360:client_detail.score_panel.risk_evolution.period', {
                    start: formatDate(step.start),
                    end: formatDate(step.end),
                  })}
            </span>
          </div>
        }
      >
        {/* Taller than the 2px line so it is easy to hover */}
        <div
          className="absolute flex h-3 min-w-1 -translate-y-1/2 items-center"
          style={{ left: `${left}%`, width: `${width}%`, top: `${top}%` }}
        >
          <div
            className={cn('w-full', isOverride ? 'border-t-2 border-dashed' : 'h-0.5')}
            style={isOverride ? { borderColor: color } : { backgroundColor: color }}
          />
        </div>
      </Tooltip.Default>
    </>
  );
}
