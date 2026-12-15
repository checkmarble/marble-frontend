import {
  type ComparedRuleField,
  type ComparedScreeningConfigField,
  type ThresholdKind,
} from '@app-builder/models/scenario/iteration-diff';
import { type TFunction } from 'i18next';

import { scenarioI18n } from '../scenario-i18n';

type ScenariosT = TFunction<typeof scenarioI18n>;

const thresholdLabelKeys = {
  review: 'scenarios:change_summary.threshold.review',
  block_and_review: 'scenarios:change_summary.threshold.block_and_review',
  decline: 'scenarios:change_summary.threshold.decline',
} as const satisfies Record<ThresholdKind, string>;

const ruleFieldLabelKeys = {
  name: 'scenarios:change_summary.field.name',
  description: 'scenarios:change_summary.field.description',
  ruleGroup: 'scenarios:change_summary.field.rule_group',
  scoreModifier: 'scenarios:change_summary.field.score_modifier',
  formula: 'scenarios:change_summary.field.formula',
} as const satisfies Record<ComparedRuleField, string>;

const screeningConfigFieldLabelKeys = {
  name: 'scenarios:change_summary.field.name',
  description: 'scenarios:change_summary.field.description',
  ruleGroup: 'scenarios:change_summary.field.rule_group',
  datasets: 'scenarios:change_summary.field.datasets',
  threshold: 'scenarios:change_summary.field.matching_threshold',
  forcedOutcome: 'scenarios:change_summary.field.forced_outcome',
  triggerRule: 'scenarios:change_summary.field.trigger_condition',
  entityType: 'scenarios:change_summary.field.entity_type',
  query: 'scenarios:change_summary.field.query',
  counterPartyId: 'scenarios:change_summary.field.counterparty_id',
  preprocessing: 'scenarios:change_summary.field.preprocessing',
} as const satisfies Record<ComparedScreeningConfigField, string>;

export function ruleFieldLabel(t: ScenariosT, field: ComparedRuleField) {
  return t(ruleFieldLabelKeys[field]);
}

export function screeningConfigFieldLabel(t: ScenariosT, field: ComparedScreeningConfigField) {
  return t(screeningConfigFieldLabelKeys[field]);
}

export function thresholdLabel(t: ScenariosT, kind: ThresholdKind) {
  return t(thresholdLabelKeys[kind]);
}
