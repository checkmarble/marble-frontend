import { getRuleAggregateExploration, type RuleAggregate } from '@app-builder/models/aggregate-exploration';
import { type DetailedCaseDecision, isCaseDecisionAwaitingAction, isScreeningMatch } from '@app-builder/models/cases';
import { DataModel, getTriggerObjectFields } from '@app-builder/models/data-model';
import { isDecisionPendingReview, isRuleExecutionHit, type ReviewStatus } from '@app-builder/models/decision';
import { getOperatorName } from '@app-builder/models/get-operator-name';
import { type Outcome } from '@app-builder/models/outcome';
import { type ScreeningMatchStatus, type ScreeningStatus } from '@app-builder/models/screening';
import { useDetailDecisionQuery } from '@app-builder/queries/decisions/detail-decision';
import { useScenarioIterationRules } from '@app-builder/queries/scenarios/scenario-iteration-rules';
import { useScreeningDetailQuery } from '@app-builder/queries/screening/get-screening-detail';
import { useFormatConstant } from '@app-builder/services/ast-node/formatConstant';
import { formatNumber, useFormatDateTime, useFormatLanguage } from '@app-builder/utils/format';
import { parseUnknownData } from '@app-builder/utils/parse';
import { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';
import { Fragment, type KeyboardEvent, type MouseEvent, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import * as R from 'remeda';
import { match } from 'ts-pattern';
import { Button, Card, cn, Panel, Tag, tagClassName } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { DataModelExplorerContext, getExplorationNavigation } from '../DataModelExplorer/Provider';
import { FormatData } from '../FormatData';
import { ScreeningHitsPanel } from '../Screenings/ScreeningPanel/ScreeningHitsPanel';
import { Spinner } from '../Spinner';
import { casesI18n } from './cases-i18n';
import { DecisionPanel } from './DecisionPanel/DecisionPanel';

const TRIGGER_SUMMARY_FIELDS = 4;

type CaseAlertsProps = {
  caseDecisionsQuery: UseInfiniteQueryResult<
    InfiniteData<
      {
        decisions: DetailedCaseDecision[];
        pagination: {
          hasMore: boolean;
          cursorId: string | null;
        };
      },
      unknown
    >,
    Error
  >;
  dataModel: DataModel;
};

export const CaseAlerts = ({ caseDecisionsQuery, dataModel }: CaseAlertsProps) => {
  const { t } = useTranslation(casesI18n);

  return match(caseDecisionsQuery)
    .with({ isPending: true }, () => (
      <div className="flex items-center justify-center p-md">
        <Spinner />
      </div>
    ))
    .with({ isError: true }, () => (
      <div className="text-grey-secondary p-md text-center text-xs">{t('common:global_error')}</div>
    ))
    .otherwise((query) => {
      const decisions = query.data.pages.flatMap((page) => page?.decisions ?? []);
      // Expanded cards load their decision detail: open only the first one awaiting action.
      const firstAwaitingAction = decisions.find(isCaseDecisionAwaitingAction);

      return decisions.length ? (
        <>
          <div className="flex flex-col gap-sm">
            {decisions.map((decision) => (
              <AlertCard
                key={decision.id}
                dataModel={dataModel}
                decision={decision}
                defaultExpanded={decisions.length === 1 || decision === firstAwaitingAction}
              />
            ))}
          </div>
          {query.hasNextPage ? (
            <Button variant="secondary" onClick={() => query.fetchNextPage()}>
              {t('common:load_more_results')}
            </Button>
          ) : null}
        </>
      ) : (
        <Card className="p-md">{t('cases:case_detail.alerts.no_alerts')}</Card>
      );
    });
};

/** The aggregate shown for the rule: its first explorable one, else its first one. Fetched only once `enabled`. */
function usePrimaryAggregate(
  decision: DetailedCaseDecision,
  ruleId: string | undefined,
  dataModel: DataModel,
  enabled: boolean,
) {
  const { t } = useTranslation(['common', 'scenarios']);
  // A decision's evaluations and its iteration's rules never change: no refetch on focus or remount.
  const options = { enabled: enabled && !!ruleId, staleTime: Number.POSITIVE_INFINITY };
  const detailQuery = useDetailDecisionQuery(decision.id, options);
  const rulesQuery = useScenarioIterationRules(decision.scenario.scenarioIterationId, options);

  const aggregate = useMemo(() => {
    const evaluation = detailQuery.data?.decision.rules.find((r) => r.ruleId === ruleId)?.evaluation;
    const formula = rulesQuery.data?.rules.find((r) => r.id === ruleId)?.formula;
    if (!evaluation || !formula || rulesQuery.data?.archived) return null;
    const aggregates = getRuleAggregateExploration({
      formula,
      evaluation,
      dataModel,
      decisionCreatedAt: decision.createdAt,
      aggregatorName: (aggregator) => getOperatorName(t, aggregator),
    });
    return aggregates.find((a) => a.exploration) ?? aggregates[0] ?? null;
  }, [detailQuery.data, rulesQuery.data, ruleId, dataModel, decision.createdAt, t]);
  const queries = [detailQuery, rulesQuery];

  return {
    aggregate,
    status: queries.some((q) => q.isError) ? 'error' : queries.some((q) => q.isLoading) ? 'loading' : 'done',
    retry: () => {
      for (const query of queries) if (query.isError) query.refetch();
    },
  } as const;
}

const AlertCard = ({
  dataModel,
  decision,
  defaultExpanded,
}: {
  dataModel: DataModel;
  decision: DetailedCaseDecision;
  defaultExpanded: boolean;
}) => {
  const { t } = useTranslation(casesI18n);
  const formatDateTime = useFormatDateTime();
  const { formatValue, operatorName } = useFormatConstant();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const rootRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<HTMLButtonElement>(null);
  const [panelScreeningId, setPanelScreeningId] = useState<string | null>(null);
  const [openDetails, setOpenDetails] = useState<{ withReview: boolean } | null>(null);

  // Defensive default: legacy cached decisions (pre-adapter) can be served by
  // TanStack Query with `screenings` missing, which would crash every .find()/
  // .map()/.length read below.
  const screenings = decision.screenings ?? [];
  const hitRules = decision.rules.filter(isRuleExecutionHit);
  const primaryRule = R.firstBy(hitRules, [(rule) => rule.scoreModifier, 'desc']);
  const primary = usePrimaryAggregate(decision, primaryRule?.ruleId, dataModel, expanded);
  const { aggregate } = primary;
  const objectId = decision.triggerObject['object_id'];

  const openScreening = screenings.find((s) => s.id === panelScreeningId);
  const openPanel = (withReview: boolean) => (e: MouseEvent) => {
    e.stopPropagation();
    setOpenDetails({ withReview });
  };
  const pendingScreening = screenings.find((s) => s.status === 'in_review');
  const openAction = (e: MouseEvent) => {
    if (isDecisionPendingReview(decision) || !pendingScreening) return openPanel(true)(e);
    e.stopPropagation();
    setPanelScreeningId(pendingScreening.id);
  };
  // Keyboard focus would fall to the body: the focused element unmounts or loses its role on toggle.
  const toggle = (next: boolean) => {
    flushSync(() => setExpanded(next));
    (next ? caretRef : rootRef).current?.focus();
  };
  const expand = () => toggle(true);

  const summary = [
    primaryRule?.name ?? screenings.find(isScreeningMatch)?.name,
    aggregate && aggregate.observed !== null
      ? aggregate.threshold !== undefined && aggregate.comparison
        ? `${formatValue(aggregate.observed)} ${operatorName(aggregate.comparison)} ${formatValue(aggregate.threshold)}`
        : formatValue(aggregate.observed)
      : null,
    typeof objectId === 'string' ? t('cases:case_detail.alerts.on_object', { objectId }) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <div
        ref={rootRef}
        className={cn(
          'border-grey-border bg-surface-card flex flex-col rounded-lg border',
          expanded ? 'gap-md p-md' : 'gap-xs px-md py-sm cursor-pointer hover:bg-grey-background-light',
        )}
        {...(expanded
          ? {}
          : {
              role: 'button',
              tabIndex: 0,
              'aria-expanded': false,
              onClick: expand,
              onKeyDown: (e: KeyboardEvent) => {
                if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  expand();
                }
              },
            })}
      >
        <div className="flex items-center gap-sm">
          {expanded ? (
            <Button
              ref={caretRef}
              variant="secondary"
              appearance="link"
              mode="icon"
              aria-label={t('common:collapse')}
              aria-expanded
              onClick={() => toggle(false)}
            >
              <Icon icon="caret-down" className="size-4" />
            </Button>
          ) : null}
          <span className="text-s truncate font-medium">{decision.scenario.name}</span>
          <AlertOutcomeIcon outcome={decision.outcome} reviewStatus={decision.reviewStatus} />
          <span className="text-grey-secondary ms-auto shrink-0 text-small">
            {formatDateTime(decision.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
          {isCaseDecisionAwaitingAction(decision) ? (
            <button
              type="button"
              className={cn(tagClassName({ size: 'xs', color: 'purple' }), 'shrink-0 hover:bg-purple-background-light')}
              onClick={openAction}
            >
              {t('cases:case_detail.alerts.needs_action')}
            </button>
          ) : null}
          <Button
            variant="secondary"
            size="small"
            appearance="stroked"
            mode="icon"
            aria-label={t('decisions:decision_detail.title')}
            onClick={openPanel(false)}
          >
            <Icon icon="eye" className="size-4" />
          </Button>
        </div>

        {expanded ? (
          <>
            <TriggeredBy dataModel={dataModel} decision={decision} onOpen={openPanel(false)} />
            {primaryRule ? (
              <RuleMatch
                ruleName={primaryRule.name}
                {...primary}
                otherRuleNames={hitRules.filter((r) => r !== primaryRule).map((r) => r.name)}
                onSeeAllRules={openPanel(false)}
              />
            ) : null}
            {screenings.map((screening) => (
              <ScreeningMatch
                key={screening.id}
                decisionId={decision.id}
                screening={screening}
                onReview={() => setPanelScreeningId(screening.id)}
              />
            ))}
          </>
        ) : summary ? (
          <span className="text-grey-secondary truncate text-small">{summary}</span>
        ) : null}
      </div>
      {openDetails ? (
        <Panel.Root open onOpenChange={(open) => !open && setOpenDetails(null)}>
          <Panel.Container size="medium">
            <DecisionPanel
              dataModel={dataModel}
              decision={decision}
              onScreeningSelect={setPanelScreeningId}
              withReviewOpened={openDetails.withReview}
            />
          </Panel.Container>
        </Panel.Root>
      ) : null}
      {openScreening ? (
        <ScreeningHitsPanel
          open
          onOpenChange={(isOpen) => {
            if (!isOpen) setPanelScreeningId(null);
          }}
          decisionId={decision.id}
          screeningId={openScreening.id}
          screeningName={openScreening.name}
          screeningStatus={openScreening.status}
        />
      ) : null}
    </>
  );
};

const TriggeredBy = ({
  dataModel,
  decision,
  onOpen,
}: {
  dataModel: DataModel;
  decision: DetailedCaseDecision;
  onOpen: (e: MouseEvent) => void;
}) => {
  const { t } = useTranslation(casesI18n);
  const formatDateTime = useFormatDateTime();
  const fieldNames = getTriggerObjectFields(dataModel, decision.triggerObjectType).map((f) => f.name);
  const values = ['object_id', ...fieldNames.filter((name) => name !== 'object_id')]
    .map((name) => ({ name, value: decision.triggerObject[name] }))
    .filter(({ value }) => (typeof value === 'string' && value !== '') || typeof value === 'number')
    .slice(0, TRIGGER_SUMMARY_FIELDS);

  return (
    <div className="bg-grey-background-light flex items-center gap-sm rounded-lg py-sm ps-md pe-sm text-small">
      <span className="text-grey-secondary shrink-0">{t('cases:case_detail.alerts.triggered_by')}</span>
      <Tag size="xs" color="grey" className="shrink-0">
        {decision.triggerObjectType}
      </Tag>
      <span className="min-w-0 truncate font-medium">
        {values.map(({ name, value }, index) => (
          <Fragment key={name}>
            {index > 0 ? ' · ' : null}
            <FormatData data={parseUnknownData(value)} />
          </Fragment>
        ))}
      </span>
      <span className="text-grey-secondary shrink-0">
        {formatDateTime(decision.createdAt, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })}
      </span>
      <Button variant="primary" appearance="link" className="ms-auto shrink-0 text-small" onClick={onOpen}>
        {t('common:open')}
        <Icon icon="arrow-right" className="size-4 rtl:rotate-180" />
      </Button>
    </div>
  );
};

const RuleMatch = ({
  ruleName,
  aggregate,
  status,
  retry,
  otherRuleNames,
  onSeeAllRules,
}: {
  ruleName: string;
  aggregate: RuleAggregate | null;
  status: 'loading' | 'error' | 'done';
  retry: () => void;
  otherRuleNames: string[];
  onSeeAllRules: (e: MouseEvent) => void;
}) => {
  const { t } = useTranslation(casesI18n);
  const language = useFormatLanguage();
  const { formatValue } = useFormatConstant();
  const { startNavigation } = DataModelExplorerContext.useValue();
  const exploration = aggregate?.exploration;
  const { observed, threshold } = aggregate ?? {};
  const delta =
    typeof observed === 'number' && typeof threshold === 'number' && threshold !== 0
      ? Math.round(((observed - threshold) / Math.abs(threshold)) * 100)
      : null;

  return (
    <div className="border-grey-border flex flex-col gap-sm rounded-lg border px-md py-sm">
      <div className="flex items-center gap-sm">
        <span className="truncate text-small font-medium">{ruleName}</span>
        <Tag size="xs" color="grey" className="shrink-0">
          {t('cases:case_detail.alerts.rule_triggered')}
        </Tag>
        {exploration ? (
          <Button
            variant="primary"
            appearance="stroked"
            size="small"
            className="ms-auto shrink-0"
            onClick={() =>
              startNavigation(
                ...getExplorationNavigation(
                  exploration,
                  t('cases:data_explorer.origin.rule', { label: exploration.label }),
                ),
              )
            }
          >
            {exploration.rowCount !== null
              ? t('cases:case_detail.alerts.see_table_count', {
                  tableName: exploration.option.targetTableName,
                  rowCount: exploration.rowCount,
                })
              : t('cases:case_detail.alerts.see_table', { tableName: exploration.option.targetTableName })}
          </Button>
        ) : null}
      </div>
      {status === 'loading' ? (
        <div className="bg-grey-background-light flex items-center rounded-lg p-sm">
          <Spinner className="size-4" />
        </div>
      ) : status === 'error' ? (
        <div className="bg-grey-background-light flex items-center gap-sm rounded-lg p-sm text-small">
          <span className="text-grey-secondary">{t('common:global_error')}</span>
          <Button variant="secondary" appearance="link" className="text-small" onClick={retry}>
            {t('common:retry')}
          </Button>
        </div>
      ) : aggregate && observed !== null && observed !== undefined ? (
        <div className="bg-grey-background-light flex items-center gap-sm rounded-lg p-sm text-small">
          <span className="shrink-0 font-semibold">{formatValue(observed)}</span>
          <span className="text-grey-secondary truncate">
            {aggregate.label}
            {threshold !== undefined
              ? ` · ${t('cases:case_detail.alerts.limit', { threshold: formatValue(threshold) })}`
              : null}
          </span>
          {delta ? (
            <Tag size="xs" color="red" className="shrink-0">
              {formatNumber(delta / 100, { language, style: 'percent', signDisplay: 'always' })}
            </Tag>
          ) : null}
        </div>
      ) : null}
      <div className="flex items-center gap-sm">
        <span className="text-grey-secondary min-w-0 flex-1 truncate text-small">
          {otherRuleNames.length > 0
            ? t('cases:case_detail.alerts.also_hit', { names: otherRuleNames.join(' · ') })
            : null}
        </span>
        <Button variant="secondary" appearance="link" className="shrink-0 text-small" onClick={onSeeAllRules}>
          {t('cases:case_detail.alerts.see_all_rules')}
        </Button>
      </div>
    </div>
  );
};

const ScreeningMatch = ({
  decisionId,
  screening,
  onReview,
}: {
  decisionId: string;
  screening: DetailedCaseDecision['screenings'][number];
  onReview: () => void;
}) => {
  const { t } = useTranslation(casesI18n);
  // Same query (and cache entry) as the ScreeningStatusBadge below.
  const { data: detail } = useScreeningDetailQuery(decisionId, screening.id, true);
  const screened = R.unique(
    Object.values(detail?.request?.queries ?? {}).flatMap((query) =>
      Object.entries(query.properties).map(([property, values]) => `${property} · ${values.join(', ')}`),
    ),
  );
  const countMatches = (status: ScreeningMatchStatus) => detail?.matches.filter((m) => m.status === status).length ?? 0;

  return (
    <div className="border-grey-border flex flex-col gap-sm rounded-lg border px-md py-sm">
      <div className="flex items-center gap-sm">
        <span className="truncate text-small font-medium">{screening.name}</span>
        {isScreeningMatch(screening) ? (
          <Tag size="xs" color="grey" className="shrink-0">
            {t('cases:case_detail.alerts.screening_match')}
          </Tag>
        ) : null}
        <div
          role="button"
          tabIndex={0}
          className="ms-auto shrink-0"
          onClick={onReview}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onReview();
            }
          }}
        >
          <ScreeningStatusBadge
            status={screening.status}
            decisionId={decisionId}
            screeningId={screening.id}
            nbHits={screening.count}
          />
        </div>
      </div>
      {screened.length > 0 ? (
        <div className="bg-grey-background-light flex flex-wrap items-center gap-sm rounded-lg p-sm text-small">
          <span className="font-medium">{t('cases:case_detail.alerts.screened')}</span>
          {screened.map((label) => (
            <Tag key={label} size="xs" color="grey" className="max-w-full">
              <span className="truncate">{label}</span>
            </Tag>
          ))}
        </div>
      ) : null}
      {detail && detail.matches.length > 0 ? (
        <span className="text-grey-secondary self-end text-small">
          {t('cases:case_detail.alerts.screening_status', {
            toReview: countMatches('pending'),
            matched: countMatches('confirmed_hit'),
            cleared: countMatches('no_hit'),
          })}
        </span>
      ) : null}
    </div>
  );
};

export const AlertOutcomeIcon = ({
  outcome,
  reviewStatus,
  showLabel = true,
}: {
  outcome: Outcome;
  reviewStatus?: ReviewStatus | null;
  showLabel?: boolean;
}) => {
  const { t } = useTranslation(casesI18n);

  const icon = match(outcome)
    .with('approve', () => <Icon icon="accepted" className="size-4 text-green-primary" />)
    .with('decline', () => <Icon icon="denied" className="size-4 text-red-primary" />)
    .with('review', () => <div className="size-3.5 rounded-full border-2 border-yellow-primary" />)
    .with('unknown', () => <div className="border-grey-placeholder size-4 rounded-full border-2" />)
    .with('block_and_review', () =>
      match(reviewStatus)
        .with('approve', () => <Icon icon="manually_accepted" className="size-4 text-green-primary" />)
        .with('decline', () => <Icon icon="manually_denied" className="size-4 text-red-primary" />)
        .otherwise(() => <Icon icon="block_and_review" className="size-4 text-orange-primary" />),
    )
    .exhaustive();

  const label = match(outcome)
    .with('approve', () => t('decisions:outcome.tag.approved.label'))
    .with('decline', () => t('decisions:outcome.tag.declined.label'))
    .with('review', () => t('decisions:outcome.tag.review.label'))
    .with('unknown', () => t('decisions:outcome.tag.unknown.label'))
    .with('block_and_review', () =>
      match(reviewStatus)
        .with('approve', () => t('decisions:outcome.tag.manually_approved.label'))
        .with('decline', () => t('decisions:outcome.tag.manually_declined.label'))
        .otherwise(() => t('decisions:outcome.block_and_review')),
    )
    .exhaustive();

  return (
    <span className="inline-flex shrink-0 items-center gap-xs">
      {icon}
      {showLabel ? <span className="text-xs font-medium">{label}</span> : null}
    </span>
  );
};

const screeningButtonStatusConfig: Record<'in_review' | 'error', { variant: 'primary' | 'secondary' }> = {
  in_review: { variant: 'primary' },
  error: { variant: 'secondary' },
};

const screeningLabelColors: Record<'confirmed_hit' | 'no_hit', string> = {
  confirmed_hit: 'text-red-primary',
  no_hit: 'text-green-primary',
};

export const ScreeningStatusBadge = ({
  status,
  decisionId,
  screeningId,
  nbHits,
}: {
  status: ScreeningStatus;
  decisionId: string;
  screeningId: string;
  nbHits: number;
}) => {
  const { t } = useTranslation(casesI18n);
  const screeningQuery = useScreeningDetailQuery(decisionId, screeningId, true);

  // confirmed_hit and no_hit render as borderless inline labels with eye icon
  if (status === 'confirmed_hit' || status === 'no_hit') {
    return (
      <span className={cn('inline-flex items-center gap-xs text-xs font-medium', screeningLabelColors[status])}>
        {t(`screenings:status.${status}`)}
        <Icon icon="eye" className="size-4 shrink-0" />
      </span>
    );
  }

  const config = screeningButtonStatusConfig[status];

  return (
    <Button variant={config.variant} size="small" className="shadow-sm" tabIndex={-1}>
      {match(screeningQuery)
        .with({ isPending: true }, () => <Spinner className="size-4" />)
        .with({ isError: true }, () => (
          <div className="text-grey-secondary p-xl text-center text-s">{t('common:global_error')}</div>
        ))
        .otherwise((query) => {
          const screeningData = query.data;
          if (!screeningData) {
            return <div className="text-grey-secondary p-xl text-center text-s">{t('common:global_error')}</div>;
          }

          return (
            <>
              <div key={status}>{t(`screenings:status.${status}`, { count: nbHits })}</div>
              <Icon icon="eye" className="size-4 shrink-0" />
            </>
          );
        })}
    </Button>
  );
};
