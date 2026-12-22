import { getCustomerKpiNavigationOption } from '@app-builder/components/CustomerKpis/customer-kpis-ast';
import { dateTimeDataTypeSchema } from '@app-builder/utils/schema/dataTypeSchema';
import { Temporal } from 'temporal-polyfill';
import { type AggregationAstNode, isAggregation, isBinaryAggregationFilter } from './astNode/aggregation';
import { type AstNode, type ConstantType } from './astNode/ast-node';
import { isConstant } from './astNode/constant';
import {
  CLIENT_DATA_LIST_MAX_FILTER_VALUES,
  CLIENT_DATA_LIST_MAX_FILTERS,
  type ClientDataListFilter,
  type DataModel,
  type DataModelField,
  type NavigationOption,
  type TableModel,
} from './data-model';
import { type NodeEvaluation } from './node-evaluation';

type ExplorationCondition = { fieldName: string; operator: string; value: ConstantType };

export type AggregateExploration = {
  label: string;
  option: NavigationOption;
  sourceValue: string | number;
  filters: ClientDataListFilter[];
  conditions: ExplorationCondition[];
  rowCount: number | null;
};

export type RuleAggregate = {
  /** Id of the aggregation node in the rule formula. */
  nodeId: string;
  label: string;
  observed: ConstantType;
  threshold?: ConstantType;
  comparison?: string;
  exploration: AggregateExploration | null;
};

const INT32_MIN = -(2 ** 31);
const INT32_MAX = 2 ** 31 - 1;
const flippedComparison: Record<string, string> = { '>': '<', '>=': '<=', '<': '>', '<=': '>=', '=': '=' };

function getLabel(node: AggregationAstNode, aggregatorName: (aggregator: string) => string = (a) => a) {
  return node.namedChildren.label.constant || aggregatorName(node.namedChildren.aggregator.constant);
}

function nextUp(value: number): number {
  if (value === 0) return Number.MIN_VALUE;
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  view.setBigInt64(0, view.getBigInt64(0) + (value > 0 ? 1n : -1n));
  return view.getFloat64(0);
}

// Postgres keeps microseconds, so the smallest timestamp strictly after `value` is value + 1µs.
function addOneMicrosecond(value: string): string {
  return Temporal.Instant.from(value).add({ microseconds: 1 }).toString({ fractionalSecondDigits: 6 });
}

function isTimestamp(value: ConstantType): value is string {
  return dateTimeDataTypeSchema.safeParse(value).success;
}

function isFieldNumber(field: DataModelField, value: ConstantType): value is number {
  return (
    typeof value === 'number' && Number.isFinite(value) && (field.dataType === 'Float' || field.dataType === 'Int')
  );
}

function translateFilter(
  field: DataModelField,
  { operator, value }: ExplorationCondition,
): ClientDataListFilter[] | null {
  const fieldName = field.name;
  const { dataType } = field;
  switch (operator) {
    case '=':
      if (
        (dataType === 'String' && typeof value === 'string') ||
        (isFieldNumber(field, value) &&
          (dataType === 'Float' || (Number.isInteger(value) && value >= INT32_MIN && value <= INT32_MAX)))
      )
        return [{ fieldName, operator: 'in', values: [value] }];
      if (dataType === 'Bool' && typeof value === 'boolean')
        return [{ fieldName, operator: 'in', values: [String(value)] }];
      if (dataType === 'Timestamp' && isTimestamp(value))
        return [
          { fieldName, operator: '>=', values: [value] },
          { fieldName, operator: '<=', values: [value] },
        ];
      return null;
    case 'IsInList':
      if (
        dataType === 'String' &&
        Array.isArray(value) &&
        value.length > 0 &&
        value.length <= CLIENT_DATA_LIST_MAX_FILTER_VALUES
      ) {
        const values = value.filter((v) => typeof v === 'string');
        return values.length === value.length ? [{ fieldName, operator: 'in', values }] : null;
      }
      return null;
    case '>=':
    case '<=':
    case '<':
      if (isFieldNumber(field, value) || (dataType === 'Timestamp' && isTimestamp(value)))
        return [{ fieldName, operator, values: [value] }];
      return null;
    case '>': {
      if (isFieldNumber(field, value)) {
        const bound = dataType === 'Int' ? Math.floor(value) + 1 : nextUp(value);
        return Number.isFinite(bound) ? [{ fieldName, operator: '>=', values: [bound] }] : null;
      }
      return dataType === 'Timestamp' && isTimestamp(value)
        ? [{ fieldName, operator: '>=', values: [addOneMicrosecond(value)] }]
        : null;
    }
    default:
      return null;
  }
}

function isMainFilterValue(field: DataModelField | undefined, value: ConstantType): value is string | number {
  return (
    (field?.dataType === 'String' && typeof value === 'string') ||
    (field?.dataType === 'Float' && typeof value === 'number')
  );
}

function buildExploration({
  label,
  table,
  option,
  mainIndex,
  conditions,
  frozenAt,
  rowCount,
}: {
  label: string;
  table: TableModel;
  option: NavigationOption;
  mainIndex: number;
  conditions: ExplorationCondition[];
  frozenAt?: string;
  rowCount: number | null;
}): AggregateExploration | null {
  const sourceValue = conditions[mainIndex]?.value ?? null;
  if (
    !isMainFilterValue(
      table.fields.find((f) => f.name === option.filterFieldName),
      sourceValue,
    )
  )
    return null;

  const filters: ClientDataListFilter[] = [];
  for (const [index, condition] of conditions.entries()) {
    if (index === mainIndex) continue;
    const field = table.fields.find((f) => f.name === condition.fieldName);
    const translated = field ? translateFilter(field, condition) : null;
    if (!translated) return null;
    filters.push(...translated);
  }

  // The aggregate saw rows up to the decision only: cap the explorer's time axis there. Capping a
  // filtered field instead would empty windows that look forward (e.g. `expires_at > now`).
  const ordering = option.orderingFieldName;
  const frozen = frozenAt === undefined ? undefined : Temporal.Instant.from(frozenAt);
  const isEarlierBound = (f: ClientDataListFilter) =>
    f.fieldName === ordering &&
    (f.operator === '<' || f.operator === '<=') &&
    typeof f.values[0] === 'string' &&
    !!frozen &&
    Temporal.Instant.compare(Temporal.Instant.from(f.values[0]), frozen) <= 0;
  const canFreeze =
    table.fields.some((f) => f.name === ordering && f.dataType === 'Timestamp') && !filters.some(isEarlierBound);
  const allConditions = [...conditions];
  if (frozenAt && canFreeze) {
    filters.push({ fieldName: ordering, operator: '<=', values: [frozenAt] });
    allConditions.push({ fieldName: ordering, operator: '<=', value: frozenAt });
  }
  if (filters.length > CLIENT_DATA_LIST_MAX_FILTERS) return null;

  return { label, option, sourceValue, filters, conditions: allConditions, rowCount };
}

function readResolvedFilters(value: ConstantType | undefined): ExplorationCondition[] | null {
  if (!Array.isArray(value)) return null;
  const conditions: ExplorationCondition[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const { FieldName, Operator, Value } = item;
    if (typeof FieldName !== 'string' || typeof Operator !== 'string') return null;
    conditions.push({ fieldName: FieldName, operator: Operator, value: Value ?? null });
  }
  return conditions;
}

function getAggregateExploration(
  node: AggregationAstNode,
  label: string,
  evaluation: NodeEvaluation,
  dataModel: DataModel,
  decisionCreatedAt: string,
): AggregateExploration | null {
  const tableName = node.namedChildren.tableName.constant;
  const table = dataModel.find((t) => t.name === tableName);
  const filtersValue = evaluation.namedChildren['filters']?.returnValue;
  const conditions = filtersValue && !filtersValue.isOmitted ? readResolvedFilters(filtersValue.value) : null;
  if (!table || !conditions) return null;

  // `updated_at` moves on every re-ingestion: freezing on it would hide rows the aggregate counted.
  const candidates = dataModel
    .flatMap((t) => t.navigationOptions ?? [])
    .filter(
      (option) =>
        option.targetTableName === tableName &&
        option.status !== 'pending' &&
        option.orderingFieldName !== 'updated_at',
    )
    .flatMap((option) => {
      const field = table.fields.find((f) => f.name === option.filterFieldName);
      const mainIndex = conditions.findIndex(
        (c) => c.operator === '=' && c.fieldName === option.filterFieldName && isMainFilterValue(field, c.value),
      );
      return mainIndex === -1 ? [] : [{ option, mainIndex }];
    });
  const main =
    candidates.find(({ option }) => conditions.some((c) => c.fieldName === option.orderingFieldName)) ?? candidates[0];
  if (!main) return null;

  const observed = evaluation.returnValue.isOmitted ? null : evaluation.returnValue.value;
  const { aggregator, fieldName } = node.namedChildren;
  const countsRows =
    aggregator.constant === 'COUNT' || (aggregator.constant === 'COUNT_DISTINCT' && fieldName.constant === 'object_id');

  return buildExploration({
    label,
    table,
    ...main,
    conditions,
    frozenAt: decisionCreatedAt,
    rowCount: countsRows && typeof observed === 'number' ? observed : null,
  });
}

export function getRuleAggregateExploration({
  formula,
  evaluation,
  dataModel,
  decisionCreatedAt,
  aggregatorName,
}: {
  formula: AstNode;
  evaluation: NodeEvaluation;
  dataModel: DataModel;
  decisionCreatedAt: string;
  aggregatorName?: (aggregator: string) => string;
}): RuleAggregate[] {
  const aggregates: RuleAggregate[] = [];
  const resultOf = (ev: NodeEvaluation | undefined) =>
    ev && !ev.returnValue.isOmitted ? ev.returnValue.value : undefined;

  const walk = (node: AstNode, ev: NodeEvaluation | undefined, parent?: { node: AstNode; ev: NodeEvaluation }) => {
    if (!ev || ev.skipped || node.name === 'Not') return;
    if ((node.name === '=' || node.name === '≠') && ev.children.some((child) => resultOf(child) === false)) return;
    if (isAggregation(node)) {
      const label = getLabel(node, aggregatorName);
      const index = parent?.node.children.indexOf(node) ?? -1;
      const isComparisonOperand =
        !!parent &&
        Object.hasOwn(flippedComparison, parent.node.name ?? '') &&
        parent.node.children.length === 2 &&
        index !== -1;
      const otherNode = isComparisonOperand ? parent.node.children[1 - index] : undefined;
      const other = isComparisonOperand ? parent.ev.children[1 - index]?.returnValue : undefined;
      aggregates.push({
        nodeId: node.id,
        label,
        observed: ev.returnValue.isOmitted ? null : ev.returnValue.value,
        ...(isComparisonOperand && otherNode && isConstant(otherNode) && other && !other.isOmitted
          ? {
              threshold: other.value,
              comparison: index === 0 ? (parent.node.name ?? undefined) : flippedComparison[parent.node.name ?? ''],
            }
          : {}),
        exploration: getAggregateExploration(node, label, ev, dataModel, decisionCreatedAt),
      });
      return;
    }
    node.children.forEach((child, i) => {
      const childEv = ev.children[i];
      if (node.name !== 'Or' || resultOf(childEv) === true) walk(child, childEv, { node, ev });
    });
    for (const [key, child] of Object.entries(node.namedChildren)) walk(child, ev.namedChildren[key], { node, ev });
  };

  if (resultOf(evaluation) === true) walk(formula, evaluation);
  return aggregates;
}

// sosodev/duration (backend) converts calendar units to fixed hours.
const kpiSliceHours: Record<string, number> = { D: 24, W: 168, M: 730, Y: 8760 };

export function getKpiExploration({
  expression,
  timeSlice,
  objectId,
  objectType,
  dataModel,
  now,
  currentValue,
}: {
  expression: AggregationAstNode;
  timeSlice: string;
  objectId: string;
  objectType: string;
  dataModel: DataModel;
  now: Date;
  currentValue?: number;
}): AggregateExploration | null {
  const option = getCustomerKpiNavigationOption(expression, objectType, dataModel);
  const table = dataModel.find((t) => t.name === option?.targetTableName);
  const slice = /^P(\d+)([DWMY])$/.exec(timeSlice);
  const hours = slice ? Number(slice[1]) * (kpiSliceHours[slice[2] ?? ''] ?? Number.NaN) : Number.NaN;
  if (!option || !table || Number.isNaN(hours)) return null;

  const userConditions: ExplorationCondition[] = [];
  for (const filter of expression.namedChildren.filters.children.slice(3)) {
    if (!isBinaryAggregationFilter(filter)) return null;
    const { fieldName, operator, value } = filter.namedChildren;
    if (!isConstant(value) || typeof fieldName.constant !== 'string' || !operator.constant) return null;
    userConditions.push({ fieldName: fieldName.constant, operator: operator.constant, value: value.constant });
  }

  const end = now.toISOString();
  const start = new Date(now.getTime() - hours * 3_600_000).toISOString();
  return buildExploration({
    label: getLabel(expression),
    table,
    option,
    mainIndex: 0,
    conditions: [
      { fieldName: option.filterFieldName, operator: '=', value: objectId },
      { fieldName: option.orderingFieldName, operator: '>=', value: start },
      { fieldName: option.orderingFieldName, operator: '<', value: end },
      ...userConditions,
    ],
    rowCount: expression.namedChildren.aggregator.constant === 'COUNT' ? (currentValue ?? null) : null,
  });
}
