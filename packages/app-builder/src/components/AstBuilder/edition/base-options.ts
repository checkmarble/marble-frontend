import { type AstNode, type DataType, type IdLessAstNode, NewUndefinedAstNode } from '@app-builder/models';
import { NewAggregatorAstNode } from '@app-builder/models/astNode/aggregation';
import { NewIpHasFlagAstNode } from '@app-builder/models/astNode/ip';
import { monitoringListCheckAstNodeName, NewTagCheckAstNode } from '@app-builder/models/astNode/monitoring-list-check';
import { NewIsMultipleOfAstNode } from '@app-builder/models/astNode/multiple-of';
import { NewRecordRiskLevelCheckAstNode } from '@app-builder/models/astNode/risk';
import { NewFuzzyMatchComparatorAstNode, NewStringConcatAstNode } from '@app-builder/models/astNode/strings';
import { NewTimeAddAstNode, NewTimeNowAstNode, NewTimestampExtractAstNode } from '@app-builder/models/astNode/time';
import { NewValueSwitchAstNode } from '@app-builder/models/astNode/value-switch';
import { ComparatorFuzzyMatchConfig } from '@app-builder/models/fuzzy-match/comparatorFuzzyMatchConfig';
import { aggregatorOperators } from '@app-builder/models/modale-operators';
import { type OperandType } from '@app-builder/models/operand-type';
import { type TFunction } from 'i18next';
import { type IconName } from 'ui-icons';

export type OperandMenuOption = {
  astNode: IdLessAstNode;
  displayName?: string;
  operandType?: OperandType;
  dataType?: DataType;
  icon?: IconName;
};
const fuzzyMatchConfig = ComparatorFuzzyMatchConfig;

const FUNCTIONS_OPTIONS: OperandMenuOption[] = [
  NewFuzzyMatchComparatorAstNode({ funcName: 'FuzzyMatch', config: fuzzyMatchConfig }),
  NewTimeAddAstNode(),
  NewTimestampExtractAstNode(),
  NewTimeNowAstNode(),
  NewIsMultipleOfAstNode(),
  NewIpHasFlagAstNode(),
  NewStringConcatAstNode([NewUndefinedAstNode(), NewUndefinedAstNode()], { withSeparator: true, separator: ' ' }),
  NewValueSwitchAstNode(),
].map((n) => ({ astNode: n }));

export const MODELING_OPTIONS = ({
  currentNode,
  t,
}: {
  currentNode: AstNode;
  t: TFunction<['common', 'scenarios'], undefined>;
}) =>
  [
    {
      astNode: NewUndefinedAstNode({
        children: [currentNode, NewUndefinedAstNode()],
      }),
      dataType: 'unknown',
      operandType: 'Modeling',
      displayName: t('scenarios:edit_operand.modeling.open_nesting'),
      // searchShortcut: '(',
      icon: 'parentheses',
    },
  ] satisfies OperandMenuOption[];

export const AST_BUILDER_STATIC_OPTIONS: OperandMenuOption[] = [
  ...aggregatorOperators.map((operator) => ({
    astNode: NewAggregatorAstNode(operator),
  })),
  ...FUNCTIONS_OPTIONS,
];

export const CLIENT_RISK_OPTIONS = ({
  t,
}: {
  t: TFunction<['common', 'scenarios'], undefined>;
}): OperandMenuOption[] => [
  {
    astNode: NewTagCheckAstNode(monitoringListCheckAstNodeName),
    displayName: t('scenarios:monitoring_list_check.menu_label'),
    operandType: 'ClientRisk',
    dataType: 'Bool',
  },
  {
    astNode: NewRecordRiskLevelCheckAstNode(),
    displayName: t('scenarios:record_risk_level_check.menu_label'),
    operandType: 'ClientRisk',
    dataType: 'Bool',
  },
];
