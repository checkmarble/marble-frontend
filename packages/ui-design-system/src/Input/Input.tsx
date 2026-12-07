import { cva, VariantProps } from 'class-variance-authority';
import { KeyboardEvent, useEffect, useState } from 'react';
import { Icon, type IconName } from 'ui-icons';
import { useFormatLanguage } from '../contexts/FormattingContext';
import { cn } from '../utils';

export const inputClassName = cva(
  [
    'peer min-w-10 size-full rounded-md text-small font-medium outline-hidden border',
    // Light mode
    'bg-surface-card text-grey-primary placeholder:text-grey-placeholder data-placeholder-shown:text-grey-placeholder disabled:bg-grey-background disabled:text-grey-disabled is-[input]:read-only:bg-grey-background-light data-read-only:bg-grey-background-light focus:not-data-read-only:border-purple-primary focus:is-[input]:not-read-only:border-purple-primary',
    // Dark mode
    'dark:bg-transparent dark:text-grey-primary dark:disabled:bg-transparent',
  ],
  {
    variants: {
      borderColor: {
        'greyfigma-90': 'border-grey-border dark:border-grey-border',
        'redfigma-87': 'border-red-secondary',
        'redfigma-47': 'border-red-primary',
      },
      size: {
        small: 'h-6 px-xs py-2xs',
        medium: 'h-8 p-sm',
        large: 'h-10 p-sm',
      },
    },
    defaultVariants: {
      borderColor: 'greyfigma-90',
      size: 'large',
    },
  },
);

export const inputPaddingsClassName = cva('', {
  variants: {
    size: {
      small: '',
      medium: '',
      large: '',
    },
    hasStartIcon: {
      true: '',
      false: null,
    },
    hasEndIcon: {
      true: '',
      false: null,
    },
  },
  compoundVariants: [
    {
      hasStartIcon: true,
      size: 'small',
      className: 'ps-6',
    },
    {
      hasStartIcon: true,
      size: 'medium',
      className: 'ps-8',
    },
    {
      hasStartIcon: true,
      size: 'large',
      className: 'ps-8',
    },
    {
      hasEndIcon: true,
      size: 'small',
      className: 'pe-6',
    },
    {
      hasEndIcon: true,
      size: 'medium',
      className: 'pe-8',
    },
    {
      hasEndIcon: true,
      size: 'large',
      className: 'pe-8',
    },
  ],
  defaultVariants: {
    hasStartIcon: false,
    hasEndIcon: false,
  },
});

export const inputIconClassName = cva('absolute shrink-0 text-grey-secondary peer-focus:text-grey-primary', {
  variants: {
    inputSize: {
      small: 'size-4 top-1',
      medium: 'size-4 top-2',
      large: 'size-4 top-3',
    },
    placement: {
      start: '',
      end: '',
    },
  },
  compoundVariants: [
    {
      placement: 'start',
      inputSize: 'small',
      className: 'start-xs ms-px',
    },
    {
      placement: 'start',
      inputSize: 'medium',
      className: 'start-sm mx-px',
    },
    {
      placement: 'start',
      inputSize: 'large',
      className: 'start-sm ms-px',
    },
    {
      placement: 'end',
      inputSize: 'small',
      className: 'end-xs me-px',
    },
    {
      placement: 'end',
      inputSize: 'medium',
      className: 'end-sm me-px',
    },
    {
      placement: 'end',
      inputSize: 'large',
      className: 'end-sm me-px',
    },
  ],
  defaultVariants: {
    inputSize: 'large',
  },
});

const numberInputColorClassName = cva('', {
  variants: {
    color: {
      primary: 'text-grey-primary dark:text-grey-primary',
      purple: 'text-purple-primary dark:text-purple-primary',
      blue: 'text-blue-58 dark:text-blue-58',
      green: 'text-green-primary dark:text-green-primary',
      yellow: 'text-yellow-primary dark:text-yellow-primary',
      orange: 'text-orange-primary dark:text-orange-primary',
      red: 'text-red-primary dark:text-red-primary',
    },
  },
});

type BaseInputProps = React.ComponentPropsWithoutRef<'input'> & {
  enablePasswordManagers?: boolean;
};

export const UnstyledInput = function UnstyledInput({
  ref,
  enablePasswordManagers,
  ...props
}: BaseInputProps & { ref?: React.Ref<HTMLInputElement> }) {
  return (
    <input
      ref={ref}
      {...props}
      {...(!enablePasswordManagers && {
        'data-1p-ignore': 'true', // 1password
        'data-lpignore': 'true', // lastpass
        'data-bwignore': 'true', // bitwarden
        'data-form-type': 'other', // used by dashlane, tells it to ignore this field for password saving
      })}
    />
  );
};

type InputProps = Omit<BaseInputProps, 'size'> &
  VariantProps<typeof inputClassName> & {
    inputClassName?: string;
    startAdornment?: IconName;
    startAdornmentClassName?: string;
    startAdornmentAriaLabel?: string;
    endAdornment?: IconName;
    onEnterKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
    onStartAdornmentClick?: () => void;
    onEndAdornmentClick?: () => void;
  };

export const Input = function Input({
  ref,
  className,
  dir,
  inputClassName: actualInputClassName,
  startAdornment,
  startAdornmentClassName,
  startAdornmentAriaLabel,
  endAdornment,
  size = 'large',
  borderColor = 'greyfigma-90',
  onEnterKeyDown,
  onStartAdornmentClick,
  onEndAdornmentClick,
  ...props
}: InputProps & { ref?: React.Ref<HTMLInputElement> }) {
  const startIconClassName = cn(inputIconClassName({ inputSize: size, placement: 'start' }));
  const endIconClassName = cn(inputIconClassName({ inputSize: size, placement: 'end' }));

  return (
    <div className={cn('relative', className)} dir={dir}>
      <UnstyledInput
        ref={ref}
        dir={dir}
        className={cn(
          inputClassName({ borderColor, size }),
          inputPaddingsClassName({
            hasStartIcon: !!startAdornment || !!startAdornmentClassName,
            hasEndIcon: !!endAdornment,
            size,
          }),
          actualInputClassName,
        )}
        // className="order-2 h-4 grow outline-none placeholder:text-grey-disabled"
        {...props}
        onKeyDown={
          onEnterKeyDown || props.onKeyDown
            ? (e) => {
                if (e.key === 'Enter' && onEnterKeyDown) {
                  onEnterKeyDown(e);
                  return;
                }
                if (props.onKeyDown) {
                  props.onKeyDown(e);
                }
              }
            : undefined
        }
      />
      {/* Order matter, for peer to work */}
      {startAdornment || startAdornmentClassName ? (
        onStartAdornmentClick && startAdornment ? (
          <button
            type="button"
            disabled={props.disabled || props.readOnly}
            className={cn(startIconClassName, 'cursor-pointer', startAdornmentClassName)}
            aria-label={startAdornmentAriaLabel}
            onClick={onStartAdornmentClick}
          >
            <Icon icon={startAdornment} className="size-full" />
          </button>
        ) : (
          <span
            className={cn(
              'pointer-events-none flex items-center justify-center',
              startIconClassName,
              startAdornmentClassName,
            )}
            role={startAdornmentAriaLabel ? 'img' : undefined}
            aria-label={startAdornmentAriaLabel}
            aria-hidden={startAdornmentAriaLabel ? undefined : true}
          >
            {startAdornment ? <Icon icon={startAdornment} className="size-full" /> : null}
          </span>
        )
      ) : null}
      {endAdornment ? (
        onEndAdornmentClick ? (
          <button
            type="button"
            disabled={props.disabled || props.readOnly}
            className={cn(endIconClassName, 'cursor-pointer')}
            onClick={onEndAdornmentClick}
          >
            <Icon icon={endAdornment} className="size-full" />
          </button>
        ) : (
          <Icon icon={endAdornment} className={cn('pointer-events-none', endIconClassName)} />
        )
      ) : null}
    </div>
  );
};

type NumberInputColor = NonNullable<VariantProps<typeof numberInputColorClassName>['color']>;

type NumberInputColorThreshold = {
  threshold: number;
  comparison: '>' | '>=' | '<' | '<=';
  color: NumberInputColor;
};

type NumberInputColorByValue = {
  thresholds: readonly NumberInputColorThreshold[];
  defaultColor: NumberInputColor;
};

type NumberInputProps = Omit<InputProps, 'onChange' | 'value' | 'onEnterKeyDown'> & {
  onEnterKeyDown?: (value: number) => void;
  /** Show a plus or minus icon for the value's sign. Zero shows an empty placeholder. Typing `+` or `-` updates the icon. */
  forceSign?: boolean;
  /** Fractional digits to keep. `0` (the default) accepts integers only. Values above `10` are capped. */
  decimalPrecision?: number;
  /** Apply the color from the first matching threshold, or `defaultColor` when none match. */
  colorByValue?: NumberInputColorByValue;
} & (
    | { nullable?: false; value: number; onChange: (value: number) => void }
    /** `null` shows an empty field, clearing the field calls `onChange(null)`, and text that is not a number is ignored. */
    | { nullable: true; value: number | null; onChange: (value: number | null) => void }
  );

type NumberInputSign = '+' | '-';

const numberInputSignIconClassName = cva(
  'top-1/2 -translate-y-1/2 rounded-sm bg-grey-background text-grey-primary dark:bg-grey-background-light',
  {
    variants: {
      size: {
        small: 'size-4',
        medium: 'size-5',
        large: 'size-6',
      },
    },
    defaultVariants: {
      size: 'large',
    },
  },
);

const numberInputSignPaddingClassName = cva('', {
  variants: {
    size: {
      small: '',
      medium: 'ps-9',
      large: 'ps-10',
    },
  },
  defaultVariants: {
    size: 'large',
  },
});

function getNumberInputSign(value: number): NumberInputSign {
  return value < 0 ? '-' : '+';
}

function applyNumberInputSign(value: number, sign: NumberInputSign) {
  return sign === '-' ? -Math.abs(value) : Math.abs(value);
}

const MAX_NUMBER_INPUT_DECIMAL_PRECISION = 10;

function clampDecimalPrecision(precision: number) {
  if (!Number.isFinite(precision)) return 0;
  return Math.min(MAX_NUMBER_INPUT_DECIMAL_PRECISION, Math.max(0, Math.trunc(precision)));
}

function formatNumberInputValue(value: number, forceSign: boolean, language: string, decimalPrecision: number) {
  return Intl.NumberFormat(language, {
    maximumFractionDigits: decimalPrecision,
    useGrouping: false,
    signDisplay: forceSign ? 'never' : 'auto',
  }).format(value);
}

function fractionDigitCount(value: string) {
  return value.replace(',', '.').split('.')[1]?.length ?? 0;
}

function parseNumberInputValue(value: string, decimalPrecision: number) {
  if (decimalPrecision === 0) return parseInt(value, 10);
  const parsed = parseFloat(value.replace(',', '.'));
  if (Number.isNaN(parsed)) return parsed;
  return Number(parsed.toFixed(decimalPrecision));
}

function matchesNumberInputThreshold(value: number, { comparison, threshold }: NumberInputColorThreshold) {
  switch (comparison) {
    case '>':
      return value > threshold;
    case '>=':
      return value >= threshold;
    case '<':
      return value < threshold;
    case '<=':
      return value <= threshold;
  }
}

function getNumberInputColor(value: number, colorByValue: NumberInputColorByValue | undefined) {
  if (!colorByValue) return undefined;

  return (
    colorByValue.thresholds.find((colorThreshold) => matchesNumberInputThreshold(value, colorThreshold))?.color ??
    colorByValue.defaultColor
  );
}
/**
 * A number input component that allows the user to input a number.
 * @param ref - The ref to the input element.
 * @param colorByValue - The color to apply to the input based on the value.
 * @param forceSign - Whether to show the sign icon (for score value).
 * @param inputClassName - The class name to apply to the input element.
 * @param size - The size of the input (small, medium, large = default).
 * @param startAdornment - The start adornment to show (icon, overrided if forceSign = true).
 * @param startAdornmentAriaLabel - The aria label for the start adornment.
 * @param startAdornmentClassName - The class name to apply to the start adornment. (overrided if forceSign = true))
 */
export const NumberInput = function NumberInput({
  ref,
  colorByValue,
  forceSign = false,
  decimalPrecision: decimalPrecisionProp = 0,
  inputClassName,
  nullable,
  onChange: onChangeProp,
  onKeyDown,
  value,
  onEnterKeyDown,
  size = 'large',
  startAdornment,
  startAdornmentAriaLabel,
  startAdornmentClassName,
  ...props
}: NumberInputProps & { ref?: React.Ref<HTMLInputElement> }) {
  const language = useFormatLanguage();
  const decimalPrecision = clampDecimalPrecision(decimalPrecisionProp);
  const onChange = onChangeProp as (value: number | null) => void;
  const [internalValue, setInternalValue] = useState(() =>
    value === null ? '' : formatNumberInputValue(value, forceSign, language, decimalPrecision),
  );
  const [sign, setSign] = useState<NumberInputSign>(() => getNumberInputSign(value ?? 0));
  const valueColor = value === null ? undefined : getNumberInputColor(value, colorByValue);
  const parsedInternalValue = parseNumberInputValue(internalValue, decimalPrecision);
  const showForceSignIcon = forceSign && !isNaN(parsedInternalValue) && parsedInternalValue !== 0;

  useEffect(() => {
    if (value === null) {
      setInternalValue('');
      return;
    }
    const newInternalValue = formatNumberInputValue(value, forceSign, language, decimalPrecision);
    setInternalValue((currentValue) => {
      if (currentValue === newInternalValue) return currentValue;
      // Keep an in-progress decimal ("1.") when it still represents the committed value.
      if (decimalPrecision > 0 && fractionDigitCount(currentValue) <= decimalPrecision) {
        const parsed = parseFloat(currentValue.replace(',', '.'));
        const displayed = forceSign ? Math.abs(value) : value;
        if (!Number.isNaN(parsed) && parsed === displayed) return currentValue;
      }
      return newInternalValue;
    });
    if (value !== 0) {
      setSign(getNumberInputSign(value));
    }
  }, [decimalPrecision, forceSign, language, value]);

  return (
    <Input
      ref={ref}
      {...props}
      dir="ltr"
      size={size}
      startAdornment={showForceSignIcon ? (sign === '-' ? 'minus' : 'plus') : forceSign ? undefined : startAdornment}
      startAdornmentAriaLabel={showForceSignIcon ? sign : forceSign ? undefined : startAdornmentAriaLabel}
      startAdornmentClassName={
        forceSign
          ? cn(numberInputSignIconClassName({ size }), numberInputColorClassName({ color: valueColor }))
          : startAdornmentClassName
      }
      inputClassName={cn(
        inputClassName,
        forceSign && numberInputSignPaddingClassName({ size }),
        numberInputColorClassName({ color: valueColor }),
      )}
      inputMode={decimalPrecision > 0 ? 'decimal' : props.inputMode}
      value={internalValue}
      onChange={(e) => {
        const inputValue = e.target.value;
        if (nullable && inputValue.trim() === '') {
          setInternalValue('');
          onChange(null);
          return;
        }
        // Text that is not a number would leave a stale null (a reset) behind it, so it is ignored.
        if (nullable && isNaN(parseNumberInputValue(inputValue, decimalPrecision))) return;
        if (!forceSign) {
          setInternalValue(inputValue);
          const inputNumberValue = parseNumberInputValue(inputValue, decimalPrecision);
          if (!isNaN(inputNumberValue)) {
            onChange(inputNumberValue);
          }
          return;
        }

        const nextSign: NumberInputSign = inputValue.includes('-') ? '-' : inputValue.includes('+') ? '+' : sign;
        const unsignedValue = inputValue.replaceAll('+', '').replaceAll('-', '');
        setSign(nextSign);
        setInternalValue(unsignedValue);

        const inputNumberValue = parseNumberInputValue(unsignedValue, decimalPrecision);
        if (!isNaN(inputNumberValue)) {
          const signedValue = applyNumberInputSign(inputNumberValue, nextSign);
          if (signedValue !== value) {
            onChange(signedValue);
          }
        }
      }}
      onKeyDown={(e) => {
        if (forceSign && (e.key === '+' || e.key === '-')) {
          e.preventDefault();
          const nextSign: NumberInputSign = e.key === '-' ? '-' : '+';
          setSign(nextSign);
          const inputNumberValue = parseNumberInputValue(internalValue, decimalPrecision);
          if (!isNaN(inputNumberValue)) {
            const signedValue = applyNumberInputSign(inputNumberValue, nextSign);
            if (signedValue !== value) {
              onChange(signedValue);
            }
          }
        }
        onKeyDown?.(e);
      }}
      onEnterKeyDown={
        onEnterKeyDown
          ? (e) => {
              const inputNumberValue = parseNumberInputValue(internalValue, decimalPrecision);
              if (!isNaN(inputNumberValue)) {
                onEnterKeyDown(forceSign ? applyNumberInputSign(inputNumberValue, sign) : inputNumberValue);
              }
            }
          : undefined
      }
    />
  );
};

type SearchInputProps = Omit<
  InputProps,
  | 'onChange'
  | 'value'
  | 'startAdornment'
  | 'endAdornment'
  | 'onEnterKeyDown'
  | 'onStartAdornmentClick'
  | 'onEndAdornmentClick'
> & {
  value: string;
  onChange: (value: string) => void;
  onEnterKeyDown?: (value: string) => void;
};

export const SearchInput = function SearchInput({
  ref,
  onChange,
  onSubmit,
  value,
  onEnterKeyDown,
  ...props
}: SearchInputProps & { ref?: React.Ref<HTMLInputElement> }) {
  const isInert = props.disabled || props.readOnly;

  return (
    <Input
      ref={ref}
      {...props}
      type="text"
      startAdornment="search"
      endAdornment={value.length > 0 ? 'x' : undefined}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      onEnterKeyDown={
        onEnterKeyDown
          ? (e) => {
              onEnterKeyDown(value);
            }
          : undefined
      }
      onEndAdornmentClick={
        !isInert
          ? () => {
              onChange('');
            }
          : undefined
      }
    />
  );
};
