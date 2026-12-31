import { SEARCH_ENTITIES, type SearchableSchema } from '@app-builder/constants/screening-entity';
import { tryCatch } from '@app-builder/utils/tryCatch';
import CountryFlag from 'country-flag-emojis';
import { useTranslation } from 'react-i18next';
import { formatCountryName, Input, SelectCountry, type SelectCountryValue } from 'ui-design-system';
import { screeningsI18n } from './screenings-i18n';

type EntityField = (typeof SEARCH_ENTITIES)[SearchableSchema]['fields'][number];

type EntityFieldInputProps = {
  id?: string;
  field: EntityField;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hasError?: boolean;
};

export function EntityFieldInput({ id, field, value, onChange, placeholder, hasError }: EntityFieldInputProps) {
  const { t, i18n } = useTranslation(screeningsI18n);
  const borderColor = hasError ? 'redfigma-47' : 'greyfigma-90';

  if (field === 'country' || field === 'nationality') {
    return (
      <SelectCountry
        id={id}
        name={`fields.${field}`}
        rootClassName="w-full"
        className="w-full"
        borderColor={borderColor}
        value={countryFormStringToValue(value, i18n.language)}
        onValueChange={(country) => onChange(countryValueToFormString(country))}
        placeholder={placeholder ?? t(`screenings:entity.property.${field}`)}
      />
    );
  }

  return (
    <Input
      id={id}
      name={`fields.${field}`}
      data-test={`entity-field-${field}`}
      className="w-full"
      borderColor={borderColor}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
    />
  );
}

export function isValidBirthDate(value: string): boolean {
  return /^\d{4}(-\d{2}-\d{2})?$/.test(value.trim());
}

function countryFormStringToValue(raw: string, language: string): SelectCountryValue | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const cc = trimmed.length <= 3 ? trimmed.toUpperCase() : trimmed;
  const res = tryCatch(() => CountryFlag.byCountryCode(cc));
  if (res.ok) {
    const c = res.value;
    return {
      isoAlpha2: c.isoAlpha2,
      isoAlpha3: c.isoAlpha3,
      name: formatCountryName(c.isoAlpha2, language) ?? c.nameEnglish,
      isManual: false,
    };
  }
  return { isoAlpha2: '', isoAlpha3: '', name: trimmed, isManual: true };
}

function countryValueToFormString(v: SelectCountryValue | null): string {
  if (!v) return '';
  if (v.isManual) return v.name;
  return v.isoAlpha3;
}
