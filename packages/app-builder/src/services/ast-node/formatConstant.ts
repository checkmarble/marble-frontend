import { type ConstantType } from '@app-builder/models';
import { getOperatorName } from '@app-builder/models/get-operator-name';
import { formatDateTimeWithoutPresets, formatNumber, useFormatLanguage } from '@app-builder/utils/format';
import { dateTimeDataTypeSchema } from '@app-builder/utils/schema/dataTypeSchema';
import { type TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import * as R from 'remeda';

export function formatConstant(
  constant: ConstantType,
  context: {
    t: TFunction<['common', 'scenarios'], undefined>;
    language: string;
  },
): string {
  if (R.isNullish(constant)) return 'NULL';

  if (R.isArray(constant)) {
    return `[${constant.map((constant) => formatConstant(constant, context)).join(', ')}]`;
  }

  if (R.isString(constant)) {
    const parsedConstant = dateTimeDataTypeSchema.safeParse(constant);
    if (parsedConstant.success) {
      return formatDateTimeWithoutPresets(parsedConstant.data, {
        language: context.language,
        dateStyle: 'short',
        timeStyle: 'short',
      });
    }

    return `"${constant.toString()}"`;
  }

  if (R.isNumber(constant)) {
    return formatNumber(constant, {
      language: context.language,
      maximumFractionDigits: 2,
    });
  }

  if (R.isBoolean(constant)) {
    return context.t(`common:${constant}`);
  }

  // Handle other cases when needed
  return JSON.stringify(R.mapValues(constant, (constant) => formatConstant(constant, context)));
}

/** `formatConstant` and `getOperatorName` bound to the current translations and language. */
export function useFormatConstant() {
  const { t } = useTranslation(['common', 'scenarios']);
  const language = useFormatLanguage();
  return {
    formatValue: (value: ConstantType) => formatConstant(value, { t, language }),
    operatorName: (operator: string, isAggregationFilter?: boolean) =>
      getOperatorName(t, operator, isAggregationFilter),
  };
}
