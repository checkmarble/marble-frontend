import { type SettingsGroup } from '@app-builder/services/settings-access';
import { useLocation } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Typo } from 'ui-design-system';
import { settingsItemTKeys } from './labels';

export function SettingsPageTitle({ groups, className }: { groups: SettingsGroup[]; className?: string }) {
  const { t } = useTranslation(['settings']);
  const pathname = useLocation({ select: (location) => location.pathname });

  const item = groups
    .flatMap((group) => group.items)
    .find(({ to }) => pathname === to || pathname.startsWith(`${to}/`));

  if (!item) return null;

  return (
    <div className={className}>
      <Typo as="h2" variant="title1">
        {t(settingsItemTKeys[item.key])}
      </Typo>
    </div>
  );
}
