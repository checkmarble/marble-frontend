import { SarFieldInput } from '@app-builder/components/CaseManager/Sar/SarFieldInput';
import { Spinner } from '@app-builder/components/Spinner';
import { type SarFormatParameters, type SarIssue } from '@app-builder/models/sar';
import { type SarSchema, sarFormatParameterSections } from '@app-builder/models/sar-schema';
import { useSarFormatParametersQuery } from '@app-builder/queries/sar/format-parameters';
import { isSarRefusal, sarRefusalMessageKey } from '@app-builder/queries/sar/sar-write';
import { useSarSchemaQuery } from '@app-builder/queries/sar/schema';
import { useUpdateSarFormatParametersMutation } from '@app-builder/queries/sar/update-format-parameters';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Card, Tag } from 'ui-design-system';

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
  const [values, setValues] = useState(settings.values);
  const [refusedIssues, setRefusedIssues] = useState<SarIssue[]>([]);
  const update = useUpdateSarFormatParametersMutation(family);
  const sections = sarFormatParameterSections(schema);

  const save = () => {
    const filled = Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim() !== ''));
    update
      .mutateAsync(filled)
      .then((result) => {
        if (!result) return;
        if (isSarRefusal(result)) {
          setRefusedIssues(result.issues);
          toast.error(t(sarRefusalMessageKey[result.error]));
          return;
        }
        setRefusedIssues([]);
        toast.success(t('common:success.save'));
      })
      .catch(() => toast.error(t('common:errors.unknown')));
  };

  return (
    <form
      className="flex flex-col gap-md"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="flex items-center justify-between gap-md">
        <div className="flex items-center gap-sm">
          <h2 className="text-l font-semibold">{t('sar:settings.format_parameters.title', { format: formatLabel })}</h2>
          {settings.complete ? (
            <Tag color="green">{t('sar:settings.format_parameters.complete')}</Tag>
          ) : (
            <Tag color="orange">{t('sar:settings.format_parameters.incomplete')}</Tag>
          )}
        </div>
        <Button type="submit" variant="primary" disabled={update.isPending}>
          {t('common:save')}
        </Button>
      </div>
      {sections.map(({ section, fields }) => (
        <Card key={section.template} className="flex flex-col gap-md p-md">
          <h3 className="text-m font-semibold">{section.label}</h3>
          {fields.map((field) => {
            const id = `sar-setting-${field.template}`;
            const value = values[field.template] ?? '';
            const issues = [...refusedIssues, ...settings.issues].filter((i) => i.path === field.template);
            const missing = settings.missing.includes(field.template) && value.trim() === '';
            const invalid = settings.invalid.includes(field.template) || issues.length > 0;
            return (
              <div key={field.template} className="flex flex-col gap-xs">
                <label htmlFor={id} className="text-s font-medium">
                  {field.label}
                  {field.required ? <span className="text-red-primary"> *</span> : null}
                </label>
                {field.description ? <p className="text-xs text-grey-secondary">{field.description}</p> : null}
                <SarFieldInput
                  id={id}
                  field={field}
                  value={value}
                  invalid={missing || invalid}
                  onChange={(next) => setValues((prev) => ({ ...prev, [field.template]: next }))}
                />
                {missing ? (
                  <p className="text-xs text-red-primary">{t('sar:settings.format_parameters.missing')}</p>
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
          })}
        </Card>
      ))}
    </form>
  );
}
