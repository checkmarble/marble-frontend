import { SAR_SEARCHABLE_CODE_LIST_MIN, type SarCodeList, type SarSchemaField } from '@app-builder/models/sar-schema';
import { useTranslation } from 'react-i18next';
import { cn, Input, Radio, type SelectOption, SelectV2 } from 'ui-design-system';

type SarRefOption = { value: string; label: string };

type SarFieldInputProps = {
  id: string;
  field: SarSchemaField;
  value: string;
  invalid: boolean;
  disabled?: boolean;
  size?: 'medium' | 'large';
  ariaLabel?: string;
  placeholder?: string;
  refOptions?: SarRefOption[];
  onChange: (value: string) => void;
  onCommit?: () => void;
};

/** Edits one value of a format field; a code list stores the exact code. */
export function SarFieldInput({
  id,
  field,
  value,
  invalid,
  disabled = false,
  size = 'large',
  ariaLabel,
  placeholder,
  refOptions,
  onChange,
  onCommit,
}: SarFieldInputProps) {
  const { t } = useTranslation(['sar']);
  const accessibleLabel = ariaLabel ?? field.label;

  if (field.codeList) {
    const options = withFallbackOptions(
      codeOptions(field.codeList, (label) => t('sar:field.unknown', { label })),
      value ? [value] : [],
    );
    return (
      <SelectV2
        id={id}
        data-test="sar-field-input"
        aria-label={accessibleLabel}
        value={value}
        hasError={invalid}
        disabled={disabled}
        size={size}
        placeholder={placeholder ?? t('sar:field.select_placeholder')}
        searchable={field.codeList.codes.length >= SAR_SEARCHABLE_CODE_LIST_MIN}
        searchPlaceholder={t('sar:field.search_placeholder')}
        className="w-full"
        onChange={onChange}
        options={options}
      />
    );
  }
  if (field.type === 'ref' && refOptions) {
    const options = withFallbackOptions(
      refOptions.map((o) => ({ value: o.value, label: o.label, rowValue: o.label })),
      value ? [value] : [],
    );
    return (
      <SelectV2
        id={id}
        data-test="sar-field-input"
        aria-label={accessibleLabel}
        value={value}
        hasError={invalid}
        disabled={disabled}
        size={size}
        placeholder={t('sar:field.select_reference')}
        searchable={refOptions.length >= SAR_SEARCHABLE_CODE_LIST_MIN}
        searchPlaceholder={t('sar:field.search_placeholder')}
        className="w-full"
        onChange={onChange}
        options={options}
      />
    );
  }
  if (field.type === 'boolean') {
    return (
      <Radio.Root
        id={id}
        data-test="sar-field-input"
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        aria-label={accessibleLabel}
        aria-invalid={invalid}
        className={cn(size === 'medium' ? 'min-h-8' : 'min-h-10', 'flex-row flex-wrap items-center gap-md')}
      >
        <Radio.Item value="true" className="gap-sm">
          {t('sar:field.yes')}
        </Radio.Item>
        <Radio.Item value="false" className="gap-sm">
          {t('sar:field.no')}
        </Radio.Item>
      </Radio.Root>
    );
  }
  return (
    <Input
      id={id}
      data-test="sar-field-input"
      size={size}
      aria-label={accessibleLabel}
      inputMode={field.type === 'decimal' || field.type === 'integer' ? 'decimal' : undefined}
      value={value}
      disabled={disabled}
      placeholder={field.type === 'date' ? 'YYYY-MM-DD' : placeholder}
      maxLength={field.maxLength ?? undefined}
      aria-invalid={invalid || undefined}
      borderColor={invalid ? 'redfigma-47' : 'greyfigma-90'}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onCommit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onCommit?.();
      }}
    />
  );
}

/** "CODE · Label", the Unknown code last and set apart. */
function codeOptions(codeList: SarCodeList, unknownLabel: (label: string) => string): SelectOption<string>[] {
  const { unknown } = codeList;
  return [
    ...codeList.codes.map((c) => {
      const label = c.code.localeCompare(c.label) === 0 ? c.label : `${c.code} · ${c.label}`;
      return { value: c.code, label, rowValue: label };
    }),
    ...(unknown
      ? (() => {
          const label = `${unknown.code} · ${unknownLabel(unknown.label)}`;
          return [{ value: unknown.code, label, rowValue: label, separated: true }];
        })()
      : []),
  ];
}

function withFallbackOptions(options: SelectOption<string>[], values: string[]): SelectOption<string>[] {
  const missing = values.filter((v) => v !== '' && !options.some((o) => o.value === v));
  if (missing.length === 0) return options;
  return [...options, ...missing.map((v) => ({ value: v, label: v, rowValue: v }))];
}

type SarMultiCodeInputProps = {
  id: string;
  field: SarSchemaField;
  codeList: SarCodeList;
  values: string[];
  invalid: boolean;
  disabled: boolean;
  size?: 'small' | 'medium' | 'large';
  ariaLabel?: string;
  onAdd: (code: string) => void;
  onRemove: (code: string) => void;
};

/** The values of a repeatable code field as tags, toggled from a design-system multi-select. */
export function SarMultiCodeInput({
  id,
  field,
  codeList,
  values,
  invalid,
  disabled,
  size = 'medium',
  ariaLabel,
  onAdd,
  onRemove,
}: SarMultiCodeInputProps) {
  const { t } = useTranslation(['sar']);
  const full = field.maxItems !== null && values.length >= field.maxItems;
  const options = withFallbackOptions(
    codeOptions(codeList, (label) => t('sar:field.unknown', { label })),
    values,
  ).map((option) => ({
    ...option,
    disabled: full && !values.includes(option.value),
  }));

  return (
    <SelectV2<string>
      multiple
      id={id}
      data-test="sar-field-input"
      size={size}
      aria-label={ariaLabel ?? field.label}
      value={values}
      hasError={invalid}
      disabled={disabled}
      placeholder={t('sar:field.select_values_placeholder')}
      searchable={codeList.codes.length >= SAR_SEARCHABLE_CODE_LIST_MIN}
      searchPlaceholder={t('sar:field.search_placeholder')}
      displayedValue={(option) => option.value}
      className="w-full"
      options={options}
      onChange={(next) => {
        for (const added of next) {
          if (!values.includes(added)) onAdd(added);
        }
        for (const removed of values) {
          if (!next.includes(removed)) onRemove(removed);
        }
      }}
    />
  );
}
