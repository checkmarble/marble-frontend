import { SAR_SEARCHABLE_CODE_LIST_MIN, type SarCodeList, type SarSchemaField } from '@app-builder/models/sar-schema';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn, Input, MenuCommand, Radio } from 'ui-design-system';
import { Icon } from 'ui-icons';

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
  if (field.codeList) {
    return (
      <SarSelect
        id={id}
        label={ariaLabel ?? field.label}
        value={value}
        invalid={invalid}
        disabled={disabled}
        size={size}
        searchable={field.codeList.codes.length >= SAR_SEARCHABLE_CODE_LIST_MIN}
        onChange={onChange}
        options={codeOptions(field.codeList, (label) => t('sar:field.unknown', { label }))}
      />
    );
  }
  if (field.type === 'ref' && refOptions) {
    return (
      <SarSelect
        id={id}
        label={ariaLabel ?? field.label}
        value={value}
        invalid={invalid}
        disabled={disabled}
        size={size}
        placeholder={t('sar:field.select_reference')}
        searchable={refOptions.length >= SAR_SEARCHABLE_CODE_LIST_MIN}
        onChange={onChange}
        options={refOptions.map((o) => ({ code: o.value, label: o.label }))}
      />
    );
  }
  if (field.type === 'boolean') {
    return (
      <Radio.Root
        id={id}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        aria-label={ariaLabel ?? field.label}
        aria-invalid={invalid}
        className={cn(size === 'medium' ? 'h-8' : 'h-10', 'flex-row items-center gap-md')}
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
      size={size}
      aria-label={ariaLabel}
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

type SarSelectOption = { code: string; label: string; separated?: boolean };

/** "CODE · Label", the Unknown code last and set apart. */
function codeOptions(codeList: SarCodeList, unknownLabel: (label: string) => string): SarSelectOption[] {
  const { unknown } = codeList;
  return [
    ...codeList.codes.map((c) => ({ code: c.code, label: `${c.code} · ${c.label}` })),
    ...(unknown
      ? [{ code: unknown.code, label: `${unknown.code} · ${unknownLabel(unknown.label)}`, separated: true }]
      : []),
  ];
}

type SarSelectProps = {
  id: string;
  label: string;
  value: string;
  invalid: boolean;
  disabled: boolean;
  size: 'medium' | 'large';
  searchable: boolean;
  placeholder?: string;
  options: SarSelectOption[];
  onChange: (value: string) => void;
};

function SarSelect({
  id,
  label,
  value,
  invalid,
  disabled,
  size,
  searchable,
  placeholder,
  options,
  onChange,
}: SarSelectProps) {
  const { t } = useTranslation(['sar']);
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.code === value);

  return (
    <MenuCommand.Menu open={open} onOpenChange={setOpen}>
      <MenuCommand.Trigger>
        <MenuCommand.SelectButton
          id={id}
          aria-label={label}
          disabled={disabled}
          size={size}
          hasError={invalid}
          className={cn('w-full', invalid && 'border-red-primary')}
        >
          {selected ? (
            <span className="truncate">{selected.label}</span>
          ) : value ? (
            <span>{value}</span>
          ) : (
            <span className="text-grey-placeholder">{placeholder ?? t('sar:field.select_placeholder')}</span>
          )}
        </MenuCommand.SelectButton>
      </MenuCommand.Trigger>
      <MenuCommand.Content align="start" sideOffset={4} sameWidth className="z-50">
        {searchable ? <MenuCommand.Combobox placeholder={t('sar:field.search_placeholder')} /> : null}
        <MenuCommand.List>
          {options.map((o) => (
            <SelectOption key={o.code} option={o} selected={o.code === value} onSelect={() => onChange(o.code)} />
          ))}
        </MenuCommand.List>
      </MenuCommand.Content>
    </MenuCommand.Menu>
  );
}

function SelectOption({
  option,
  selected,
  multiple = false,
  onSelect,
}: {
  option: SarSelectOption;
  selected: boolean;
  multiple?: boolean;
  onSelect: () => void;
}) {
  return (
    <>
      {option.separated ? <MenuCommand.Separator /> : null}
      <MenuCommand.Item value={option.label} onSelect={onSelect}>
        {multiple ? (
          <span
            aria-hidden
            className={cn(
              'border-purple-primary flex size-4 shrink-0 items-center justify-center rounded-xs border',
              selected && 'bg-purple-primary text-grey-white',
            )}
          >
            {selected ? <Icon icon="tick" className="size-3" /> : null}
          </span>
        ) : null}
        <span className="flex-1">{option.label}</span>
        {selected && !multiple ? <Icon icon="tick" className="text-purple-primary size-5 shrink-0" /> : null}
      </MenuCommand.Item>
    </>
  );
}

type SarMultiCodeInputProps = {
  id: string;
  field: SarSchemaField;
  codeList: SarCodeList;
  values: string[];
  invalid: boolean;
  disabled: boolean;
  onAdd: (code: string) => void;
  onRemove: (code: string) => void;
};

/** The values of a repeatable code field as chips, toggled from a list of checkable codes. */
export function SarMultiCodeInput({
  id,
  field,
  codeList,
  values,
  invalid,
  disabled,
  onAdd,
  onRemove,
}: SarMultiCodeInputProps) {
  const { t } = useTranslation(['sar']);
  const [open, setOpen] = useState(false);
  const options = codeOptions(codeList, (label) => t('sar:field.unknown', { label }));
  const full = field.maxItems !== null && values.length >= field.maxItems;

  return (
    <MenuCommand.Menu open={open} onOpenChange={setOpen} persistOnSelect>
      <MenuCommand.Anchor asChild>
        <div
          className={cn(
            'border-grey-border bg-surface-card flex min-h-10 items-center gap-xs rounded-md border px-sm py-xs',
            invalid && 'border-red-primary',
            disabled && 'bg-grey-background-light',
          )}
        >
          <ul aria-label={field.label} className="flex flex-1 flex-wrap gap-xs">
            {values.length === 0 ? (
              <li className="text-s text-grey-placeholder">{t('sar:field.select_values_placeholder')}</li>
            ) : null}
            {values.map((code) => (
              <li
                key={code}
                className="border-purple-primary text-purple-primary flex h-6 items-center gap-xs rounded-full border px-sm text-xs"
              >
                {code}
                {!disabled ? (
                  <button
                    type="button"
                    aria-label={t('sar:field.remove_value', { value: code })}
                    onClick={() => onRemove(code)}
                  >
                    <Icon icon="cross" className="size-3" />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          <MenuCommand.Trigger>
            <button
              id={id}
              type="button"
              aria-label={field.label}
              disabled={disabled}
              className="text-grey-primary disabled:text-grey-disabled"
            >
              <Icon icon="caret-down" className="size-5" />
            </button>
          </MenuCommand.Trigger>
        </div>
      </MenuCommand.Anchor>
      <MenuCommand.Content align="start" sideOffset={4} sameWidth className="z-50">
        {codeList.codes.length >= SAR_SEARCHABLE_CODE_LIST_MIN ? (
          <MenuCommand.Combobox placeholder={t('sar:field.search_placeholder')} />
        ) : null}
        <MenuCommand.List>
          {options.map((o) => {
            const selected = values.includes(o.code);
            return (
              <SelectOption
                key={o.code}
                option={o}
                selected={selected}
                multiple
                onSelect={() => {
                  if (selected) onRemove(o.code);
                  else if (!full) onAdd(o.code);
                }}
              />
            );
          })}
        </MenuCommand.List>
      </MenuCommand.Content>
    </MenuCommand.Menu>
  );
}
