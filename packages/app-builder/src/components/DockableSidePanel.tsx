import { type ComponentProps, type ReactNode } from 'react';
import { Card, cn } from 'ui-design-system';

/**
 * Full Tailwind class strings so the scanner picks up every container-query breakpoint.
 * Screening details float over narrow layouts. SAR stacks the panel below the editor
 * so the analyst can see both a Question and its target field.
 */
const DOCKABLE_SIDE_PANEL_PLACEMENT = {
  /** Continuous screening review: 3-column layout, 480px panel docks at 1594px on `@container/review`. */
  review:
    'absolute inset-y-0 end-0 z-10 w-[min(480px,100%)] shadow-lg @min-[1594px]/review:static @min-[1594px]/review:w-auto @min-[1594px]/review:shadow-none',
  /** SAR workspace: 2-column layout, 400px panel docks at 1080px on `@container/sar`. */
  sar: 'w-full',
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
 * The parent layout handles docking. Screening uses an overlay on narrower viewports.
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
