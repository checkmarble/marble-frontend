import { useIsomorphicLayoutEffect } from '@app-builder/utils/hooks/use-isomorphic-layout-effect';
import { type CSSProperties, createContext, type ReactNode, useContext, useRef, useState } from 'react';
import { Collapsible, cn, Typo } from 'ui-design-system';

type StickyStack = {
  offset: number;
  depth: number;
};

const MAX_STICKY_Z_INDEX = 9;
const StickyStackContext = createContext<StickyStack>({ offset: 0, depth: 0 });

function stickyScrollMargin(offset: number): CSSProperties | undefined {
  return offset > 0 ? { scrollMarginTop: offset + 8 } : undefined;
}

/** Keeps an element scrolled into view from landing under the sticky headers above it. */
export function useSarStickyScrollMargin(): CSSProperties | undefined {
  return stickyScrollMargin(useContext(StickyStackContext).offset);
}

function useElementHeight(ref: React.RefObject<HTMLElement | null>, active: boolean): number {
  const [height, setHeight] = useState(0);

  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    if (!active || !element) return;
    const measure = () => {
      // Floor to avoid fractional-pixel gaps between stacked sticky headers.
      const next = Math.floor(element.getBoundingClientRect().height);
      setHeight((previous) => (previous === next ? previous : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, active]);

  return active ? height : 0;
}

type SarCollapsibleProps = {
  variant?: 'default' | 'plain';
  sticky?: boolean;
  subgrid?: boolean;
  as?: 'div' | 'section';
  id?: string;
  ariaLabel?: string;
  toggleId?: string;
  contentId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  titleAs?: 'span' | 'h2' | 'h3' | 'h4';
  headerMeta?: ReactNode;
  headerActions?: ReactNode;
  contentSize?: 'small' | 'xs' | 'null';
  contentClassName?: string;
  children: ReactNode;
};

/**
 * Collapsible section/subheader built on DS `Collapsible` and `Typo`.
 * When `sticky` is enabled and the collapsible is open, its header sticks below any parent
 * sticky headers and publishes the cumulative offset and depth to nested `SarCollapsible` descendants.
 */
export function SarCollapsible({
  variant = 'plain',
  sticky = false,
  subgrid = false,
  as = 'div',
  id,
  ariaLabel,
  toggleId,
  contentId,
  open,
  onOpenChange,
  title,
  titleAs = 'span',
  headerMeta,
  headerActions,
  contentSize,
  contentClassName,
  children,
}: SarCollapsibleProps) {
  const parentStack = useContext(StickyStackContext);
  const headerRef = useRef<HTMLButtonElement>(null);
  const isSticky = sticky && open;
  const headerHeight = useElementHeight(headerRef, isSticky);
  const stickyZIndex = Math.max(1, MAX_STICKY_Z_INDEX - parentStack.depth);
  const nextStack: StickyStack = isSticky
    ? { offset: parentStack.offset + headerHeight, depth: parentStack.depth + 1 }
    : parentStack;

  const resolvedContentSize = contentSize ?? (variant === 'default' ? 'small' : 'null');
  const Container = as;

  return (
    <Collapsible.Container asChild variant={variant} open={open} onOpenChange={onOpenChange}>
      <Container
        id={id}
        aria-label={ariaLabel}
        className={cn(
          variant === 'default' && 'bg-surface-card shrink-0',
          subgrid && 'col-span-full grid grid-cols-subgrid',
        )}
        style={stickyScrollMargin(parentStack.offset)}
      >
        <Collapsible.Title
          ref={headerRef}
          id={toggleId}
          {...(contentId ? { 'aria-controls': contentId } : null)}
          iconPosition="left"
          size={variant === 'default' ? 'small' : 'null'}
          className={cn(
            variant === 'plain' && 'py-xs',
            subgrid && 'col-span-full',
            isSticky && 'bg-surface-card sticky',
            isSticky && variant === 'default' && 'shadow-[0_1.5px_0_0_var(--color-grey-border)]',
          )}
          style={isSticky ? { top: parentStack.offset, zIndex: stickyZIndex } : undefined}
        >
          <div className="flex flex-wrap items-center gap-sm">
            <Typo variant={variant === 'default' ? 'subtitle1' : 'subtitle2'} as={titleAs}>
              {title}
            </Typo>
            {headerMeta}
            {headerActions ? (
              <div className="ms-auto flex flex-wrap items-center justify-end gap-xs">{headerActions}</div>
            ) : null}
          </div>
        </Collapsible.Title>
        {/* Spread only when set: an explicit `undefined` would override the ids Radix links itself. */}
        <Collapsible.Content
          {...(contentId ? { id: contentId } : null)}
          size={resolvedContentSize}
          // The DS wraps the children in a padding div: it has to pass the columns down too.
          className={cn(subgrid && 'col-span-full grid grid-cols-subgrid *:col-span-full *:grid *:grid-cols-subgrid')}
        >
          <StickyStackContext.Provider value={nextStack}>
            {contentClassName ? <div className={contentClassName}>{children}</div> : children}
          </StickyStackContext.Provider>
        </Collapsible.Content>
      </Container>
    </Collapsible.Container>
  );
}
