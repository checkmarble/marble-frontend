import { ShortcutHelp, type ShortcutHelpGroup } from '@app-builder/components/Shortcuts/ShortcutHelp';
import { type Sar } from '@app-builder/models/sar';
import { sarReviewActions, useSarCapabilities } from '@app-builder/services/sar-capabilities';
import { useTranslation } from 'react-i18next';

const SAR_SHORTCUT_HELP = [
  {
    group: 'fields',
    rows: [
      { name: 'next_previous_field', hotkeys: ['J', 'K', 'ArrowDown', 'ArrowUp'] },
      { name: 'next_previous_section', hotkeys: ['Shift+J', 'Shift+K'] },
    ],
  },
  {
    group: 'review',
    rows: [
      { name: 'accept', hotkeys: ['Enter'] },
      { name: 'reject', hotkeys: ['R'] },
      { name: 'edit', hotkeys: ['E'] },
      { name: 'undo', hotkeys: ['U'] },
    ],
  },
  {
    group: 'select',
    rows: [
      { name: 'select_field', hotkeys: ['X'] },
      { name: 'select_section', hotkeys: ['A'] },
      { name: 'accept_selection', hotkeys: ['Enter'] },
      { name: 'clear_selection', hotkeys: ['Shift+A'] },
    ],
  },
  {
    group: 'filter',
    rows: [
      { name: 'toggle_to_review', hotkeys: ['T'] },
      { name: 'find_field', hotkeys: [{ key: '/' }] },
    ],
  },
  {
    group: 'questions',
    rows: [{ name: 'pick_answer', hotkeys: ['1', '9'], range: true }],
  },
  {
    group: 'steps',
    rows: [
      { name: 'primary_action', hotkeys: ['Mod+Enter'] },
      { name: 'previous_step', hotkeys: ['Mod+ArrowLeft'] },
    ],
  },
  {
    group: 'case',
    rows: [
      { name: 'go_to_case', hotkeys: ['O'] },
      { name: 'case_tab', hotkeys: ['H'] },
      { name: 'toggle_panel', hotkeys: [{ key: '[' }, { key: '(' }] },
    ],
  },
  {
    group: 'other',
    rows: [
      { name: 'leave_close', hotkeys: ['Escape'] },
      { name: 'show_shortcuts', hotkeys: ['?'] },
    ],
  },
] as const satisfies readonly ShortcutHelpGroup[];

export function SarShortcutHelp({
  sar,
  open,
  onOpenChange,
}: {
  sar: Sar;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation(['sar']);
  const { primary } = sarReviewActions(sar, useSarCapabilities());
  const reviewLabel =
    primary === 'file'
      ? sar.status === 'in_review'
        ? t('sar:filing.file')
        : t('sar:filing.mark_as_filed')
      : primary === 'send_for_review'
        ? t('sar:actions.send_for_review')
        : null;
  return (
    <ShortcutHelp
      open={open}
      onOpenChange={onOpenChange}
      title={t('sar:shortcuts.title')}
      closeLabel={t('sar:shortcuts.back')}
      groups={SAR_SHORTCUT_HELP}
      groupLabel={(group) => t(`sar:shortcuts.groups.${group}`)}
      rowLabel={(name) =>
        name === 'primary_action' && reviewLabel
          ? `${t('sar:shortcuts.primary_action')} · ${reviewLabel}`
          : t(`sar:shortcuts.${name}`)
      }
    />
  );
}
