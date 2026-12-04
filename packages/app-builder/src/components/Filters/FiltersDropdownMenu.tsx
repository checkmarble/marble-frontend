// biome-ignore lint/style/noRestrictedImports: legacy, migrate to MenuCommand
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { cn } from 'ui-design-system';

const FiltersDropdownMenuContent = function FiltersDropdownMenuContent({
  ref,
  className,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenu.Content> & { ref?: React.Ref<HTMLDivElement> }) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        ref={ref}
        className={cn(
          'animate-slideUpAndFade bg-surface-card border-grey-border rounded-sm border shadow-md will-change-[transform,opacity]',
          className,
        )}
        side="bottom"
        align="start"
        sideOffset={8}
        {...props}
      >
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  );
};

const FiltersDropdownMenuItem = function FiltersDropdownMenuItem({
  ref,
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenu.Item> & { ref?: React.Ref<HTMLDivElement> }) {
  return (
    <DropdownMenu.Item
      ref={ref}
      className={cn(
        'radix-highlighted:bg-purple-background-light flex flex-row gap-sm rounded-sm p-sm outline-hidden transition-colors',
        className,
      )}
      {...props}
    />
  );
};

export const FiltersDropdownMenu = {
  Root: DropdownMenu.Root,
  Trigger: DropdownMenu.Trigger,
  Content: FiltersDropdownMenuContent,
  Item: FiltersDropdownMenuItem,
};
