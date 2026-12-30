import { SarFieldInput } from '@app-builder/components/CaseManager/Sar/SarFieldInput';
import { SettingCard } from '@app-builder/components/Settings/settingCard';
import { Spinner } from '@app-builder/components/Spinner';
import { type SarFormatParameters, type SarIssue } from '@app-builder/models/sar';
import { type SarSchema, sarAlwaysRequiredSettings, sarFormatParameterSections } from '@app-builder/models/sar-schema';
import { useSarFormatParametersQuery } from '@app-builder/queries/sar/format-parameters';
import { isSarRefusal, sarRefusalMessageKey } from '@app-builder/queries/sar/sar-write';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { useUpdateSarFormatParametersMutation } from '@app-builder/queries/sar/update-format-parameters';
import { handleSubmit } from '@app-builder/utils/form';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, Tag, Typo } from 'ui-design-system';

type SarFormatParametersSectionProps = { family: string; formatKey: string; formatLabel: string };

export function SarFormatParametersSection({ family, formatKey, formatLabel }: SarFormatParametersSectionProps) {
  const { t } = useTranslation(['sar', 'common']);
  const schemaQuery = useSarSchemaQuery(formatKey);
  const settingsQuery = useSarFormatParametersQuery(family);

  if (schemaQuery.isPending || settingsQuery.isPending) return <Spinner className="size-6" />;
  if (schemaQuery.isError || settingsQuery.isError) {
    return <p className="text-grey-secondary">{t('common:global_error')}</p>;
  }
  return (
    <FormatParametersForm
      family={family}
      formatLabel={formatLabel}
      schema={schemaQuery.data}
      settings={settingsQuery.data}
    />
  );
}

function FormatParametersForm({
  family,
  formatLabel,
  schema,
  settings,
}: {
  family: string;
  formatLabel: string;
  schema: SarSchema;
  settings: SarFormatParameters;
}) {
  const { t } = useTranslation(['sar', 'common']);
  const [refusedIssues, setRefusedIssues] = useState<SarIssue[]>([]);
  const update = useUpdateSarFormatParametersMutation(family);
  const sections = sarFormatParameterSections(schema);
  const fields = sections.flatMap((section) => section.fields);
  const alwaysRequired = sarAlwaysRequiredSettings(schema.sections);

  // Templates contain dots, which TanStack Form reads as nested paths: values are kept in `fields` order.
  const form = useForm({
    defaultValues: {
      values: fields.map((field) =>
        field.type === 'boolean'
          ? String(settings.values[field.template] === 'true')
          : (settings.values[field.template] ?? ''),
      ),
    },
    onSubmit: async ({ value }) => {
      const edited = Object.fromEntries(fields.map((field, i) => [field.template, value.values[i] ?? '']));
      try {
        const result = await update.mutateAsync(
          Object.fromEntries(Object.entries({ ...settings.values, ...edited }).filter(([, v]) => !isBlank(v))),
        );
        if (!result) return;
        if (isSarRefusal(result)) {
          setRefusedIssues(result.issues);
          toast.error(t(sarRefusalMessageKey[result.error]));
          return;
        }
        setRefusedIssues([]);
        form.reset(value);
        // Incomplete settings are stored, and the response lists the cleared field as missing.
        const clearedRequired = result.formatParameters.missing.some((path) => !isBlank(settings.values[path]));
        if (!clearedRequired) toast.success(t('common:success.save'));
      } catch {
        toast.error(t('common:errors.unknown'));
      }
    },
  });

  return (
    <form className="flex flex-col gap-md" onSubmit={handleSubmit(form)}>
      <div className="flex items-center justify-between gap-md">
        <div className="flex items-center gap-sm">
          <Typo variant="subtitle1">{t('sar:settings.format_parameters.title', { format: formatLabel })}</Typo>
          {settings.complete ? (
            <Tag color="green">{t('sar:settings.format_parameters.complete')}</Tag>
          ) : (
            <Tag color="orange">{t('sar:settings.format_parameters.incomplete')}</Tag>
          )}
        </div>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button
              data-test="sar-settings-save"
              type="submit"
              variant="primary"
              appearance="stroked"
              disabled={isSubmitting}
            >
              {t('common:save')}
            </Button>
          )}
        </form.Subscribe>
      </div>
      {sections.map(({ section, fields: sectionFields }) => (
        <SettingCard key={section.template} title={section.label}>
          <Card className="grid grid-cols-1 items-start gap-md p-md md:grid-cols-2">
            {sectionFields.map((schemaField) => (
              <form.Field key={schemaField.template} name={`values[${fields.indexOf(schemaField)}]`}>
                {(field) => {
                  const id = `sar-setting-${schemaField.template}`;
                  const issues = [...refusedIssues, ...settings.issues].filter((i) => i.path === schemaField.template);
                  const missing =
                    isBlank(field.state.value) &&
                    (settings.missing.includes(schemaField.template) ||
                      (alwaysRequired.includes(schemaField) && field.state.meta.isBlurred));
                  const invalid = settings.invalid.includes(schemaField.template) || issues.length > 0;
                  return (
                    // Code list inputs have no blur of their own: catch it from the wrapper.
                    <div className="flex min-w-0 flex-col gap-xs" onBlur={field.handleBlur}>
                      <label htmlFor={id} className="text-s font-medium">
                        {schemaField.label}
                        {schemaField.required ? <span className="text-red-primary"> *</span> : null}
                      </label>
                      <SarFieldInput
                        id={id}
                        field={schemaField}
                        value={field.state.value}
                        invalid={missing || invalid}
                        onChange={field.handleChange}
                      />
                      {schemaField.description ? (
                        <p className="text-xs text-grey-secondary">{schemaField.description}</p>
                      ) : null}
                      {missing ? (
                        <p data-test="sar-setting-missing" className="text-xs text-red-primary">
                          {t('sar:settings.format_parameters.missing')}
                        </p>
                      ) : null}
                      {issues.map((issue) => (
                        <p key={`${issue.code}-${issue.message}`} className="text-xs text-red-primary">
                          {issue.message}
                        </p>
                      ))}
                      {invalid && issues.length === 0 ? (
                        <p className="text-xs text-red-primary">{t('sar:settings.format_parameters.invalid')}</p>
                      ) : null}
                    </div>
                  );
                }}
              </form.Field>
            ))}
          </Card>
        </SettingCard>
      ))}
    </form>
  );
}

function isBlank(value: string | undefined): boolean {
  return (value ?? '').trim() === '';
}
