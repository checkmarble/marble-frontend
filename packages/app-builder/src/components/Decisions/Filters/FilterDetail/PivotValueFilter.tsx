import { Callout } from '@app-builder/components/Callout';
import { pivotValuesDocHref } from '@app-builder/services/documentation-href';
import { Link } from '@tanstack/react-router';
import { type KeyboardEvent } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Button, Input } from 'ui-design-system';
import { ExternalLink, linkClasses } from 'ui-design-system/src/ExternalLink/ExternalLink';

import { decisionsI18n } from '../../decisions-i18n';
import { usePivotValueFilter } from '../DecisionFiltersContext';
import { useFiltersMenuContext } from '../DecisionFiltersMenu';

export function PivotValueFilter() {
  const { t } = useTranslation(decisionsI18n);
  const { hasPivots, selectedPivotValue, setSelectedPivotValue } = usePivotValueFilter();
  const { closeMenu } = useFiltersMenuContext();

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      closeMenu();
    }
  };

  if (hasPivots) {
    return (
      <div className="flex w-72 flex-col gap-sm p-sm">
        <Callout>
          <span className="whitespace-pre-wrap text-balance">
            <Trans
              t={t}
              i18nKey="decisions:pivot_detail.description.small"
              components={{
                DocLink: <ExternalLink href={pivotValuesDocHref} />,
              }}
            />
          </span>
        </Callout>
        <div className="flex gap-sm">
          <Input
            className="flex-1"
            value={selectedPivotValue ?? ''}
            onChange={(event) => {
              setSelectedPivotValue(event.target.value || null);
            }}
            onKeyDown={handleKeyDown}
            autoFocus
          />
          <Button variant="secondary" onClick={closeMenu}>
            {t('common:validate')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-72 p-sm">
      <Callout variant="outlined">
        <span className="whitespace-pre-wrap text-balance">
          <Trans
            t={t}
            i18nKey="decisions:pivot_detail.missing_pivot_definition"
            components={{
              DataModelLink: <Link to="/data/list" className={linkClasses} />,
              DocLink: <ExternalLink href={pivotValuesDocHref} />,
            }}
          />
        </span>
      </Callout>
    </div>
  );
}
