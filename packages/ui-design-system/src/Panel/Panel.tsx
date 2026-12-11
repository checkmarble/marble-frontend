import { Slot } from '@radix-ui/react-slot';
import {
  type ComponentPropsWithoutRef,
  type MouseEventHandler,
  type ReactNode,
  useEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { createSharpFactory } from 'sharpstate';
import { match } from 'ts-pattern';
import { Icon, type IconProps } from 'ui-icons';
import { Button, type ButtonAppearance, type ButtonVariant } from '../Button/Button';
import { UnstyledInput } from '../Input/Input';
import { StickyComponent } from '../StickyComponent/StickyComponent';
import { Typo } from '../Typography/Typo';
import { cn } from '../utils';
import { PanelOverlay } from './PanelOverlay';

type PanelSize = 'small' | 'medium' | 'large' | 'xlarge' | 'full' | 'full';

const sizeClasses: Record<PanelSize, string> = {
  small: 'max-w-[calc(100vw_/_3)]',
  medium: 'max-w-[50vw]',
  large: 'max-w-[calc(100vw_*_(2_/_3))]',
  xlarge: 'max-w-[calc(100vw_*_(5_/_6))]',
  full: 'max-w-[calc(100vw_-_3rem)]',
};

type OnOpenChangeFn = (state: boolean) => boolean | void;

const openPanels: symbol[] = [];

interface PanelRootProps {
  children: ReactNode;
  open?: boolean;
  onOpenChange?: OnOpenChangeFn;
}

type PanelSharpInitParams = {
  open: boolean | undefined;
  onOpenChange: OnOpenChangeFn | undefined;
};

export const PanelSharpFactory = createSharpFactory({
  name: 'Panel',
  initializer: (params: PanelSharpInitParams) => {
    const isControlled = params.open !== undefined;

    return {
      isOpen: !!params.open,
      onOpenChange: params.onOpenChange,
      isControlled,
    };
  },
}).withActions({
  open(api) {
    if (api.value.isControlled) {
      api.value.onOpenChange?.(true);
    } else {
      api.value.isOpen = true;
    }
  },
  close(api) {
    if (api.value.onOpenChange?.(false) === false) {
      return;
    }

    if (!api.value.isControlled) {
      api.value.isOpen = false;
    }
  },
});

function PanelRoot({ children, open, onOpenChange }: PanelRootProps) {
  const sharp = PanelSharpFactory.createSharp({
    open,
    onOpenChange,
  });

  useEffect(() => {
    if (!sharp.value.isControlled && open !== undefined) {
      console.warn(`Panel was initialized as uncontrolled but has its value change to ${open}`);
    }
    sharp.value.isOpen = !!open;
  }, [sharp, open]);

  useEffect(() => {
    sharp.value.onOpenChange = onOpenChange;
  }, [onOpenChange, sharp]);

  return <PanelSharpFactory.Provider value={sharp}>{children}</PanelSharpFactory.Provider>;
}

interface PanelTriggerProps extends Omit<ComponentPropsWithoutRef<'button'>, 'onClick'> {
  asChild?: boolean;
  onClick?: MouseEventHandler<HTMLElement>;
}

const PanelTrigger = function PanelTrigger({
  ref,
  asChild,
  onClick,
  ...props
}: PanelTriggerProps & { ref?: React.Ref<HTMLButtonElement> }) {
  const sharp = PanelSharpFactory.useSharp();
  const Comp = asChild ? Slot : 'button';

  const handleClick: MouseEventHandler<HTMLElement> = (event) => {
    onClick?.(event);
    if (!event.defaultPrevented) {
      sharp.actions.open();
    }
  };

  return <Comp ref={ref} type={asChild ? undefined : 'button'} {...props} onClick={handleClick} />;
};

interface PanelContainerProps {
  children: ReactNode;
  className?: string;
  size?: PanelSize;
  'aria-label'?: string;
}

const subscribeNoop = () => () => undefined;

function PanelContainer({ children, className, size = 'small', 'aria-label': ariaLabel }: PanelContainerProps) {
  const sharp = PanelSharpFactory.useSharp();

  // The portal targets document.body, which only exists once hydrated: a panel open on load must not render during SSR.
  const isHydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  if (!isHydrated || !sharp.value.isOpen) {
    return null;
  }

  return (
    <PanelContainerPortal className={className} size={size} aria-label={ariaLabel}>
      {children}
    </PanelContainerPortal>
  );
}

function PanelContainerPortal({ children, className, size = 'small', 'aria-label': ariaLabel }: PanelContainerProps) {
  const sharp = PanelSharpFactory.useSharp();
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useRef(Symbol('panel'));

  useEffect(() => {
    const id = panelId.current;
    openPanels.push(id);
    const handleKeyDown = (event: KeyboardEvent) => {
      // A layer opened inside the panel (popover, menu, drag in progress) handles Escape first.
      // Only the topmost panel closes: a nested panel mounts after its parent, so it is last on the stack.
      if (event.key === 'Escape' && !event.defaultPrevented && openPanels[openPanels.length - 1] === id) {
        sharp.actions.close();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const index = openPanels.indexOf(id);
      if (index !== -1) openPanels.splice(index, 1);
    };
  }, [sharp]);

  // Focus trap = when panel is open, pressing Tab keeps focus inside the panel
  // (can't tab to elements behind it).
  // It's an accessibility best practice for modals/dialogs
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // Queried on each use: the panel content changes after mount (data loads, sections open).
    const getFocusableElements = () =>
      panel.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');

    const handleTabKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;

      const focusableElements = getFocusableElements();
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (event.shiftKey) {
        if (document.activeElement === firstElement) {
          lastElement?.focus();
          event.preventDefault();
        }
      } else {
        if (document.activeElement === lastElement) {
          firstElement?.focus();
          event.preventDefault();
        }
      }
    };

    // Focus first element on mount
    getFocusableElements()[0]?.focus();

    panel.addEventListener('keydown', handleTabKey);
    return () => {
      panel.removeEventListener('keydown', handleTabKey);
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-20">
      <PanelOverlay />
      <div
        ref={panelRef}
        className={cn(
          'fixed inset-y-0 z-20 end-0 bg-surface-card border-l border-grey-border w-full flex flex-col not-motion-reduce:animate-slide-right-fade-in rtl:not-motion-reduce:animate-slide-left-fade-in overflow-y-auto',
          sizeClasses[size],
          className,
        )}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

interface PanelHeaderProps {
  children: ReactNode;
  className?: string;
}

function PanelHeader({ children, className }: PanelHeaderProps) {
  const sharp = PanelSharpFactory.useSharp();

  return (
    <StickyComponent sentinelClassName="h-0 top-0">
      <div
        className={cn(
          'sticky top-0 -m-lg mb-0 p-lg flex gap-md items-center bg-surface-card z-1 border-b border-transparent sentinel-intersect:border-grey-border sentinel-intersect:shadow-sticky-top',
        )}
      >
        <Icon
          icon="x"
          className="size-6 cursor-pointer text-grey-secondary hover:text-grey-primary"
          onClick={sharp.actions.close}
          aria-label="Close panel"
        />
        <Typo as="div" variant="title2" className={cn('grow', className)}>
          {children}
        </Typo>
      </div>
    </StickyComponent>
  );
}

type PanelHeaderInputProps = React.ComponentPropsWithoutRef<'input'>;

const PanelHeaderInput = function PanelHeaderInput({
  ref,
  className,
  ...props
}: PanelHeaderInputProps & { ref?: React.Ref<HTMLInputElement> }) {
  return (
    <UnstyledInput
      ref={ref}
      autoFocus
      className="field-sizing-content min-w-25 max-w-100 text-h2 font-semibold h-6 border-b border-transparent focus:border-grey-primary outline-none"
      {...props}
    />
  );
};

interface PanelContentProps {
  children: ReactNode;
  className?: string;
}

function PanelContent({ children, className }: PanelContentProps) {
  return <div className={cn('relative flex min-h-screen min-w-0 grow flex-col p-lg', className)}>{children}</div>;
}

interface PanelFooterProps {
  children: ReactNode;
  className?: string;
}

function PanelFooter({ children, className }: PanelFooterProps) {
  return (
    <StickyComponent inFlow="after" sentinelClassName="top-lg -translate-y-2xs">
      <div
        className={cn(
          'sticky flex justify-end gap-sm bottom-0 bg-surface-card -m-lg mt-auto p-lg border-t border-transparent sentinel-intersect:border-grey-border sentinel-intersect:shadow-sticky-bottom',
          className,
        )}
      >
        {children}
      </div>
    </StickyComponent>
  );
}

type PanelButtonVariant = Extract<ButtonVariant, 'primary' | 'destructive' | 'secondary'> | 'primary-outline';

type PanelFooterButtonProps = Omit<React.ComponentPropsWithoutRef<typeof Button>, 'variant' | 'appearance' | 'size'> & {
  label: string;
  variant?: PanelButtonVariant;
  isCloseButton?: boolean;
  isLoading?: boolean;
  leadingIcon?: IconProps['icon'];
  trailingIcon?: IconProps['icon'];
  children?: ReactNode;
};

const PanelFooterButton = function PanelFooterButton({
  ref,
  variant,
  isCloseButton,
  isLoading,
  leadingIcon,
  trailingIcon,
  disabled,
  label,
  children,
  className,
  onClick,
  ...props
}: PanelFooterButtonProps & { ref?: React.Ref<HTMLButtonElement> }) {
  const sharp = PanelSharpFactory.useSharp();

  const { variant: buttonVariant, appearance } = match(variant)
    .with('secondary', () => ({
      variant: 'secondary' as ButtonVariant,
      appearance: 'stroked' as ButtonAppearance,
    }))
    .with('destructive', () => ({
      variant: 'destructive' as ButtonVariant,
      appearance: 'filled' as ButtonAppearance,
    }))
    .with('primary-outline', () => ({
      variant: 'primary' as ButtonVariant,
      appearance: 'stroked' as ButtonAppearance,
    }))
    .otherwise(() => ({
      variant: (isCloseButton ? (variant ?? 'secondary') : 'primary') as ButtonVariant,
      appearance: (isCloseButton && variant !== 'primary' ? 'stroked' : 'filled') as ButtonAppearance,
    }));

  return (
    <Button
      ref={ref}
      variant={buttonVariant}
      appearance={appearance}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      aria-disabled={disabled || isLoading || undefined}
      size="medium"
      className={cn(isLoading && 'pointer-events-none', className)}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented && isCloseButton) {
          sharp.actions.close();
        }
      }}
      {...props}
    >
      {leadingIcon ? (
        isLoading ? (
          <Icon icon="spinner" className="size-4 animate-spin" />
        ) : (
          <Icon icon={leadingIcon} className="size-4" />
        )
      ) : null}
      {label}
      {children}
      {trailingIcon ? (
        isLoading && !leadingIcon ? (
          <Icon icon="spinner" className="size-4 animate-spin" />
        ) : (
          <Icon icon={trailingIcon} className="size-4" />
        )
      ) : null}
      {isLoading && !leadingIcon && !trailingIcon ? <Icon icon="spinner" className="size-4 animate-spin" /> : null}
    </Button>
  );
};

export const Panel = {
  Root: PanelRoot,
  Trigger: PanelTrigger,
  Container: PanelContainer,
  Content: PanelContent,
  Header: PanelHeader,
  HeaderInput: PanelHeaderInput,
  Footer: PanelFooter,
  FooterButton: PanelFooterButton,
};
