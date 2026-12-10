import { getCustomerKpiAggregation } from '@app-builder/components/CustomerKpis/customer-kpis-ast';
import type { DataModelDto, FieldDto, NavigationOptionDto, NodeDto, NodeEvaluationDto } from 'marble-api';
import { describe, expect, it } from 'vitest';
import * as fixture from './__fixtures__/aggregate-exploration-decision';
import { getKpiExploration, getRuleAggregateExploration } from './aggregate-exploration';
import { adaptAstNode } from './astNode/ast-node';
import { adaptDataModel } from './data-model';
import { adaptNodeEvaluation } from './node-evaluation';

const fields = (tableId: string, types: Record<string, FieldDto['data_type']>) =>
  Object.fromEntries(
    Object.entries(types).map(([name, data_type]) => [
      name,
      {
        id: `${tableId}.${name}`,
        table_id: tableId,
        name,
        data_type,
        description: '',
        is_enum: false,
        nullable: true,
        unicity_constraint: 'no_unicity_constraint',
      } satisfies FieldDto,
    ]),
  );

const navigationOption = (source: string, filterFieldName: string, orderingFieldName: string): NavigationOptionDto => ({
  source_table_name: source,
  source_table_id: source,
  source_field_name: 'object_id',
  source_field_id: `${source}.object_id`,
  target_table_name: 'transactions',
  target_table_id: 'transactions',
  filter_field_name: filterFieldName,
  filter_field_id: `transactions.${filterFieldName}`,
  ordering_field_name: orderingFieldName,
  ordering_field_id: `transactions.${orderingFieldName}`,
  status: 'valid',
});

// Trimmed from the local data model; `installments` is added to cover Int filters.
const dataModelDto: DataModelDto = {
  tables: {
    accounts: {
      id: 'accounts',
      name: 'accounts',
      description: '',
      fields: fields('accounts', { object_id: 'String' }),
      navigation_options: [
        navigationOption('accounts', 'account_id', 'updated_at'),
        navigationOption('accounts', 'account_id', 'transaction_at'),
      ],
    },
    companies: {
      id: 'companies',
      name: 'companies',
      description: '',
      fields: fields('companies', { object_id: 'String' }),
      navigation_options: [navigationOption('companies', 'company_id', 'transaction_at')],
    },
    transactions: {
      id: 'transactions',
      name: 'transactions',
      description: '',
      fields: fields('transactions', {
        object_id: 'String',
        account_id: 'String',
        company_id: 'String',
        payment_method: 'String',
        card_is_3ds: 'Bool',
        value: 'Float',
        installments: 'Int',
        created_at: 'Timestamp',
        updated_at: 'Timestamp',
        transaction_at: 'Timestamp',
      }),
    },
  },
};
const dataModel = adaptDataModel(dataModelDto);

const ruleAggregates = (rule: { formula: NodeDto; evaluation: NodeEvaluationDto }) =>
  getRuleAggregateExploration({
    formula: adaptAstNode(rule.formula),
    evaluation: adaptNodeEvaluation(rule.evaluation),
    dataModel,
    decisionCreatedAt: fixture.decisionCreatedAt,
  });

const filterDto = (fieldName: string, operator: string, value: NodeDto): NodeDto => ({
  name: 'Filter',
  named_children: {
    tableName: { constant: 'transactions' },
    fieldName: { constant: fieldName },
    operator: { constant: operator },
    value,
  },
});

const kpiExploration = (aggregator: string, timeSlice: string, userFilters: NodeDto[] = []) =>
  getKpiExploration({
    expression: getCustomerKpiAggregation({
      id: 'kpi',
      name: 'kpi',
      type: 'period',
      time_slice: timeSlice,
      expression: {
        name: 'Aggregator',
        named_children: {
          aggregator: { constant: aggregator },
          tableName: { constant: 'transactions' },
          fieldName: { constant: 'object_id' },
          label: { constant: 'Card payments' },
          filters: {
            name: 'List',
            children: [
              filterDto('account_id', '=', { name: 'Payload', children: [{ constant: 'customer_id' }] }),
              filterDto('transaction_at', '>=', { name: 'Payload', children: [{ constant: 'start_time' }] }),
              filterDto('transaction_at', '<', { name: 'Payload', children: [{ constant: 'end_time' }] }),
              ...userFilters,
            ],
          },
        },
      },
    }),
    timeSlice,
    objectId: 'acc_1',
    objectType: 'accounts',
    dataModel,
    now: new Date('2026-12-01T00:00:00.000Z'),
    currentValue: 7,
  });

describe('getRuleAggregateExploration', () => {
  it('maps the real "Large amount" aggregate to the account transactions', () => {
    expect(ruleAggregates(fixture.largeAmount)).toEqual([
      {
        label: 'max amount of past card transaction in last 30 days',
        observed: 289,
        exploration: {
          label: 'max amount of past card transaction in last 30 days',
          option: expect.objectContaining({
            id: 'accounts.object_id|transactions|transactions.account_id|transactions.updated_at',
          }),
          sourceValue: 'db6e032f-fe4a-4d38-a6d4-41d53f56c34b',
          filters: [
            { fieldName: 'payment_method', operator: 'in', values: ['CARD'] },
            { fieldName: 'created_at', operator: '>=', values: ['2026-10-10T16:49:52.123Z'] },
            { fieldName: 'updated_at', operator: '<=', values: ['2026-11-09T17:49:52.223156+01:00'] },
          ],
          conditions: [
            { fieldName: 'account_id', operator: '=', value: 'db6e032f-fe4a-4d38-a6d4-41d53f56c34b' },
            { fieldName: 'payment_method', operator: '=', value: 'CARD' },
            { fieldName: 'created_at', operator: '>=', value: '2026-10-10T16:49:52.123Z' },
            { fieldName: 'updated_at', operator: '<=', value: '2026-11-09T17:49:52.223156+01:00' },
          ],
          rowCount: null,
        },
      },
    ]);
  });

  it('keeps values but no exploration for the unfiltered "Quick transactions" aggregates', () => {
    expect(ruleAggregates(fixture.quickTransactions)).toEqual([
      expect.objectContaining({ observed: 49398, threshold: 5, comparison: '>', exploration: null }),
      expect.objectContaining({ observed: 128330410.06000061, threshold: 10000, comparison: '>', exploration: null }),
    ]);
  });
});

describe('getKpiExploration', () => {
  it.each([
    ['payment_method', '=', 'CARD', [{ operator: 'in', values: ['CARD'] }]],
    ['installments', '=', 3, [{ operator: 'in', values: [3] }]],
    ['installments', '=', 3.5, null],
    ['value', '=', 1.5, [{ operator: 'in', values: [1.5] }]],
    ['card_is_3ds', '=', true, [{ operator: 'in', values: ['true'] }]],
    [
      'transaction_at',
      '=',
      '2026-11-01T00:00:00Z',
      [
        { operator: '>=', values: ['2026-11-01T00:00:00Z'] },
        { operator: '<=', values: ['2026-11-01T00:00:00Z'] },
      ],
    ],
    ['payment_method', 'IsInList', ['CARD', 'SEPA'], [{ operator: 'in', values: ['CARD', 'SEPA'] }]],
    ['value', '<=', 10, [{ operator: '<=', values: [10] }]],
    ['installments', '>', 3, [{ operator: '>=', values: [4] }]],
    ['value', '>', 1, [{ operator: '>=', values: [1.0000000000000002] }]],
    ['value', '>', -1, [{ operator: '>=', values: [-0.9999999999999999] }]],
    [
      'transaction_at',
      '>',
      '2026-11-01T01:00:00.999999+01:00',
      [{ operator: '>=', values: ['2026-11-01T00:00:01.000000Z'] }],
    ],
    ['transaction_at', '>', '2026-11-01T00:00:00.123Z', [{ operator: '>=', values: ['2026-11-01T00:00:00.123001Z'] }]],
    ['payment_method', '!=', 'CARD', null],
    ['payment_method', 'StringStartsWith', 'CA', null],
    ['payment_method', '>', 'CARD', null],
    ['unknown_field', '=', 'x', null],
  ])('translates %s %s %j', (fieldName, operator, value, expected) => {
    const exploration = kpiExploration('SUM', 'P1M', [filterDto(fieldName, operator, { constant: value })]);
    expect(exploration && exploration.filters.slice(2)).toEqual(expected && expected.map((f) => ({ fieldName, ...f })));
  });

  it('opens the KPI window on the customer with backend duration semantics', () => {
    expect(kpiExploration('COUNT', 'P1M')).toMatchObject({
      sourceValue: 'acc_1',
      option: { orderingFieldName: 'transaction_at' },
      filters: [
        { fieldName: 'transaction_at', operator: '>=', values: ['2026-10-31T14:00:00.000Z'] },
        { fieldName: 'transaction_at', operator: '<', values: ['2026-12-01T00:00:00.000Z'] },
      ],
      rowCount: 7,
    });
    expect(kpiExploration('COUNT', 'P1Y')?.filters[0]?.values).toEqual(['2025-12-01T00:00:00.000Z']);
    expect(kpiExploration('COUNT', 'PT5M')).toBeNull();
  });
});
