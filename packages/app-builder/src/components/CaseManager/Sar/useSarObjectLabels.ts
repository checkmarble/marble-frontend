import { type DataModel } from '@app-builder/models/data-model';
import { type SarObjectRef, sarObjectKey } from '@app-builder/models/sar';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as R from 'remeda';

export type SarObjectLabels = ReturnType<typeof useSarObjectLabels>;

/** Numbers each object within its table when it is first seen, so selecting or adding one never renumbers the others. */
export function useSarObjectLabels(dataModel: DataModel, known: SarObjectRef[]) {
  const { t } = useTranslation(['sar']);
  const [seen, setSeen] = useState<SarObjectRef[]>([]);
  const objects = R.uniqueBy([...seen, ...known], sarObjectKey);
  if (objects.length > seen.length) setSeen(objects);

  const idsByTable = new Map<string, string[]>();
  const numbers = new Map<string, number>();
  for (const object of objects) {
    const ids = idsByTable.get(object.table) ?? [];
    ids.push(object.objectId);
    idsByTable.set(object.table, ids);
    numbers.set(sarObjectKey(object), ids.length);
  }
  const tableLabels = new Map(dataModel.map(({ name, alias }) => [name, alias || name]));

  return {
    idsOf: (table: string) => idsByTable.get(table) ?? [],
    numberOf: (object: SarObjectRef) => numbers.get(sarObjectKey(object)),
    labelOf: (object: SarObjectRef, number = numbers.get(sarObjectKey(object))) =>
      t('sar:inputs.object_number', { table: tableLabels.get(object.table) ?? object.table, number }),
    keepNumbers: (added: SarObjectRef[]) => setSeen((current) => R.uniqueBy([...current, ...added], sarObjectKey)),
  };
}
