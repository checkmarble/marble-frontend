import { formatReturnValue } from '@app-builder/components/AstBuilder/viewing/helpers';
import { Spinner } from '@app-builder/components/Spinner';
import { SwitchNodeView } from '@app-builder/components/UserScoring/SwitchNode/SwitchNodeView';
import { type CustomList } from '@app-builder/models/custom-list';
import {
  adaptRiskLevelHistoryEntry,
  computeScoreFromMatchedRules,
  getMatchedRuleFloor,
  getMatchedRuleModifier,
  getScoringLevelLabel,
  isMaxRiskLevelInRange,
  type MatchedScoreRule,
  type MaxRiskLevel,
  matchScoreEvaluationsToRules,
  RISK_TYPES,
  SCORING_LEVELS_COLORS,
  type ScoringSettings,
  scoringLevelEntries,
} from '@app-builder/models/scoring';
import { useGetCustomListsQuery } from '@app-builder/queries/lists/get-custom-lists';
import { useGetScoringRulesetForScoreQuery } from '@app-builder/queries/scoring/get-ruleset';
import { useDataModel } from '@app-builder/services/data/data-model';
import { useFormatDateTime } from '@app-builder/utils/format';
import { type ScoringScore } from 'marble-api';
import { useTranslation } from 'react-i18next';
import { match, P } from 'ts-pattern';
import { Panel, Tag, Typo } from 'ui-design-system';
import { RiskLevelEvolution } from './RiskLevelEvolution';

interface ScoreDetailPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  objectType: string;
  objectId: string;
  activeScore: ScoringScore;
  scoringSettings: ScoringSettings;
}

export function ScoreDetailPanel({
  open,
  onOpenChange,
  objectType,
  objectId,
  activeScore,
  scoringSettings,
}: ScoreDetailPanelProps) {
  const { t } = useTranslation(['client360', 'user-scoring']);
  const formatDateTime = useFormatDateTime();
  const dataModel = useDataModel();
  const rulesetQuery = useGetScoringRulesetForScoreQuery(objectType, activeScore.ruleset_id);
  const thresholds = rulesetQuery.data?.ruleset.thresholds;

  const maxRiskLevel = scoringSettings.maxRiskLevel as MaxRiskLevel;
  const scoreColor = SCORING_LEVELS_COLORS[maxRiskLevel][activeScore.risk_level] ?? 'inherit';
  const scoreLabel = getScoringLevelLabel(t, maxRiskLevel, activeScore.risk_level);

  const scoreValue =
    activeScore.evaluations && rulesetQuery.data
      ? match(
          matchScoreEvaluationsToRules(activeScore.evaluations, rulesetQuery.data.ruleset.rules, objectType, dataModel),
        )
          .with({ ok: true }, ({ rules }) => computeScoreFromMatchedRules(rules).score)
          .with({ ok: false }, () => undefined)
          .exhaustive()
      : undefined;

  return (
    <Panel.Root open={open} onOpenChange={onOpenChange}>
      <Panel.Container size="small">
        <Panel.Content className="flex flex-col gap-lg">
          <Panel.Header>
            <div className="flex flex-col">
              <div className="flex flex-wrap gap-xs">
                <Typo variant="title2">{t('client360:client_detail.score_panel.title')}</Typo>
                <Tag color="grey">{objectType}</Tag>
                <Tag color="grey">
                  {t('client360:client_detail.score_panel.last_computed', {
                    date: formatDateTime(activeScore.created_at, { dateStyle: 'medium' }),
                  })}
                </Tag>
              </div>
            </div>
          </Panel.Header>
          {/* Risk level card */}
          <div
            className="flex items-center gap-sm rounded-lg border p-md"
            style={{ borderColor: scoreColor, backgroundColor: `${scoreColor}20` }}
          >
            <div className="size-4 shrink-0 rounded-full" style={{ backgroundColor: scoreColor }} />
            <span className="font-semibold">{scoreLabel}</span>
            {activeScore.source === 'override' && (
              <Tag color="grey">{t('client360:client_detail.score_panel.source_override')}</Tag>
            )}
          </div>

          {/* Score scale */}
          <div className="flex flex-col gap-sm border border-grey-border rounded-md p-md">
            <div className="text-s font-medium text-grey-primary flex items-center justify-between">
              <Typo variant="subtitle1">{t('client360:client_detail.score_panel.score_scale')}</Typo>
              {scoreValue !== undefined && <Tag>{scoreValue}</Tag>}
            </div>
            <ScoreScale
              maxRiskLevel={maxRiskLevel}
              currentLevel={activeScore.risk_level}
              thresholds={thresholds}
              scoreValue={scoreValue}
            />
          </div>
          {activeScore.source === 'ruleset' && activeScore.evaluations && activeScore.evaluations.length > 0 ? (
            <ScoreEvaluationBreakdown activeScore={activeScore} objectType={objectType} maxRiskLevel={maxRiskLevel} />
          ) : null}
          <RiskLevelEvolution
            objectType={objectType}
            objectId={objectId}
            maxRiskLevel={maxRiskLevel}
            currentEntry={adaptRiskLevelHistoryEntry(activeScore)}
          />
        </Panel.Content>
      </Panel.Container>
    </Panel.Root>
  );
}

interface ScoreScaleProps {
  maxRiskLevel: 3 | 4 | 5 | 6;
  currentLevel: number;
  thresholds?: number[];
  scoreValue?: number;
}

function ScoreScale({ maxRiskLevel, currentLevel, thresholds, scoreValue }: ScoreScaleProps) {
  const colorMap = SCORING_LEVELS_COLORS[maxRiskLevel];
  const colorEntries = scoringLevelEntries(colorMap);

  const proportional =
    thresholds && thresholds.length === maxRiskLevel - 1
      ? (() => {
          const minValue = thresholds[0]! > 10 ? thresholds[0]! - 10 : 0;
          const maxValue = thresholds[thresholds.length - 1]! + 10;
          const totalRange = maxValue - minValue;
          const showZeroLabel = thresholds[0]! !== 0;
          const zeroLabelPct = ((0 - minValue) / totalRange) * 100;
          const segmentWidths = colorEntries.map((_, i) => {
            const segStart = i === 0 ? minValue : thresholds[i - 1]!;
            const segEnd = i === thresholds.length ? maxValue : thresholds[i]!;
            return ((segEnd - segStart) / totalRange) * 100;
          });
          const markerPositions = thresholds.map((v) => ((v - minValue) / totalRange) * 100);
          const markerPct =
            scoreValue !== undefined
              ? Math.min(100, Math.max(0, ((scoreValue - minValue) / totalRange) * 100))
              : undefined;

          // Build all labels (0 + thresholds) sorted by position, then stagger when too close
          const allLabels: Array<{ value: string; pct: number; staggered: boolean }> = [];
          if (showZeroLabel) {
            allLabels.push({ value: '0', pct: zeroLabelPct, staggered: false });
          }
          for (let i = 0; i < thresholds.length; i++) {
            allLabels.push({ value: String(thresholds[i]), pct: markerPositions[i]!, staggered: false });
          }
          allLabels.sort((a, b) => a.pct - b.pct);
          const minGap = 5; // % of total bar width
          for (let i = 1; i < allLabels.length; i++) {
            if (allLabels[i]!.pct - allLabels[i - 1]!.pct < minGap) {
              // Stagger if the previous wasn't already staggered; otherwise keep on the same row
              allLabels[i]!.staggered = !allLabels[i - 1]!.staggered;
            }
          }

          return { segmentWidths, markerPositions, markerPct, showZeroLabel, zeroLabelPct, allLabels };
        })()
      : undefined;

  return (
    <div className="flex flex-col gap-xs">
      <div className="relative h-6">
        <div className="relative flex w-full overflow-hidden rounded-lg gap-px mt-sm">
          {colorEntries.map(([level, color], i) => (
            <div
              key={level}
              className="h-2"
              style={{
                backgroundColor: color,
                ...(proportional ? { width: `${proportional.segmentWidths[i]}%` } : { flex: 1 }),
              }}
            />
          ))}
          {proportional?.showZeroLabel ? (
            <div className="absolute inset-y-0 w-px bg-white" style={{ left: `${proportional.zeroLabelPct}%` }} />
          ) : null}
        </div>
        {proportional?.markerPct !== undefined ? (
          <div
            className="absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white shadow-sm"
            style={{
              left: `${proportional.markerPct}%`,
              backgroundColor: colorMap[currentLevel],
            }}
          />
        ) : null}
      </div>
      {proportional ? (
        <div className="relative mt-xs" style={{ height: proportional.allLabels.some((l) => l.staggered) ? 32 : 16 }}>
          {proportional.allLabels.map((label) => (
            <div
              key={label.value}
              className="absolute text-xs text-grey-secondary"
              style={{
                left: `${label.pct}%`,
                top: label.staggered ? 16 : 0,
                ...(label.pct > 0 && { transform: 'translateX(-50%)' }),
              }}
            >
              {label.value}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function MatchedRuleCard({
  matched,
  objectType,
  maxRiskLevel,
  customLists,
}: {
  matched: MatchedScoreRule;
  objectType: string;
  maxRiskLevel: number;
  customLists: CustomList[];
}) {
  const { t } = useTranslation(['user-scoring', 'client360']);
  const {
    t: tFunction,
    i18n: { language },
  } = useTranslation(['common', 'scenarios']);
  const dataModel = useDataModel();
  const { rule, matchedBranchIndex, evaluation } = matched;
  const modifier = getMatchedRuleModifier(matched);
  const floor = getMatchedRuleFloor(matched);
  const floorColors = isMaxRiskLevelInRange(maxRiskLevel) ? SCORING_LEVELS_COLORS[maxRiskLevel] : {};
  const formattedRuleValue = formatReturnValue(evaluation.namedChildren['field']?.returnValue, {
    t: tFunction,
    language,
  });

  return (
    <div className="flex flex-col gap-sm border border-grey-border rounded-md p-md">
      <div className="flex items-start justify-between gap-md">
        <div className="flex min-w-0 flex-wrap items-center gap-xs">
          <span className="text-s font-medium text-grey-primary">{rule.name}</span>
          {rule.riskType && (RISK_TYPES as readonly string[]).includes(rule.riskType) ? (
            <Tag color="grey">{t(`user-scoring:risk_type.${rule.riskType as (typeof RISK_TYPES)[number]}`)}</Tag>
          ) : rule.riskType ? (
            <Tag color="grey">{rule.riskType}</Tag>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-xs">
          {modifier !== null ? (
            <Tag color="purple" className="flex items-center gap-xs">
              <span>{t('client360:client_detail.score_panel.score_modifier')}</span>
              <span>
                {modifier > 0 ? '+' : ''}
                {modifier}
              </span>
              {floor !== undefined ? (
                <span className="flex items-center gap-xs">
                  {t('user-scoring:switch.floor_label')}
                  <span className="size-3 rounded-full" style={{ backgroundColor: floorColors[floor] }} />
                </span>
              ) : null}
            </Tag>
          ) : (
            <Tag color="grey">{t('client360:client_detail.score_panel.no_modification')}</Tag>
          )}
        </div>
      </div>
      {formattedRuleValue ? (
        <Tag color="white" size="medium" className="w-fit">
          {t('client360:client_detail.score_panel.value_label', { value: formattedRuleValue })}
        </Tag>
      ) : null}
      <SwitchNodeView
        node={rule.ast}
        dataModel={dataModel}
        entityType={objectType}
        maxRiskLevel={maxRiskLevel}
        customLists={customLists}
        matchedBranchIndex={matchedBranchIndex}
      />
    </div>
  );
}

function ScoreEvaluationBreakdown({
  activeScore,
  objectType,
  maxRiskLevel,
}: {
  activeScore: ScoringScore;
  objectType: string;
  maxRiskLevel: number;
}) {
  const { t } = useTranslation(['client360']);
  const dataModel = useDataModel();
  const rulesetQuery = useGetScoringRulesetForScoreQuery(objectType, activeScore.ruleset_id);
  const customListsQuery = useGetCustomListsQuery();

  const unavailable = (
    <p className="text-s text-grey-secondary">{t('client360:client_detail.score_panel.evaluation_unavailable')}</p>
  );

  return (
    <div className="flex flex-col gap-sm">
      <Typo variant="subtitle1" className="flex items-center gap-xs justify-between">
        {t('client360:client_detail.score_panel.applied_rules')}
        <div className="flex items-center gap-xs">
          <Tag color="grey">{objectType}</Tag>
          {rulesetQuery.data?.ruleset.version ? <Tag color="grey">v{rulesetQuery.data.ruleset.version}</Tag> : null}
        </div>
      </Typo>
      {match([rulesetQuery, customListsQuery])
        .with([{ isPending: true }, P.any], [P.any, { isPending: true }], () => (
          <div className="flex justify-center py-md">
            <Spinner className="size-6" />
          </div>
        ))
        .with([{ isError: true }, P.any], [P.any, { isError: true }], () => unavailable)
        .with([{ isSuccess: true }, { isSuccess: true }], ([rulesetResult, customListsResult]) => {
          if (!rulesetResult.data || !customListsResult.data || !activeScore.evaluations) {
            return unavailable;
          }

          return match(
            matchScoreEvaluationsToRules(
              activeScore.evaluations,
              rulesetResult.data.ruleset.rules,
              objectType,
              dataModel,
            ),
          )
            .with({ ok: false }, () => unavailable)
            .with({ ok: true }, ({ rules }) =>
              rules.map((matched) => (
                <MatchedRuleCard
                  key={matched.rule.stableId}
                  matched={matched}
                  objectType={objectType}
                  maxRiskLevel={maxRiskLevel}
                  customLists={customListsResult.data}
                />
              )),
            )
            .exhaustive();
        })
        .otherwise(() => unavailable)}
    </div>
  );
}
