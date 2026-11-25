import { useOrganizationDetails } from '@app-builder/services/organization/organization-detail';
import { canReadContinuousScreeningObject } from '@app-builder/services/permissions';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Tabs, Typo } from 'ui-design-system';

export function ScreeningNavigationTabs({ actions }: { actions?: React.ReactNode }) {
  const { t } = useTranslation(['navigation', 'screenings']);
  const { currentUser } = useOrganizationDetails();

  return (
    <div className="flex flex-col gap-sm">
      <Typo variant="title1">{t('navigation:continuous_screening')}</Typo>
      <div className="flex items-center justify-between">
        <Tabs.Nav>
          <Tabs.Link asChild>
            <Link to="/continuous-screening/configurations">{t('screenings:navigation.configurations')}</Link>
          </Tabs.Link>
          {canReadContinuousScreeningObject(currentUser) ? (
            <Tabs.Link asChild>
              <Link to="/continuous-screening/observability">{t('screenings:navigation.observability')}</Link>
            </Tabs.Link>
          ) : null}
        </Tabs.Nav>
        {actions}
      </div>
    </div>
  );
}
