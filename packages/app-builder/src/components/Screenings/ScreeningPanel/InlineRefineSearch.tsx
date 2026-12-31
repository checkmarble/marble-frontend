import { SEARCH_ENTITIES, type SearchableSchema } from '@app-builder/constants/screening-entity';
import { type Screening, type ScreeningMatchPayload } from '@app-builder/models/screening';
import { useSearchScreeningMatchesMutation } from '@app-builder/queries/screening/search-screening-matches';
import { type RefineSearchInput } from '@app-builder/server-fns/screenings';
import { handleSubmit } from '@app-builder/utils/form';
import { useCallbackRef } from '@marble/shared';
import { useForm, useSelector } from '@tanstack/react-form';
import { type ReactNode, useId } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import * as R from 'remeda';
import { Button, SelectV2 } from 'ui-design-system';
import { EntityFieldInput, isValidBirthDate } from '../EntityFieldInput';
import { screeningsI18n } from '../screenings-i18n';
import { setAdditionalFields } from '../set-additional-fields';
import { buildRefineSearchInput, getRefineSearchDefaultValues, hasSearchCriteria } from './refine-search-form';

export function InlineRefineSearch({
  screening,
  onBack: _onBack,
  onSearchComplete: _onSearchComplete,
}: {
  screening: Screening;
  onBack: () => void;
  onSearchComplete: (results: ScreeningMatchPayload[], formValues: RefineSearchInput) => void;
}) {
  const { t } = useTranslation(screeningsI18n);
  const id = useId();
  const onBack = useCallbackRef(_onBack);
  const onSearchComplete = useCallbackRef(_onSearchComplete);

  const searchMutation = useSearchScreeningMatchesMutation();
  const defaultValues = getRefineSearchDefaultValues(screening);

  const form = useForm({
    defaultValues,
    onSubmit: async ({ value }) => {
      const input = buildRefineSearchInput(value);
      try {
        const results = await searchMutation.mutateAsync(input);
        // A redirect to sign-in resolves without results.
        if (results) onSearchComplete(results, input);
      } catch {
        toast.error(t('common:errors.unknown'));
      }
    },
  });

  const entityType = useSelector(form.store, (state) => state.values.entityType);
  const additionalFields = SEARCH_ENTITIES[entityType].fields.filter((field: string) => field !== 'name');

  const handleEntityTypeChange = (schema: SearchableSchema) => {
    form.setFieldValue('entityType', schema);
    form.setFieldValue('fields', setAdditionalFields(SEARCH_ENTITIES[schema].fields, form.state.values.fields));
  };

  // A birth date taken from the scenario's data can use another format: only check what the user typed.
  const validateBirthDate = (value: string) =>
    !value.trim() || value === defaultValues.fields['birthDate'] || isValidBirthDate(value)
      ? undefined
      : t('screenings:freeform_search.birth_date_invalid');

  return (
    <div className="sticky top-0 flex h-fit w-[360px] shrink-0 flex-col gap-md border-l border-grey-border ps-md">
      <span className="text-m font-medium">{t('screenings:panel.search_details')}</span>

      <div className="flex flex-col gap-md rounded-lg border border-purple-primary bg-purple-background-light p-md">
        <span className="text-s font-medium">{t('screenings:refine_inline.edit_search_label')}</span>

        <form onSubmit={handleSubmit(form)} className="contents">
          <form.Field name="fields.name">
            {(field) => (
              <LabelledField htmlFor={`${id}-name`} label={t('screenings:entity.property.name')}>
                <EntityFieldInput
                  id={`${id}-name`}
                  field="name"
                  value={field.state.value ?? ''}
                  onChange={field.handleChange}
                  placeholder={t('screenings:freeform_search.name_placeholder')}
                />
              </LabelledField>
            )}
          </form.Field>

          <LabelledField htmlFor={`${id}-entity-type`} label={t('screenings:search_entity_type')}>
            <SelectV2
              id={`${id}-entity-type`}
              data-test="refine-search-entity-type"
              className="w-full"
              placeholder={t('screenings:search_entity_type')}
              options={R.keys(SEARCH_ENTITIES).map((schema) => ({
                value: schema,
                label: t(`screenings:refine_modal.schema.${schema.toLowerCase() as Lowercase<SearchableSchema>}`),
              }))}
              value={entityType}
              onChange={handleEntityTypeChange}
            />
            {entityType === 'Thing' ? (
              <span className="text-xs text-grey-secondary">{t('screenings:refine_inline.entity_type_hint')}</span>
            ) : null}
          </LabelledField>

          {additionalFields.map((fieldName) => (
            <form.Field
              key={fieldName}
              name={`fields.${fieldName}`}
              validators={{
                onSubmit: ({ value }) => (fieldName === 'birthDate' ? validateBirthDate(value ?? '') : undefined),
              }}
            >
              {(field) => (
                <LabelledField
                  htmlFor={`${id}-${fieldName}`}
                  label={t(`screenings:entity.property.${fieldName === 'birthDate' ? 'birthDate.format' : fieldName}`)}
                >
                  <EntityFieldInput
                    id={`${id}-${fieldName}`}
                    field={fieldName}
                    value={field.state.value ?? ''}
                    onChange={field.handleChange}
                    hasError={field.state.meta.errors.length > 0}
                  />
                  {field.state.meta.errors.length > 0 ? (
                    <span className="text-xs text-red-primary">{field.state.meta.errors[0]}</span>
                  ) : null}
                </LabelledField>
              )}
            </form.Field>
          ))}

          {/* Footer buttons */}
          <div className="flex items-center justify-end gap-sm">
            <Button variant="secondary" appearance="stroked" size="small" onClick={onBack}>
              {t('screenings:refine_inline.back')}
            </Button>
            <form.Subscribe
              selector={(state) => [
                !state.isPristine && state.canSubmit && hasSearchCriteria(state.values.fields),
                state.isSubmitting,
              ]}
            >
              {([canSearch, isSubmitting]) => (
                <Button
                  type="submit"
                  size="small"
                  data-test="refine-search-submit"
                  disabled={!canSearch || isSubmitting}
                  variant="primary"
                >
                  {isSubmitting ? '...' : t('screenings:refine_inline.search')}
                </Button>
              )}
            </form.Subscribe>
          </div>
        </form>
      </div>
    </div>
  );
}

function LabelledField({ htmlFor, label, children }: { htmlFor: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-xs">
      <label htmlFor={htmlFor} className="text-s font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}
