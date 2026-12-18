import { type DataModelField } from '@app-builder/models/data-model';
import { type SarFieldTarget } from '@app-builder/models/sar';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Checkbox, Popover, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';

export type SarFieldGroup = {
  key: 'required' | 'optional' | 'context';
  fields: DataModelField[];
};

const groupLabelKeys = {
  required: 'sar:inputs.table.required',
  optional: 'sar:inputs.table.optional',
  context: 'sar:inputs.table.context',
} as const;

type SarColumnPickerProps = {
  groups: ReadonlyArray<SarFieldGroup>;
  mappings: Record<string, SarFieldTarget>;
  visibleFieldNames: ReadonlySet<string>;
  hasCustomVisibility: boolean;
  onToggleField: (fieldName: string) => void;
  onToggleContextGroup: (show: boolean) => void;
  onReset: () => void;
};

export function SarColumnPicker({
  groups,
  mappings,
  visibleFieldNames,
  hasCustomVisibility,
  onToggleField,
  onToggleContextGroup,
  onReset,
}: SarColumnPickerProps) {
  const { t } = useTranslation(['sar']);
  const [open, setOpen] = useState(false);

  const pickableGroups = groups
    .map((group) => ({
      key: group.key,
      fields: group.fields.filter((field) => field.name !== 'object_id'),
    }))
    .filter((group) => group.fields.length > 0);

  if (pickableGroups.length === 0) return null;

  const contextFields = pickableGroups.find((group) => group.key === 'context')?.fields ?? [];
  const allContextVisible =
    contextFields.length > 0 && contextFields.every((field) => visibleFieldNames.has(field.name));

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
          {hasCustomVisibility ? (
            <Button variant="primary" appearance="link" size="small" onClick={onReset}>
              {t('sar:inputs.table.reset_columns')}
            </Button>
          ) : null}
        </div>
        {contextFields.length > 0 ? (
          <Button
            variant="secondary"
            size="small"
            className="self-start"
            onClick={() => onToggleContextGroup(!allContextVisible)}
          >
            {t(allContextVisible ? 'sar:inputs.table.hide_context_columns' : 'sar:inputs.table.show_context_columns')}
          </Button>
        ) : null}
        <div className="flex flex-col gap-sm">
          {pickableGroups.map((group) => (
            <section key={group.key} className="flex flex-col gap-2xs">
              <span className="text-2xs font-semibold uppercase text-grey-secondary">
                {t(groupLabelKeys[group.key])} · {group.fields.length}
              </span>
              <ul className="flex flex-col gap-2xs">
                {group.fields.map((field) => {
                  const checked = visibleFieldNames.has(field.name);
                  const template = mappings[field.name]?.template;
                  return (
                    <li key={field.name}>
                      <label className="flex cursor-pointer items-start gap-xs rounded px-1 py-0.5 hover:bg-grey-background-light">
                        <Checkbox
                          className="mt-0.5"
                          checked={checked}
                          aria-label={field.name}
                          onCheckedChange={() => onToggleField(field.name)}
                        />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-xs font-medium text-grey-primary">{field.name}</span>
                          {template ? <span className="truncate text-2xs text-grey-secondary">{template}</span> : null}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </Popover.Content>
    </Popover.Root>
  );
}
