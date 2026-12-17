import type { NodeDto, NodeEvaluationDto } from 'marble-api';

type RuleFixture = { formula: NodeDto; evaluation: NodeEvaluationDto };

// Trimmed from a real local decision and its scenario iteration.
export const decisionCreatedAt = '2026-11-09T17:49:52.223156+01:00';

export const largeAmount: RuleFixture = {
  formula: {
    name: 'Or',
    children: [
      {
        name: 'And',
        children: [
          {
            name: '>',
            children: [
              { name: 'Payload', children: [{ constant: 'value' }] },
              {
                name: '*',
                children: [
                  {
                    name: 'Aggregator',
                    named_children: {
                      aggregator: { constant: 'MAX' },
                      fieldName: { constant: 'value' },
                      filters: {
                        name: 'List',
                        children: [
                          {
                            name: 'Filter',
                            named_children: {
                              fieldName: { constant: 'account_id' },
                              operator: { constant: '=' },
                              tableName: { constant: 'transactions' },
                              value: {
                                name: 'DatabaseAccess',
                                named_children: {
                                  fieldName: { constant: 'object_id' },
                                  path: { constant: ['transactions_accounts'] },
                                  tableName: { constant: 'transactions' },
                                },
                              },
                            },
                          },
                          {
                            name: 'Filter',
                            named_children: {
                              fieldName: { constant: 'payment_method' },
                              operator: { constant: '=' },
                              tableName: { constant: 'transactions' },
                              value: { constant: 'CARD' },
                            },
                          },
                          {
                            name: 'Filter',
                            named_children: {
                              fieldName: { constant: 'created_at' },
                              operator: { constant: '>=' },
                              tableName: { constant: 'transactions' },
                              value: {
                                name: 'TimeAdd',
                                named_children: {
                                  duration: { constant: 'P30D' },
                                  sign: { constant: '-' },
                                  timestampField: { name: 'Payload', children: [{ constant: 'created_at' }] },
                                },
                              },
                            },
                          },
                        ],
                      },
                      label: { constant: 'max amount of past card transaction in last 30 days' },
                      tableName: { constant: 'transactions' },
                    },
                  },
                  { constant: 0.8 },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  evaluation: {
    return_value: { value: true, is_omitted: false },
    errors: [],
    children: [
      {
        return_value: { value: true, is_omitted: false },
        errors: [],
        children: [
          {
            return_value: { value: true, is_omitted: false },
            errors: [],
            children: [
              { return_value: { value: 289, is_omitted: false }, errors: [] },
              {
                return_value: { value: 231.20000000000002, is_omitted: false },
                errors: [],
                children: [
                  {
                    return_value: { value: 289, is_omitted: false },
                    errors: [],
                    named_children: {
                      filters: {
                        return_value: {
                          value: [
                            {
                              FieldName: 'account_id',
                              Operator: '=',
                              TableName: 'transactions',
                              Value: 'db6e032f-fe4a-4d38-a6d4-41d53f56c34b',
                            },
                            { FieldName: 'payment_method', Operator: '=', TableName: 'transactions', Value: 'CARD' },
                            {
                              FieldName: 'created_at',
                              Operator: '>=',
                              TableName: 'transactions',
                              Value: '2026-10-10T16:49:52.123Z',
                            },
                          ],
                          is_omitted: false,
                        },
                        errors: [],
                      },
                    },
                  },
                  { return_value: { value: 0.8, is_omitted: false }, errors: [] },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
};

export const quickTransactions: RuleFixture = {
  formula: {
    name: 'Or',
    children: [
      {
        name: 'And',
        children: [
          {
            name: '<',
            children: [
              { constant: 5 },
              {
                name: 'Aggregator',
                named_children: {
                  aggregator: { constant: 'COUNT_DISTINCT' },
                  fieldName: { constant: 'object_id' },
                  filters: {
                    name: 'List',
                    children: [
                      {
                        name: 'Filter',
                        named_children: {
                          fieldName: { constant: 'created_at' },
                          operator: { constant: '<' },
                          tableName: { constant: 'transactions' },
                          value: {
                            name: 'TimeAdd',
                            named_children: {
                              duration: { constant: 'PT5M' },
                              sign: { constant: '-' },
                              timestampField: { name: 'Payload', children: [{ constant: 'created_at' }] },
                            },
                          },
                        },
                      },
                    ],
                  },
                  label: { constant: 'Nb of transactions within the last 5 minutes' },
                  tableName: { constant: 'transactions' },
                },
              },
            ],
          },
          {
            name: '<',
            children: [
              { constant: 10000 },
              {
                name: 'Aggregator',
                named_children: {
                  aggregator: { constant: 'SUM' },
                  fieldName: { constant: 'value' },
                  filters: {
                    name: 'List',
                    children: [
                      {
                        name: 'Filter',
                        named_children: {
                          fieldName: { constant: 'created_at' },
                          operator: { constant: '<' },
                          tableName: { constant: 'transactions' },
                          value: {
                            name: 'TimeAdd',
                            named_children: {
                              duration: { constant: 'PT5M' },
                              sign: { constant: '-' },
                              timestampField: { name: 'Payload', children: [{ constant: 'transaction_at' }] },
                            },
                          },
                        },
                      },
                    ],
                  },
                  label: { constant: 'Sum of transaction value created within 5 minutes' },
                  tableName: { constant: 'transactions' },
                },
              },
            ],
          },
        ],
      },
    ],
  },
  evaluation: {
    return_value: { value: true, is_omitted: false },
    errors: [],
    children: [
      {
        return_value: { value: true, is_omitted: false },
        errors: [],
        children: [
          {
            return_value: { value: true, is_omitted: false },
            errors: [],
            children: [
              { return_value: { value: 5, is_omitted: false }, errors: [] },
              {
                return_value: { value: 49398, is_omitted: false },
                errors: [],
                named_children: {
                  filters: {
                    return_value: {
                      value: [
                        {
                          FieldName: 'created_at',
                          Operator: '<',
                          TableName: 'transactions',
                          Value: '2026-11-09T16:44:52.123Z',
                        },
                      ],
                      is_omitted: false,
                    },
                    errors: [],
                  },
                },
              },
            ],
          },
          {
            return_value: { value: true, is_omitted: false },
            errors: [],
            children: [
              { return_value: { value: 10000, is_omitted: false }, errors: [] },
              {
                return_value: { value: 128330410.06000061, is_omitted: false },
                errors: [],
                named_children: {
                  filters: {
                    return_value: {
                      value: [
                        {
                          FieldName: 'created_at',
                          Operator: '<',
                          TableName: 'transactions',
                          Value: '2026-11-09T16:44:52.123Z',
                        },
                      ],
                      is_omitted: false,
                    },
                    errors: [],
                  },
                },
              },
            ],
          },
        ],
      },
    ],
  },
};
