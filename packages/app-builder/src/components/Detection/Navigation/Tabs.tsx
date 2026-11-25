import { useBuilderLayoutData } from '@app-builder/hooks/routes-layout-data';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Tabs, Typo } from 'ui-design-system';

const TABS = [
  { to: '/detection/scenarios', labelKey: 'navigation:scenarios' },
  { to: '/detection/lists', labelKey: 'navigation:lists' },
  { to: '/detection/analytics', labelKey: 'navigation:analytics' },
  { to: '/detection/decisions', labelKey: 'navigation:decisions' },
] as const;

export function DetectionNavigationTabs({ actions }: { actions?: React.ReactNode }) {
  const { t } = useTranslation(['navigation']);
  const access = useBuilderLayoutData().navigation.detectionAccess;

  return (
    <div className="flex flex-col gap-sm">
      <Typo variant="title1">{t('navigation:detection')}</Typo>
      <div className="flex items-center justify-between">
        <Tabs.Nav>
          {TABS.filter(({ to }) => access[to]).map(({ to, labelKey }) => (
            <Tabs.Link key={to} asChild>
              <Link to={to}>{t(labelKey)}</Link>
            </Tabs.Link>
          ))}
        </Tabs.Nav>
        {actions}
      </div>
    </div>
  );
}
