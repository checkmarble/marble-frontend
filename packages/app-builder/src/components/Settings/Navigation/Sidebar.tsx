import { type SettingsGroup, type SettingsGroupKey } from '@app-builder/services/settings-access';
import { Link } from '@tanstack/react-router';
import { type ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { cn, Typo } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { settingsItemTKeys } from './labels';

const groupTKeys: Record<SettingsGroupKey, ParseKeys<['settings']>> = {
  team: 'settings:groups.team',
  detection: 'settings:groups.detection',
  case_manager: 'settings:groups.case_manager',
  developers: 'settings:groups.developers',
  security: 'settings:groups.security',
};

const linkClassName = 'text-s flex flex-row items-center gap-sm rounded-xs p-sm font-medium w-full';
const inactiveClassName =
  'text-grey-primary hover:bg-purple-background hover:text-purple-primary dark:hover:bg-grey-background-light dark:hover:text-purple-hover';
const activeClassName = 'bg-purple-background text-purple-primary dark:bg-grey-background-light dark:text-purple-hover';

export function SettingsNavigationSidebar({ groups }: { groups: SettingsGroup[] }) {
  const { t } = useTranslation(['settings', 'navigation']);

  return (
    <nav className="flex flex-col gap-lg">
      <Typo variant="title1">{t('navigation:settings')}</Typo>

      {groups.map((group) => (
        <div key={group.key} className="flex flex-col gap-xs">
          <Typo variant="subtitle2" className="text-grey-secondary px-sm">
            {t(groupTKeys[group.key])}
          </Typo>

          <ul className="flex flex-col gap-2xs">
            {group.items.map((item) => (
              <li key={item.key}>
                <Link
                  to={item.to}
                  className={cn(linkClassName, inactiveClassName)}
                  activeProps={{ className: cn(linkClassName, activeClassName) }}
                >
                  <Icon icon={item.icon} className="size-5 shrink-0" />
                  <span className="line-clamp-1">{t(settingsItemTKeys[item.key])}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
