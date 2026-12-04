import { SAR_RADIO_CODE_LIST_MAX, type SarCodeList, type SarSchemaField } from '@app-builder/models/sar-schema';
import { useTranslation } from 'react-i18next';
import { cn, Input, Radio, SelectV2, Switch } from 'ui-design-system';

type SarFieldInputProps = {
  id: string;
  field: SarSchemaField;
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
};

/** Edits one value of a format field; a code list stores the exact code. */
export function SarFieldInput({ id, field, value, invalid, onChange }: SarFieldInputProps) {
  if (field.codeList) {
    return (
      <SarCodeListInput
        id={id}
        label={field.label}
        codeList={field.codeList}
        value={value}
        invalid={invalid}
        onChange={onChange}
      />
    );
  }
  if (field.type === 'boolean') {
    const checked = value === 'true';
    return (
      <div className="flex items-center gap-sm">
        <Switch
          id={id}
          checked={checked}
          aria-invalid={invalid || undefined}
          className={cn(invalid && 'ring-1 ring-red-primary')}
          onCheckedChange={(next) => onChange(next ? 'true' : 'false')}
        />
        <span className="text-s">{checked ? 'true' : 'false'}</span>
      </div>
    );
  }
  return (
    <Input
      id={id}
      type={field.type === 'date' ? 'date' : 'text'}
      inputMode={field.type === 'decimal' || field.type === 'integer' ? 'decimal' : undefined}
      value={value}
      maxLength={field.maxLength ?? undefined}
      borderColor={invalid ? 'redfigma-47' : 'greyfigma-90'}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function codeOptionLabel({ code, label }: { code: string; label: string }) {
  return (
    <span className="flex items-baseline gap-sm">
      <span>{label}</span>
      <span className="text-xs text-grey-secondary">{code}</span>
    </span>
  );
}

function SarCodeListInput({
  id,
  label,
  codeList,
  value,
  invalid,
  onChange,
}: {
  id: string;
  label: string;
  codeList: SarCodeList;
  value: string;
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation(['sar']);
  const codes = codeList.unknown ? [...codeList.codes, codeList.unknown] : codeList.codes;

  if (codeList.codes.length > SAR_RADIO_CODE_LIST_MAX) {
    return (
      <SelectV2
        aria-label={label}
        value={value}
        className={cn(invalid && 'border-red-primary')}
        onChange={onChange}
        placeholder={t('sar:field.select_placeholder')}
        options={codes.map((c) => ({ value: c.code, rowValue: `${c.label} ${c.code}`, label: codeOptionLabel(c) }))}
      />
    );
  }
  return (
    <Radio.Root
      id={id}
      value={value}
      onValueChange={onChange}
      aria-invalid={invalid}
      className={cn('flex flex-col gap-xs', invalid && 'rounded-sm p-xs ring-1 ring-red-primary')}
    >
      {codes.map((c) => (
        <Radio.Item key={c.code} value={c.code} className="gap-sm">
          {codeOptionLabel(c)}
        </Radio.Item>
      ))}
    </Radio.Root>
  );
}
