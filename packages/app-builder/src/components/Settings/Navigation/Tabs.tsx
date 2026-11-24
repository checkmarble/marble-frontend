import { type Sections } from '@app-builder/services/settings-access';
import { Link } from '@tanstack/react-router';
import { type ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Tabs, Typo } from 'ui-design-system';

const sectionTKeys: Record<keyof Sections, ParseKeys<['settings']>> = {
  api: 'settings:api',
  users: 'settings:users',
  custom_roles: 'settings:custom_roles',
  scenarios: 'settings:scenarios',
  case_manager: 'settings:case_manager',
  audit: 'settings:audit',
  ip_whitelisting: 'settings:ip_whitelisting',
  security: 'settings:security',
  screening_providers: 'settings:screening_providers',
  sessions: 'settings:sessions',
};

export function SettingsNavigationTabs({ sections }: { sections: Sections }) {
  const { t } = useTranslation(['settings', 'navigation']);

  return (
    <div className="flex flex-col gap-sm">
      <Typo variant="title1">{t('navigation:settings')}</Typo>
      <Tabs.Nav>
        {(Object.keys(sections) as Array<keyof Sections>).map((sectionKey) => {
          const { settings } = sections[sectionKey];
          if (settings.length === 0) return null;

          const firstSetting = settings[0]!;

          return (
            <Tabs.Link key={sectionKey} asChild>
              <Link to={firstSetting.to}>{t(sectionTKeys[sectionKey])}</Link>
            </Tabs.Link>
          );
        })}
      </Tabs.Nav>
    </div>
  );
}
