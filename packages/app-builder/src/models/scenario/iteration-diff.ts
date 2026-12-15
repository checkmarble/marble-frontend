import * as R from 'remeda';

import { type AstNode } from '../astNode/ast-node';
import { type ScreeningConfig } from '../screening-config';
import {
  type ScenarioIteration,
  type ScenarioIterationSummaryWithType,
  type ScenarioIterationWithoutRules,
} from './iteration';
import { type ScenarioIterationRule } from './iteration-rule';

interface ValueChange<T> {
  before: T;
  after: T;
}

export type ThresholdKind = 'review' | 'block_and_review' | 'decline';

const comparedRuleFields = ['name', 'description', 'ruleGroup', 'scoreModifier', 'formula'] as const;
export type ComparedRuleField = (typeof comparedRuleFields)[number];

const comparedScreeningConfigFields = [
  'name',
  'description',
  'ruleGroup',
  'datasets',
  'threshold',
  'forcedOutcome',
  'triggerRule',
  'entityType',
  'query',
  'counterPartyId',
  'preprocessing',
] as const;
export type ComparedScreeningConfigField = (typeof comparedScreeningConfigFields)[number];

type TriggerDiff = { status: 'unchanged' } | ({ status: 'modified' } & ValueChange<AstNode | null>);

export interface RuleModification extends ValueChange<ScenarioIterationRule> {
  stableRuleId: string;
  changedFields: ComparedRuleField[];
}

export interface ScreeningConfigModification extends ValueChange<ScreeningConfig> {
  stableScreeningConfigId: string;
  changedFields: ComparedScreeningConfigField[];
}

interface ItemsDiff<Item, Modification> {
  added: Item[];
  removed: Item[];
  modified: Modification[];
}

/**
 * The iteration diff between two iterations of the same scenario. Plain data, so that the backend
 * can return the same shape if the computation ever moves there.
 */
export interface IterationDiff {
  trigger: TriggerDiff;
  thresholds: Array<{ kind: ThresholdKind } & ValueChange<number | null>>;
  schedule: ValueChange<string> | null;
  screeningConfigs: ItemsDiff<ScreeningConfig, ScreeningConfigModification>;
  rules: ItemsDiff<ScenarioIterationRule, RuleModification>;
}

export function computeIterationDiff(base: ScenarioIteration, target: ScenarioIteration): IterationDiff {
  return {
    trigger: diffTrigger(base, target),
    thresholds: diffThresholds(base, target),
    schedule: diffSchedule(base, target),
    screeningConfigs: diffItems(
      base.screeningConfigs,
      target.screeningConfigs,
      (config) => config.stableScreeningConfigId ?? config.id ?? '',
      (before, after, stableScreeningConfigId) => {
        const changedFields = comparedScreeningConfigFields.filter(
          (field) => !screeningConfigFieldEquals(field, before, after),
        );
        return changedFields.length > 0 ? { stableScreeningConfigId, before, after, changedFields } : null;
      },
    ),
    rules: diffItems<ScenarioIterationRule, RuleModification>(
      R.sortBy(base.rules, (rule) => rule.displayOrder),
      R.sortBy(target.rules, (rule) => rule.displayOrder),
      (rule) => rule.stableRuleId,
      (before, after, stableRuleId) => {
        const changedFields = comparedRuleFields.filter((field) => {
          if (field === 'formula') return !astNodeEquals(before.formula, after.formula);
          return before[field] !== after[field];
        });
        return changedFields.length > 0 ? { stableRuleId, before, after, changedFields } : null;
      },
    ),
  };
}

export function isEmptyIterationDiff(diff: IterationDiff): boolean {
  return (
    diff.trigger.status !== 'modified' &&
    diff.thresholds.length === 0 &&
    diff.schedule === null &&
    isEmptyItemsDiff(diff.screeningConfigs) &&
    isEmptyItemsDiff(diff.rules)
  );
}

function isEmptyItemsDiff(diff: ItemsDiff<unknown, unknown>): boolean {
  return diff.added.length === 0 && diff.removed.length === 0 && diff.modified.length === 0;
}

function diffTrigger(base: ScenarioIteration, target: ScenarioIteration): TriggerDiff {
  if (astNodeEquals(base.trigger, target.trigger)) return { status: 'unchanged' };
  return { status: 'modified', before: base.trigger, after: target.trigger };
}

const thresholdFields = {
  review: 'scoreReviewThreshold',
  block_and_review: 'scoreBlockAndReviewThreshold',
  decline: 'scoreDeclineThreshold',
} as const satisfies Record<ThresholdKind, keyof ScenarioIterationWithoutRules>;

function diffThresholds(base: ScenarioIteration, target: ScenarioIteration): IterationDiff['thresholds'] {
  return R.entries(thresholdFields).flatMap(([kind, field]) => {
    const before = base[field] ?? null;
    const after = target[field] ?? null;
    return before === after ? [] : [{ kind, before, after }];
  });
}

function diffSchedule(base: ScenarioIteration, target: ScenarioIteration): ValueChange<string> | null {
  const before = base.schedule ?? '';
  const after = target.schedule ?? '';
  return before === after ? null : { before, after };
}

function diffItems<Item, Modification>(
  baseItems: Item[],
  targetItems: Item[],
  getStableId: (item: Item) => string,
  compare: (before: Item, after: Item, stableId: string) => Modification | null,
): ItemsDiff<Item, Modification> {
  const baseById = new Map(baseItems.map((item) => [getStableId(item), item]));
  const targetIds = new Set(targetItems.map(getStableId));

  const added: Item[] = [];
  const modified: Modification[] = [];
  for (const after of targetItems) {
    const stableId = getStableId(after);
    const before = baseById.get(stableId);
    if (!before) {
      added.push(after);
      continue;
    }
    const modification = compare(before, after, stableId);
    if (modification) modified.push(modification);
  }
  const removed = baseItems.filter((item) => !targetIds.has(getStableId(item)));

  return { added, removed, modified };
}

function screeningConfigFieldEquals(
  field: ComparedScreeningConfigField,
  before: ScreeningConfig,
  after: ScreeningConfig,
): boolean {
  switch (field) {
    case 'triggerRule':
    case 'counterPartyId':
      return astNodeEquals(before[field], after[field]);
    case 'query': {
      const beforeQuery = R.pickBy(before.query ?? {}, R.isNonNullish);
      const afterQuery = R.pickBy(after.query ?? {}, R.isNonNullish);
      return (
        sameKeys(beforeQuery, afterQuery) &&
        R.keys(beforeQuery).every((key) => astNodeEquals(beforeQuery[key], afterQuery[key]))
      );
    }
    case 'datasets':
      return R.isDeepEqual(R.sortBy(before.datasets ?? [], R.identity()), R.sortBy(after.datasets ?? [], R.identity()));
    default:
      return R.isDeepEqual(before[field] ?? null, after[field] ?? null);
  }
}

/**
 * Structural equality of two formulas: same shape, names, constants and children. Node ids are
 * ignored, since adapting a DTO gives every node a fresh id.
 */
function astNodeEquals(a: AstNode | null | undefined, b: AstNode | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  if ((a.name ?? null) !== (b.name ?? null)) return false;
  if (!R.isDeepEqual(a.constant ?? null, b.constant ?? null)) return false;
  if (a.children.length !== b.children.length) return false;
  if (!a.children.every((child, index) => astNodeEquals(child, b.children[index]))) return false;
  return (
    sameKeys(a.namedChildren, b.namedChildren) &&
    R.keys(a.namedChildren).every((key) => astNodeEquals(a.namedChildren[key], b.namedChildren[key]))
  );
}

function sameKeys(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const aKeys = R.keys(a);
  return aKeys.length === R.keys(b).length && aKeys.every((key) => key in b);
}

type ComparableIteration = Pick<ScenarioIterationSummaryWithType, 'id' | 'version' | 'type' | 'archived'>;

/** The iterations that can be compared: archived ones never are. */
export function comparableIterations<T extends ComparableIteration>(iterations: T[]): T[] {
  return iterations.filter(({ archived }) => !archived);
}

export function versionsNewestFirst<T extends ComparableIteration>(iterations: T[]): T[] {
  return R.sortBy(
    iterations.filter(({ version }) => version !== null),
    [({ version }) => version ?? 0, 'desc'],
  );
}

function latestVersion<T extends ComparableIteration>(iterations: T[], below = Number.POSITIVE_INFINITY) {
  return versionsNewestFirst(iterations).find(({ version }) => (version ?? 0) < below);
}

/** The draft if there is one, otherwise the live version, otherwise the latest version. */
export function defaultComparisonTarget<T extends ComparableIteration>(iterations: T[]): T | undefined {
  return (
    iterations.find((iteration) => iteration.type === 'draft') ??
    iterations.find((iteration) => iteration.type === 'live version') ??
    latestVersion(iterations)
  );
}

/**
 * What a target is compared with by default: for a draft, the live version (or the latest version
 * when nothing is live); for a version, the previous version.
 */
export function defaultComparisonBase<T extends ComparableIteration>(iterations: T[], target: T): T | undefined {
  if (target.version === null) {
    return iterations.find((iteration) => iteration.type === 'live version') ?? latestVersion(iterations);
  }
  return latestVersion(iterations, target.version);
}
