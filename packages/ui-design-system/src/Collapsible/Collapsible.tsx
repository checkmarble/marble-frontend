import {
  type CollapsibleContentProps,
  type CollapsibleProps,
  Content,
  type CollapsibleTriggerProps as RadixCollapsibleProps,
  Root,
  Trigger,
} from '@radix-ui/react-collapsible';
import { cva, type VariantProps } from 'class-variance-authority';
import { createContext, useContext } from 'react';
import { Icon } from 'ui-icons';
import { cn } from '../utils';

const HeadlessCollapsibleRoot = Root;
const HeadlessCollapsibleTrigger = Trigger;
const HeadlessCollapsibleContent = ({ children }: { children?: React.ReactNode }) => {
  return (
    <Content className="radix-state-open:animate-slide-down radix-state-closed:animate-slide-up overflow-hidden">
      {children}
    </Content>
  );
};

export const HeadlessCollapsible = {
  Root: HeadlessCollapsibleRoot,
  Trigger: HeadlessCollapsibleTrigger,
  Content: HeadlessCollapsibleContent,
};

const collapsibleContainer = cva('flex w-full flex-col', {
  variants: {
    variant: {
      default: 'border-grey-border overflow-clip rounded-lg border',
      plain: '',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

type CollapsibleVariant = NonNullable<VariantProps<typeof collapsibleContainer>['variant']>;

const CollapsibleContext = createContext<CollapsibleVariant>('default');

const CollapsibleContainer = function CollapsibleContainer({
  ref,
  className,
  variant = 'default',
  ...props
}: CollapsibleProps & VariantProps<typeof collapsibleContainer> & { ref?: React.Ref<HTMLDivElement> }) {
  const resolvedVariant: CollapsibleVariant = variant ?? 'default';
  return (
    <CollapsibleContext.Provider value={resolvedVariant}>
      <HeadlessCollapsibleRoot
        defaultOpen={true}
        ref={ref}
        className={cn(collapsibleContainer({ variant: resolvedVariant }), className)}
        {...props}
      />
    </CollapsibleContext.Provider>
  );
};

const collapsibleSize = {
  default: 'p-md lg:p-lg',
  small: 'p-md',
  xs: 'p-xs',
  null: 'p-0',
};

const collapsibleTitle = cva('group flex cursor-pointer items-center justify-between', {
  variants: {
    variant: {
      default: 'gap-md font-semibold',
      plain: 'gap-sm',
    },
    size: collapsibleSize,
  },
  defaultVariants: {
    variant: 'default',
    size: 'default',
  },
});

const collapsibleContentWrapper = cva(
  'radix-state-open:animate-slide-down radix-state-closed:animate-slide-up overflow-clip',
  {
    variants: {
      variant: {
        default: 'border-grey-border border-t',
        plain: '',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

const collapsibleContent = cva('', {
  variants: {
    size: collapsibleSize,
  },
  defaultVariants: {
    size: 'default',
  },
});

type CollapsibleTriggerProps = Omit<VariantProps<typeof collapsibleTitle>, 'variant'> & RadixCollapsibleProps;

const CollapsibleTitle = function CollapsibleTitle({
  ref,
  className,
  children,
  size,
  iconPosition = 'right',
  ...props
}: CollapsibleTriggerProps & {
  iconPosition?: 'hidden' | 'left' | 'right';
  ref?: React.Ref<HTMLButtonElement>;
}) {
  const variant = useContext(CollapsibleContext);
  const resolvedSize = size ?? (variant === 'plain' ? 'null' : 'default');
  return (
    <HeadlessCollapsibleTrigger
      ref={ref}
      className={cn(collapsibleTitle({ variant, size: resolvedSize }), className)}
      asChild
      {...props}
    >
      <div
        className={cn(
          'focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-purple-primary',
          iconPosition === 'left' && 'grid grid-cols-[auto_1fr]',
        )}
      >
        {iconPosition === 'left' ? (
          <>
            <Icon
              icon="smallarrow-up"
              aria-hidden
              className={cn(
                'group-radix-state-open:rotate-180 shrink-0 rounded-sm transition-transform duration-200',
                variant === 'plain' ? 'size-5' : 'size-6 self-start',
              )}
            />
            <div className="min-w-0">{children}</div>
          </>
        ) : (
          children
        )}
        {iconPosition === 'right' && (
          <Icon
            icon="smallarrow-up"
            aria-hidden
            className="border-grey-border group-radix-state-open:rotate-180 size-6 shrink-0 rounded-sm border transition-transform duration-200"
          />
        )}
      </div>
    </HeadlessCollapsibleTrigger>
  );
};

const CollapsibleContent = function CollapsibleContent({
  ref,
  children,
  className,
  size,
  ...props
}: VariantProps<typeof collapsibleContent> & CollapsibleContentProps & { ref?: React.Ref<HTMLDivElement> }) {
  const variant = useContext(CollapsibleContext);
  const resolvedSize = size ?? (variant === 'plain' ? 'null' : 'default');
  return (
    <Content className={cn(collapsibleContentWrapper({ variant }), className)} {...props} ref={ref}>
      <div className={collapsibleContent({ size: resolvedSize })}>{children}</div>
    </Content>
  );
};

export const Collapsible = {
  Container: CollapsibleContainer,
  Title: CollapsibleTitle,
  Content: CollapsibleContent,
};
