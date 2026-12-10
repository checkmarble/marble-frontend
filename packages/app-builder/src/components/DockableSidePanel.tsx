import { type ComponentProps, type ReactNode } from 'react';
import { Card, cn } from 'ui-design-system';

/**
 * Full Tailwind class strings so the scanner picks up every container-query breakpoint.
 * Below the breakpoint, the panel detaches and floats over the end edge of its relative container;
 * at or above it, the panel docks into the grid column without an overlay shadow.
 */
const DOCKABLE_SIDE_PANEL_PLACEMENT = {
  /** Continuous screening review: 3-column layout, 480px panel docks at 1594px on `@container/review`. */
  review:
    'absolute inset-y-0 end-0 z-10 w-[min(480px,100%)] shadow-lg @min-[1594px]/review:static @min-[1594px]/review:w-auto @min-[1594px]/review:shadow-none',
  /** SAR workspace: 2-column layout, 400px panel docks at 1080px on `@container/sar`. */
  sar: 'absolute inset-y-0 end-0 z-10 w-[min(400px,100%)] shadow-lg @min-[1080px]/sar:static @min-[1080px]/sar:w-auto @min-[1080px]/sar:shadow-none',
} as const;

export type DockableSidePanelPlacement = keyof typeof DOCKABLE_SIDE_PANEL_PLACEMENT;

type DockableSidePanelProps = Omit<ComponentProps<'aside'>, 'children' | 'color'> & {
  placement?: DockableSidePanelPlacement;
  header: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  headerClassName?: string;
  footerClassName?: string;
  padding?: 'default' | 'none';
};

/**
 * Side panel card with a fixed header, scrollable body slot, and optional footer.
 * With `placement`, it docks into a container-queried grid on wide screens and detaches
 * as an elevated overlay on narrower viewports.
 */
export function DockableSidePanel({
  placement,
  header,
  footer,
  children,
  className,
  headerClassName,
  footerClassName,
  padding = 'default',
  ...props
}: DockableSidePanelProps) {
  return (
    <Card
      as="aside"
      className={cn(
        'flex min-h-0 min-w-0 flex-col overflow-hidden',
        padding === 'none' && 'p-0',
        placement && DOCKABLE_SIDE_PANEL_PLACEMENT[placement],
        className,
      )}
      {...props}
    >
      <header className={cn('shrink-0 border-b border-grey-border', headerClassName)}>{header}</header>
      {children}
      {footer ? (
        <footer className={cn('shrink-0 border-t border-grey-border', footerClassName)}>{footer}</footer>
      ) : null}
    </Card>
  );
}
