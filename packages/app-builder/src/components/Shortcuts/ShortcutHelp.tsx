import { useRef } from 'react';
import { Kbd, type KbdProps, Modal, Typo } from 'ui-design-system';
import { type ShortcutHotkey, useShortcutKeyLabels } from './shortcuts';

export interface ShortcutHelpGroup {
  group: string;
  rows: readonly { name: string; hotkeys: readonly ShortcutHotkey[]; range?: boolean }[];
}

export function ShortcutKeys({
  hotkeys,
  variant = 'default',
  range = false,
}: {
  hotkeys: readonly ShortcutHotkey[];
  variant?: KbdProps['variant'];
  range?: boolean;
}) {
  const keyLabels = useShortcutKeyLabels();
  // A combination takes one key cap, such as ⇧J, so its keys don't read as separate shortcuts.
  const labels = hotkeys.map((hotkey) => comboLabel(keyLabels(hotkey)));
  const first = labels[0];
  const last = labels[labels.length - 1];
  return (
    <span dir="ltr" className="inline-flex items-center gap-xs">
      {range && first !== undefined && last !== undefined ? (
        <>
          <Kbd variant={variant}>{first}</Kbd>
          <span>–</span>
          <Kbd variant={variant}>{last}</Kbd>
        </>
      ) : (
        labels.map((label) => (
          <Kbd key={label} variant={variant}>
            {label}
          </Kbd>
        ))
      )}
    </span>
  );
}

/** `⇧J` from symbols, `Shift J` from named keys. */
function comboLabel(labels: readonly string[]) {
  return labels.join(labels.some((label) => label.length > 1) ? ' ' : '');
}

export function ShortcutHelp<G extends ShortcutHelpGroup>({
  open,
  onOpenChange,
  title,
  closeLabel,
  groups,
  groupLabel,
  rowLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  closeLabel: string;
  groups: readonly G[];
  groupLabel: (group: G['group']) => string;
  rowLabel: (name: G['rows'][number]['name']) => string;
}) {
  const returnFocus = useRef<HTMLElement | null>(null);
  return (
    <Modal.Root open={open} onOpenChange={onOpenChange}>
      <Modal.Content
        size="small"
        aria-describedby={undefined}
        onOpenAutoFocus={() => {
          returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          const previous = returnFocus.current;
          if (!previous?.isConnected) return;
          event.preventDefault();
          previous.focus({ preventScroll: true });
        }}
      >
        <Modal.Title asChild>
          <Typo variant="title2">{title}</Typo>
        </Modal.Title>
        <div className="flex flex-col gap-md p-md">
          {groups.map(({ group, rows }) => (
            <section key={group} className="flex flex-col gap-xs">
              <Typo as="h3" variant="subtitle2" className="text-2xs tracking-wide text-grey-secondary uppercase">
                {groupLabel(group)}
              </Typo>
              <dl className="flex flex-col gap-xs">
                {rows.map(({ name, hotkeys, range }) => (
                  <div key={name} className="flex items-center justify-between gap-md text-small">
                    <dt>{rowLabel(name)}</dt>
                    <dd className="shrink-0">
                      <ShortcutKeys hotkeys={hotkeys} range={range} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
        <Modal.Footer className="justify-start">
          <Modal.FooterButton isCloseButton variant="primary" label={closeLabel}>
            <ShortcutKeys hotkeys={['Escape']} variant="small" />
          </Modal.FooterButton>
        </Modal.Footer>
      </Modal.Content>
    </Modal.Root>
  );
}
