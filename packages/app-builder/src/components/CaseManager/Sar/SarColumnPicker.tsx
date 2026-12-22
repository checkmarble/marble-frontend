import { type DataModelField } from '@app-builder/models/data-model';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Checkbox, Popover, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';

type SarColumnPickerProps = {
  fields: readonly DataModelField[];
  hiddenFieldNames: ReadonlySet<string>;
  onToggleField: (fieldName: string) => void;
  onReset: () => void;
};

export function SarColumnPicker({ fields, hiddenFieldNames, onToggleField, onReset }: SarColumnPickerProps) {
  const { t } = useTranslation(['sar']);
  const [open, setOpen] = useState(false);

  if (fields.length === 0) return null;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button variant="secondary" appearance="link" size="small">
          <Icon icon="column" className="size-4" aria-hidden />
          {t('sar:inputs.table.columns')}
        </Button>
      </Popover.Trigger>
      <Popover.Content align="end" sideOffset={8} className="flex max-h-96 w-72 flex-col gap-sm overflow-y-auto p-sm">
        <div className="flex items-center justify-between gap-xs">
          <Typo variant="subtitle2">{t('sar:inputs.table.columns')}</Typo>
          {hiddenFieldNames.size > 0 ? (
            <Button variant="primary" appearance="link" size="small" onClick={onReset}>
              {t('sar:inputs.table.reset_columns')}
            </Button>
          ) : null}
        </div>
        <ul className="flex flex-col gap-2xs">
          {fields.map((field) => (
            <li key={field.name}>
              <label className="flex cursor-pointer items-center gap-xs rounded px-1 py-0.5 hover:bg-grey-background-light">
                <Checkbox
                  checked={!hiddenFieldNames.has(field.name)}
                  aria-label={field.name}
                  onCheckedChange={() => onToggleField(field.name)}
                />
                <span className="truncate text-xs font-medium text-grey-primary">{field.name}</span>
              </label>
            </li>
          ))}
        </ul>
      </Popover.Content>
    </Popover.Root>
  );
}
