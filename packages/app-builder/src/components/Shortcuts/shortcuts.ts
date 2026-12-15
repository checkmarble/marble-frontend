import {
  type RegisterableHotkey,
  type UseHotkeyDefinition,
  useFormatForDisplay,
  useHotkeys,
} from '@tanstack/react-hotkeys';
import { useCallback } from 'react';

interface Shortcut {
  hotkey: RegisterableHotkey;
  action: () => void;
  enabled?: boolean;
  when?: () => boolean;
  allowInModal?: boolean;
  /** Leave the key to a focused button or link, such as Enter on Cancel. Elements marked `data-shortcut-target` don't count. */
  yieldToControls?: boolean;
  allowWhileTyping?: boolean;
}

export type ShortcutHotkey = Extract<RegisterableHotkey, string | { key: string }>;

const TYPING_TARGETS =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="listbox"]';
const OPEN_MODALS = '[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"], dialog[open]';
const OPEN_RADIX_DIALOGS = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]';

// Radix dialogs leave out aria-modal, and its popovers share their role inside a popper wrapper.
function isDialogOpen(): boolean {
  if (document.querySelector(OPEN_MODALS)) return true;
  return [...document.querySelectorAll(OPEN_RADIX_DIALOGS)].some(
    (dialog) => !dialog.closest('[data-radix-popper-content-wrapper]'),
  );
}

export function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(TYPING_TARGETS) !== null;
}

/** Keep the beta dependency and all registration and formatting integration behind this seam. */
export function useShortcuts(shortcuts: readonly Shortcut[], enabled = true) {
  const definitions: UseHotkeyDefinition[] = [];
  for (const shortcut of shortcuts) {
    const callback = (event: KeyboardEvent) => {
      const target = event.target;
      if (event.isComposing || event.defaultPrevented) return;
      // A character key fires on that character only. The library also matches the key at its US
      // position, so French layouts would toggle the list with ^, which sits where [ does.
      if (typeof shortcut.hotkey === 'object' && 'key' in shortcut.hotkey && event.key !== shortcut.hotkey.key) return;
      if (!shortcut.allowWhileTyping && isTypingTarget(target)) return;
      if (
        shortcut.yieldToControls &&
        target instanceof Element &&
        target.closest('button, a[href], [role="button"]') &&
        !target.closest('[data-shortcut-target]')
      )
        return;
      if (!shortcut.allowInModal && isDialogOpen()) return;
      if (shortcut.when && !shortcut.when()) return;
      event.preventDefault();
      shortcut.action();
    };
    const options = {
      enabled: enabled && (shortcut.enabled ?? true),
      // The library skips Enter and Space on every focused button. The guard above already leaves them
      // to controls, so a focused card can still pass them on.
      ...(shortcut.yieldToControls || shortcut.allowWhileTyping ? { ignoreInputs: false } : {}),
    };
    definitions.push({ hotkey: shortcut.hotkey, callback, options });
    if (shortcut.hotkey === '?') {
      // The beta's letter fallback works for J/K, but Arabic ؟ needs an explicit punctuation alias.
      // It names the character, not the key: French Mac layouts type + on that key.
      definitions.push({ hotkey: { key: '؟' }, callback, options });
    }
  }
  useHotkeys(definitions, {
    // Guard before cancelling the event, including dialogs opened outside this page.
    preventDefault: false,
    stopPropagation: false,
    ignoreInputs: true,
    ignoreDefaultPrevented: true,
  });
}

/** Display labels for one hotkey, with one entry per key cap. Follows the user's platform. */
export function useShortcutKeyLabels() {
  const format = useFormatForDisplay();
  return useCallback((hotkey: ShortcutHotkey) => format(hotkey, { parts: true }), [format]);
}

// A provider activates the page's scope and removes it with the page.
export { HotkeysProvider as ShortcutScope } from '@tanstack/react-hotkeys';
