import { ShortcutHelp, type ShortcutHelpGroup } from '@app-builder/components/Shortcuts/ShortcutHelp';
import { useTranslation } from 'react-i18next';

/**
 * Every iteration 1 key, in the design's groups. This is a fixed list, so it can show keys that
 * later tickets wire up.
 */
const SCREENING_REVIEW_SHORTCUT_HELP = [
  {
    group: 'move',
    rows: [
      { name: 'next_previous_hit', hotkeys: ['J', 'K', 'ArrowDown', 'ArrowUp'] },
      { name: 'next_previous_object', hotkeys: ['Shift+J', 'Shift+K'] },
    ],
  },
  {
    group: 'decide',
    rows: [
      { name: 'hit_no_hit', hotkeys: ['M', 'N'] },
      { name: 'validate', hotkeys: ['Enter'] },
      { name: 'request_confirmation', hotkeys: ['Shift+Enter'] },
      { name: 'comment', hotkeys: ['C'] },
      { name: 'cancel_clear_close', hotkeys: ['Escape'] },
      { name: 'undo', hotkeys: ['U'] },
    ],
  },
  {
    group: 'select',
    rows: [
      { name: 'select_hit', hotkeys: ['X'] },
      { name: 'select_object_hits', hotkeys: ['A'] },
      { name: 'clear_object_hits', hotkeys: ['Shift+A'] },
    ],
  },
  {
    group: 'list',
    // Brackets are reserved for physical key codes in hotkey strings.
    rows: [
      { name: 'toggle_list', hotkeys: [{ key: '[' }, { key: '(' }] },
      { name: 'unstack_restack', hotkeys: [{ key: '+' }, { key: '-' }] },
    ],
  },
  {
    group: 'more_information',
    rows: [
      { name: 'customer_list_record_case', hotkeys: ['P', 'L', 'H'] },
      { name: 'open_case', hotkeys: ['O'] },
    ],
  },
] as const satisfies readonly ShortcutHelpGroup[];

export function ScreeningReviewShortcutHelp({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation(['cases']);
  return (
    <ShortcutHelp
      open={open}
      onOpenChange={onOpenChange}
      title={t('cases:screening_review.shortcuts.title')}
      closeLabel={t('cases:screening_review.shortcuts.back_to_review')}
      groups={SCREENING_REVIEW_SHORTCUT_HELP}
      groupLabel={(group) => t(`cases:screening_review.shortcuts.groups.${group}`)}
      rowLabel={(name) => t(`cases:screening_review.shortcuts.${name}`)}
    />
  );
}
