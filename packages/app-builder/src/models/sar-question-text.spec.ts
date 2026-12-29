import { describe, expect, it } from 'vitest';
import { adaptSar, type Sar } from './sar';
import { draftDto, specDto } from './sar-fixtures';
import { sarQuestionPlainText } from './sar-question-text';
import { adaptSarSchema } from './sar-schema';

const schema = adaptSarSchema(specDto);
const sar: Sar = { ...adaptSar(draftDto), values: {} };
const read = (text: string, from: Sar = sar) => sarQuestionPlainText(schema, from, text);

describe('sarQuestionPlainText', () => {
  it('names an item by all its sources, one of them, or a bare id', () => {
    expect(
      read('Who sent transactions/tx-1001+accounts/acc-7, transactions/tx-1002+accounts/acc-7? See tx-1003.'),
    ).toBe('Who sent Transactions retenues 1, Transactions retenues 2? See Transactions retenues 3.');
    expect(read('Is clients/cl-42 the owner of accounts/acc-7?')).toBe(
      'Is Personne physique 1 the owner of Reference Financiere Iban 1?',
    );
  });

  it('keeps the id of an object the Draft has no item for, shortening UUIDs', () => {
    const uuid = '3f2a7c10-5b1d-4e8f-9a62-0d4b7e219c01';
    expect(read(`transactions/${uuid} and ${uuid}.`)).toBe('transactions/3f2a…9c01 and 3f2a…9c01.');
    expect(read('transactions/tx-9999 was left out')).toBe('transactions/tx-9999 was left out');
    const removed = { ...sar, items: { ...sar.items, 'work.transactions': ['transactions-2'] } };
    expect(read('transactions/tx-1001 or transactions/tx-1002', removed)).toBe(
      'transactions/tx-1001 or Transactions retenues 1',
    );
  });

  it('keeps the id of an object several items come from, unless another source tells them apart', () => {
    const shared: Sar = {
      ...sar,
      itemSources: {
        ...sar.itemSources,
        'work.transactions[transactions-2]': [
          { table: 'transactions', objectId: 'tx-1001' },
          { table: 'accounts', objectId: 'acc-8' },
        ],
      },
    };
    expect(read('tx-1001', shared)).toBe('tx-1001');
    expect(read('transactions/tx-1001+accounts/acc-8', shared)).toBe('Transactions retenues 2');
  });

  it('keeps a bare id that may be a plain number or an object of another table', () => {
    const vague = (objectId: string): Sar => ({
      ...sar,
      itemSources: {
        ...sar.itemSources,
        'work.transactions[transactions-2]': [
          { table: 'transactions', objectId },
          { table: 'accounts', objectId },
        ],
      },
    });
    expect(read('In 2026, was transactions/2026 declared?', vague('2026'))).toBe(
      'In 2026, was Transactions retenues 2 declared?',
    );
    expect(read('shared-1 or transactions/shared-1', vague('shared-1'))).toBe('shared-1 or Transactions retenues 2');
  });
});
