import { type CurrentUser } from '@app-builder/models';
import { type ValidTimestampExtractParts } from '@app-builder/models/astNode/time';
import { canUpdateOrganization } from '@app-builder/services/permissions';
import { Link } from '@tanstack/react-router';
import { type TFunction } from 'i18next';
import { Trans } from 'react-i18next';
import { assertNever } from 'typescript-utils';

export function getNoTimezoneSetupWarning(currentUser: CurrentUser, t: TFunction<['scenarios']>): React.ReactNode {
  return canUpdateOrganization(currentUser) ? (
    <span className="text-red-primary">
      <Trans
        t={t}
        i18nKey="scenarios:edit_timestamp_extract.missing_default_timezone_admin"
        components={{
          SettingsLink: (
            <Link
              className="text-m hover:text-purple-hover focus:text-purple-hover text-purple-primary relative font-normal hover:underline focus:underline"
              to="/settings/scenarios"
            />
          ),
        }}
      />
    </span>
  ) : (
    <span className="text-red-primary">{t('scenarios:edit_timestamp_extract.missing_default_timezone_non_admin')}</span>
  );
}

export function returnTimestampExtractInformation(
  t: TFunction<['scenarios'], undefined>,
  part: ValidTimestampExtractParts,
): string {
  switch (part) {
    case 'year':
      return t(`scenarios:edit_timestamp_extract.explanation.year`);
    case 'month':
      return t(`scenarios:edit_timestamp_extract.explanation.month`);
    case 'day_of_month':
      return t(`scenarios:edit_timestamp_extract.explanation.day_of_month`);
    case 'day_of_week':
      return t(`scenarios:edit_timestamp_extract.explanation.day_of_week`);
    case 'hour':
      return t(`scenarios:edit_timestamp_extract.explanation.hour`);
    default:
      assertNever('Untranslated operator', part);
      return '';
  }
}
