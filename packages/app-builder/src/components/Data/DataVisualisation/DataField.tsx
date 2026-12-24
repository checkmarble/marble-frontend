import { CopyToClipboardButton } from '@app-builder/components/CopyToClipboardButton';
import { Spinner } from '@app-builder/components/Spinner';
import {
  type DataModelField,
  DataType,
  type SemanticSubTypeField,
  type SemanticSubTypeFieldMap,
  type SemanticTypeField,
} from '@app-builder/models';
import { isEnumField } from '@app-builder/models/enum-values';
import { useObjectDetailsQuery } from '@app-builder/queries/data/get-object-details';
import { formatAge, formatNumber, useFormatDateTime, useFormatLanguage } from '@app-builder/utils/format';
import { tryCatch } from '@app-builder/utils/tryCatch';
import { useGetCopyToClipboard } from '@app-builder/utils/use-get-copy-to-clipboard';
import CountryFlag from 'country-flag-emojis';
import cc from 'currency-codes';
import parsePhoneNumber from 'libphonenumber-js/min';
import { type ComponentType, Fragment, lazy, ReactNode, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { match, P } from 'ts-pattern';
import { Checkbox, cn, formatCountryName } from 'ui-design-system';
import { Icon } from 'ui-icons';
import z from 'zod';
import { EnumTag } from '../EnumTag';
import { DataFields } from './DataFields';
import type { MetadataType, VALID_DATA_TYPE } from './data-type';
import { hasMetadataContent, inferDataTypeFromName, MAP_HEIGHT, parseCoords } from './dataFieldsUtils';
import {
  DataFieldProvider,
  useCurrency,
  useDataField,
  useField,
  useFieldCurrency,
  useFieldMetaData,
  useFieldValue,
  useOptions,
} from './datafield-context';

const MapView = lazy(() => import('./MapView').then((m) => ({ default: m.MapView })));

const codeClassName = (className?: string) =>
  cn('font-mono border border-grey-border rounded-sm p-xs bg-surface-card', className);
const subClassName = 'grid gap-xs px-xs py-2xs border border-grey-border bg-grey-background-light rounded-lg';

type DataFieldProps = {
  field?: DataModelField;
  /** The value as ingested; non-primitive values render as empty unless `raw` is set. */
  value?: unknown;
  linkedTo?: string;
  metaData?: MetadataType;
  currency?: string;
  /** Show the value as ingested, without formatting. */
  raw?: boolean;
};

const FIELD_TYPE_COMPONENTS: Record<VALID_DATA_TYPE, ComponentType> = {
  'string-main': StringMain,
  'string-code': StringCode,
  'string-email': StringEmail,
  'string-phone': StringPhone,
  'string-city': StringCity,
  'string-country': StringCountry,
  'string-link': StringLink,
  'string-vpn': StringVpn,
  'string-free': StringFree,
  'string-iban': StringIban,
  'string-currency': StringCurrency,
  'string-id': StringId,
  'string-foreign_key': StringForeignKey,
  'date-birthdate': DateBirthdate,
  'date-datetime': DateDatetime,
  'date-date': DateDatetime,
  'date-time': DateDatetime,
  'data-gps_coords': DataGpsCoords,
  'data-ip_address': DataIpAddress,
  'number-integer': NumberInteger,
  'number-float': NumberFloat,
  'number-currency': NumberCurrency,
  'number-percentile': NumberPercentile,
  'enum-key_value': StringFree,
  'enum-colors': StringFree,
  'enum-values': EnumValues,
  'boolean-checkbox': BooleanCheckbox,
  'boolean-yes_no': BooleanYesNo,
};

function RenderFieldComponent({
  fieldType,
  value,
  metaData,
}: {
  fieldType: VALID_DATA_TYPE;
  value: string | number | boolean;
  metaData?: MetadataType;
}) {
  const contextValue = useMemo(() => ({ field: undefined, value, metaData, fieldType }), [value, metaData, fieldType]);
  const Comp = FIELD_TYPE_COMPONENTS[fieldType];
  return (
    <DataFieldProvider value={contextValue}>
      <Comp />
    </DataFieldProvider>
  );
}

export function DataField({ field, value: ingested, linkedTo, metaData, currency, raw = false }: DataFieldProps) {
  const options = useOptions();
  const value = toPrimitive(ingested);
  const fieldType = adaptFieldType(
    field?.dataType,
    field?.name,
    field?.semanticType,
    field?.semanticSubType,
    field?.booleanDisplay,
    field?.isInteger,
  );

  const resolvedMetaData = options?.hideMetadata ? undefined : metaData;

  const contextValue = useMemo(
    () => ({ field, value, metaData: resolvedMetaData, fieldType, currency }),
    [field, value, resolvedMetaData, fieldType, currency],
  );

  return (
    <DataFieldProvider value={contextValue}>
      <div className="col-span-2 grid min-w-0 grid-cols-subgrid items-start">
        <label htmlFor={field?.id} className="text-grey-secondary truncate" title={field?.name}>
          {field?.name}
        </label>
        <div id={field?.id} className="min-w-0">
          {raw ? <RawValue value={ingested} /> : <FormattedValue linkedTo={linkedTo} />}
        </div>
      </div>
    </DataFieldProvider>
  );
}

/** The value of a field without its label, for layouts that bring their own (a table cell). */
export function DataFieldValue({
  field,
  value: ingested,
  currency,
}: Pick<DataFieldProps, 'field' | 'value' | 'currency'>) {
  const value = toPrimitive(ingested);
  const fieldType = adaptFieldType(
    field?.dataType,
    field?.name,
    field?.semanticType,
    field?.semanticSubType,
    field?.booleanDisplay,
    field?.isInteger,
  );
  const contextValue = useMemo(
    () => ({ field, value, metaData: undefined, fieldType, currency }),
    [field, value, fieldType, currency],
  );

  return (
    <DataFieldProvider value={contextValue}>
      {value === undefined ? <EmptyValue /> : <FieldRenderer />}
    </DataFieldProvider>
  );
}

function FieldRenderer() {
  const { fieldType, field, value } = useDataField();
  if (field && isEnumField(field) && (typeof value === 'string' || typeof value === 'number'))
    return <EnumTag field={field} value={value} size="xs" />;
  const Comp = FIELD_TYPE_COMPONENTS[fieldType];
  return <Comp />;
}

/**
 * Adapt field type from old data type to new data type
 * @param field field definition
 * @returns new data type
 */
function adaptFieldType(
  dataType?: DataType | null,
  name?: string,
  semanticType?: SemanticTypeField,
  semanticSubType?: SemanticSubTypeField,
  booleanDisplay?: 'yes_no' | 'checkbox',
  isInteger?: boolean,
): VALID_DATA_TYPE {
  if (!dataType || !name) return 'string-free';

  // forced from datatype
  if (dataType === 'Coords' || dataType === 'Coords[]') return 'data-gps_coords';
  if (dataType === 'IpAddress' || dataType === 'IpAddress[]') return 'data-ip_address';
  if (dataType === 'Bool' || dataType === 'Bool[]') return `boolean-${booleanDisplay ?? 'checkbox'}`;

  // from semantic type
  if (semanticType) {
    switch (semanticType) {
      case 'account_identifier':
        switch (semanticSubType as SemanticSubTypeFieldMap['account_identifier']) {
          case 'account_number':
          case 'bic':
            return 'string-code';
          case 'iban':
            return 'string-iban';
          default:
            return 'string-free';
        }
      case 'address':
        return 'string-free';
      case 'country':
        return 'string-country';
      case 'creation_date':
      case 'last_update':
      case 'validation_date':
      case 'initiation_date':
      case 'deletion_date':
      case 'timestamp':
        return 'date-datetime';
      case 'date_of_birth':
        return 'date-birthdate';
      case 'unique_id':
        return 'string-id';
      case 'percentage':
        return 'number-percentile';
      case 'monetary_amount':
        return 'number-currency';
      case 'number':
        return isInteger === false ? 'number-float' : 'number-integer';
      case 'enum':
        return 'enum-values';
      case 'link':
        switch (semanticSubType as SemanticSubTypeFieldMap['link']) {
          case 'email':
            return 'string-email';
          case 'phone':
            return 'string-phone';
          case 'url':
            return 'string-link';
          default:
            return 'string-free';
        }
      case 'currency_code':
        return 'string-currency';
      case 'foreign_key':
        return 'string-foreign_key';
      case 'name':
        return 'string-main';
      case 'text':
        return 'string-free';
      default:
        return 'string-free';
    }
  }
  return inferDataTypeFromName(name, dataType);
}

function useStringValue(): string | undefined {
  const value = useFieldValue();
  return value !== undefined && value !== null ? String(value) : undefined;
}

function useNumberValue(): number | undefined {
  const value = useFieldValue();
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string' && value.trim() === '') return undefined;
  return typeof value === 'number' ? value : Number(value);
}

function useBooleanValue(): boolean | undefined {
  const value = useFieldValue();
  if (value === undefined || value === null) return undefined;
  return typeof value === 'boolean' ? value : value === 'true';
}

function FormattedValue({ linkedTo }: { linkedTo?: string }) {
  const value = useFieldValue();
  if (value === undefined) return <EmptyValue />;
  if (linkedTo) return <LinkToValue value={`${value}`} linkedTo={linkedTo} />;
  return <FieldRenderer />;
}

function toPrimitive(value: unknown): string | number | boolean | undefined {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? value : undefined;
}

function EmptyValue() {
  return <span>{'-'}</span>;
}

/** The value as ingested: no formatting, whitespace kept and highlighted so leading or trailing spaces show. */
function RawValue({ value }: { value: unknown }) {
  if (value === undefined) return <EmptyValue />;
  if (value === null) return <span className="text-grey-secondary font-mono">null</span>;
  if (value === '') return <span className="text-grey-secondary font-mono">""</span>;
  return (
    <span className="bg-grey-background-light font-mono whitespace-pre-wrap">
      {typeof value === 'object' ? JSON.stringify(value) : String(value)}
    </span>
  );
}

/** A value with a copy button that shows on hover or focus, so it keeps the height of a text line. */
function CopyableValue({ value, children }: { value: string; children?: ReactNode }) {
  const getCopyToClipboardProps = useGetCopyToClipboard();
  return (
    <span className="group/copy inline-flex max-w-full items-baseline gap-2xs">
      <span className="min-w-0 wrap-anywhere">{children ?? value}</span>
      <button
        type="button"
        className="text-grey-secondary hover:text-grey-primary shrink-0 self-center opacity-0 group-hover/copy:opacity-100 focus-visible:opacity-100"
        {...getCopyToClipboardProps(value)}
      >
        <Icon icon="copy" className="size-3.5" />
      </button>
    </span>
  );
}

function StringMain() {
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  return <StringMainComponent value={value} />;
}

export function StringMainComponent({ value }: { value: string }) {
  return <span className="font-semibold">{value}</span>;
}

function StringCode() {
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  return <span className="font-mono">{value}</span>;
}

export function StringCodeComponent({
  value,
  children,
  className,
}: {
  value?: string;
  children?: ReactNode;
  className?: string;
}) {
  return <span className={codeClassName(className)}>{value ?? children ?? '-'}</span>;
}

function StringEmail() {
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  return StringEmailComponent({ value });
}

export function StringEmailComponent({ value }: { value: string }) {
  const isValid = z.email().safeParse(value).success;
  if (!isValid) return <span>{value}</span>;
  return (
    <a className="text-purple-primary" href={`mailto:${value}`}>
      {value}
    </a>
  );
}

function StringPhone() {
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  return StringPhoneComponent({ value });
}

export function StringPhoneComponent({ value }: { value: string }) {
  const phone = parsePhoneNumber(value);
  const strPhone = phone ? phone.formatInternational() : value;
  if (phone) {
    const phoneUri = phone.getURI();
    return (
      <a className="text-purple-primary" href={phoneUri}>
        {strPhone}
      </a>
    );
  }
  return <span>{value}</span>;
}

function StringCity() {
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  return <span>{value}</span>;
}

function StringCountry() {
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  return <StringCountryComponent value={value} />;
}

export function StringCountryComponent({
  value,
  withCountryName = true,
  withCountryCode = false,
  className,
}: {
  value: string;
  withCountryName?: boolean;
  withCountryCode?: boolean;
  className?: string;
}) {
  const language = useFormatLanguage();
  const result = tryCatch(() => CountryFlag.byCountryCode(value.toUpperCase()));
  if (!result.ok) return <span className={className}>{value}</span>;
  const country = result.value;
  const countryName = formatCountryName(country.isoAlpha2, language);
  return (
    <span className={cn('inline-flex min-w-0 max-w-full items-center gap-xs', className)} title={countryName}>
      <span className="shrink-0">{country.flag}</span>
      {withCountryCode && <span className="shrink-0">({value})</span>}
      {withCountryName && <span className="min-w-0 truncate">{countryName}</span>}
    </span>
  );
}

function StringLink() {
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  return StringLinkComponent({ value });
}

function StringLinkComponent({ value }: { value: string }) {
  const result = tryCatch(() => new URL(value));
  if (!result.ok || !['http:', 'https:'].includes(result.value.protocol)) return <span>{value}</span>;
  return (
    <a
      className="text-purple-primary inline-flex items-center gap-2xs"
      href={result.value.href}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span>{value}</span>
      <Icon icon="north-east" className="size-3 shrink-0" />
    </a>
  );
}

function StringVpn() {
  const { t } = useTranslation(['data']);
  const value = useStringValue();
  if (!value) return <span>{t('data:no_vpn')}</span>;
  return <span>{`${t('data:vpn')} - ${value}`}</span>;
}

function StringId() {
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  return <IdChip value={value} />;
}

/** An identifier in the design system's small copy chip, one line tall. */
export function IdChip({ value }: { value: string }) {
  return (
    <CopyToClipboardButton toCopy={value} size="sm" className="bg-surface-card font-mono text-2xs" title={value}>
      <span className="line-clamp-1">{value}</span>
    </CopyToClipboardButton>
  );
}

function StringForeignKey() {
  const field = useField();
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  return (
    <CopyableValue value={value}>
      <span className="inline-flex items-baseline gap-2xs" title={value}>
        <Icon icon="arrow-forward" className="text-purple-primary size-3.5 shrink-0 self-center" />
        <span>{field?.foreignkeyTable ?? value}</span>
      </span>
    </CopyableValue>
  );
}

function StringFree() {
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  return <span>{value}</span>;
}

function useFormatBirthdate() {
  const formatDateTime = useFormatDateTime();
  const language = useFormatLanguage();
  return (value: string) => {
    const date = new Date(value);
    return { date: formatDateTime(date, { dateStyle: 'short', fullYear: true }), age: formatAge(date, language) };
  };
}

function DateBirthdate() {
  const value = useStringValue();
  const formatBirthdate = useFormatBirthdate();
  if (!value) return <EmptyValue />;
  const { date, age } = formatBirthdate(value);
  return (
    <span>
      {date}
      <span className="text-grey-secondary">{` (${age})`}</span>
    </span>
  );
}

export function DateBirthdateComponent({ value, compact = false }: { value: string; compact?: boolean }) {
  const { date, age } = useFormatBirthdate()(value);
  return (
    <span className="inline-flex items-center gap-xs">
      <span className="text-grey-secondary text-xs">{age}</span>
      <span className={codeClassName(`text-sm ${compact ? 'py-0' : ''}`)}>{date}</span>
    </span>
  );
}

function StringIban() {
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  // Format the IBAN in groups of 4 characters separated by a space
  const strIban = value.replace(/(.{4})/g, '$1 ').trim();
  return <span className="font-mono">{strIban}</span>;
}

function StringCurrency() {
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  const currency = cc.code(value);
  if (!currency) return <span>{value}</span>;
  return <span>{`${currency.code} - ${currency.currency}`}</span>;
}

function DateDatetime() {
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  return <DateDatetimeComponent value={value} />;
}

export function DateDatetimeComponent({
  value,
  withTime = true,
  monospaced = false,
  className,
}: {
  value: string;
  withTime?: boolean;
  monospaced?: boolean;
  className?: string;
}) {
  const formatDateTime = useFormatDateTime();
  const date = new Date(value);
  return (
    <span className={monospaced ? codeClassName(className) : className}>
      {formatDateTime(date, { dateStyle: 'short', timeStyle: withTime ? 'short' : undefined, fullYear: true })}
    </span>
  );
}

function DataGpsCoords() {
  const value = useStringValue();
  const metaData = useFieldMetaData();
  const opts = value ? parseCoords(value) : null;
  const options = useOptions();
  const mapHeight = options?.mapHeight ?? MAP_HEIGHT;

  if (!value || !opts) return <EmptyValue />;

  return (
    <div className="grid gap-sm">
      <CopyableValue
        value={`${opts.latitude},${opts.longitude}`}
      >{`${opts.latitude}, ${opts.longitude}`}</CopyableValue>

      <Suspense
        fallback={
          <div
            className="isolate overflow-hidden rounded-lg border border-grey-border bg-surface-card flex items-center justify-center"
            style={{ height: mapHeight }}
          >
            <Spinner className="size-4" />
          </div>
        }
      >
        <MapView latitude={opts.latitude} longitude={opts.longitude} mapHeight={mapHeight} />
      </Suspense>
      {metaData ? (
        <div className="w-fit">
          <MetaData metaData={metaData} />
        </div>
      ) : null}
    </div>
  );
}

function NumberInteger() {
  const value = useNumberValue();
  const language = useFormatLanguage();
  if (value === undefined || isNaN(value)) return <EmptyValue />;
  return <span>{formatNumber(value, { language, maximumFractionDigits: 0 })}</span>;
}

function NumberFloat() {
  const value = useNumberValue();
  const language = useFormatLanguage();
  const field = useField();
  const decimalPrecision = field?.decimalPrecision ?? 2;
  if (value === undefined || isNaN(value)) return <EmptyValue />;
  return (
    <span>
      {formatNumber(value, {
        language,
        minimumFractionDigits: decimalPrecision,
        maximumFractionDigits: decimalPrecision,
      })}
    </span>
  );
}

function NumberCurrency() {
  const value = useNumberValue();
  const language = useFormatLanguage();
  const fieldCurrency = useFieldCurrency();
  const tableCurrency = useCurrency();
  const currency = fieldCurrency ?? tableCurrency;
  const field = useField();
  const currencyExponent = field?.currencyExponent ?? 0;
  const decimalPrecision = field?.decimalPrecision ?? 2;

  if (value === undefined || isNaN(value)) return <EmptyValue />;
  return (
    <span className="inline-flex items-baseline gap-xs">
      {currency ? <span className="text-grey-secondary">{currency}</span> : null}
      <span>
        {formatNumber(value / 10 ** currencyExponent, {
          language,
          style: 'decimal',
          maximumFractionDigits: decimalPrecision,
          minimumFractionDigits: decimalPrecision,
        })}
      </span>
    </span>
  );
}

function NumberPercentile() {
  const value = useNumberValue();
  const language = useFormatLanguage();
  if (value === undefined || isNaN(value)) return <EmptyValue />;
  return <span>{formatNumber(value, { language, style: 'percent' })}</span>;
}

function BooleanCheckbox() {
  const value = useBooleanValue();
  return (
    <span className="flex h-[1lh] items-center">
      <Checkbox size="small" checked={value === true} disabled />
    </span>
  );
}

function BooleanYesNo() {
  const { t } = useTranslation(['data']);
  const value = useBooleanValue();
  if (value === undefined) return <EmptyValue />;
  return <span>{t(`data:${value ? 'yes' : 'no'}`)}</span>;
}

function EnumValues() {
  const value = useStringValue();
  if (!value) return <EmptyValue />;
  return <span>{value}</span>;
}

function DataIpAddress() {
  const value = useStringValue();
  const metaData = useFieldMetaData();
  const [isOpen, setIsOpen] = useState(false);
  if (!value) return <EmptyValue />;
  if (!metaData) return <span>{value}</span>;

  return (
    <div className="grid gap-xs">
      <ExpandButton isOpen={isOpen} onClick={() => setIsOpen(!isOpen)}>
        {value}
      </ExpandButton>
      {isOpen && <MetaData metaData={metaData} />}
    </div>
  );
}

function MetaData({ metaData }: { metaData?: MetadataType }) {
  if (!metaData || !hasMetadataContent(metaData)) return <EmptyValue />;
  if (metaData.type === 'number')
    return <RenderFieldComponent fieldType="number-integer" value={metaData.value as number} />;
  if (metaData.type === 'url') return <RenderFieldComponent fieldType="string-link" value={metaData.value as string} />;
  if (metaData.type === 'datetime')
    return <RenderFieldComponent fieldType="date-datetime" value={new Date(metaData.value as string).toISOString()} />;
  if (metaData.type === 'DerivedData') return <DataDerivedData metaData={metaData.value as Record<string, unknown>} />;
  return <StringFree />;
}

function DataDerivedData({ metaData }: { metaData?: Record<string, unknown> }) {
  if (!metaData) return null;

  return (
    <div className={cn(subClassName, 'grid-cols-[max-content_1fr] gap-sm')}>
      {Object.entries(metaData).map(([key, value]) => {
        let node: React.ReactNode;
        if (typeof value === 'number') {
          node = <RenderFieldComponent fieldType="number-integer" value={value} />;
        } else if (typeof value === 'boolean') {
          node = <RenderFieldComponent fieldType="boolean-checkbox" value={value} />;
        } else {
          const fieldType = adaptFieldType('String', key);
          node = <RenderFieldComponent fieldType={fieldType} value={(value ?? '-') as string} />;
        }
        return (
          <Fragment key={key}>
            <label className="font-semibold">{key}</label>
            {node}
          </Fragment>
        );
      })}
    </div>
  );
}

function LinkToValue({ value, linkedTo }: { value?: string; linkedTo?: string }) {
  const { t } = useTranslation(['data', 'common']);
  const [isOpen, setIsOpen] = useState(false);
  const options = useOptions();
  const objectDetailQuery = useObjectDetailsQuery(linkedTo, value, isOpen);

  if (!linkedTo || !value) {
    return <EmptyValue />;
  }

  return (
    <div className="grid gap-xs">
      <span className="grid w-fit max-w-full grid-cols-[minmax(0,auto)_auto] items-center gap-2xs">
        <IdChip value={value} />
        <ExpandButton isOpen={isOpen} onClick={() => setIsOpen((prev) => !prev)} aria-label={t('common:expand')} />
      </span>
      {isOpen && (
        <div className={subClassName}>
          {match(objectDetailQuery)
            .with({ isFetching: true }, () => <Spinner className="size-4" />)
            .with({ data: P.not(undefined) }, ({ data }) => (
              <DataFields
                table={linkedTo}
                object={data}
                options={{ mapHeight: 200, showHeader: options?.showHeader }}
                className="max-w-3xl"
              />
            ))
            .otherwise(() => (
              <span className="text-grey-secondary text-s">
                {t('data:viewer.related_object_not_ingested', { tableName: linkedTo, objectId: value })}
              </span>
            ))}
        </div>
      )}
    </div>
  );
}

function ExpandButton({
  isOpen,
  onClick,
  children,
  'aria-label': ariaLabel,
}: {
  isOpen: boolean;
  onClick: () => void;
  children?: ReactNode;
  'aria-label'?: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-label={ariaLabel}
      className="hover:text-purple-primary inline-flex w-fit cursor-pointer items-baseline gap-2xs text-start wrap-anywhere"
      onClick={onClick}
    >
      {children ? <span>{children}</span> : null}
      <Icon
        icon="caret-down"
        className={cn('size-3.5 shrink-0 self-center transition-transform duration-200', isOpen && 'rotate-180')}
      />
    </button>
  );
}
