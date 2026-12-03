import { OutcomeBadge } from '@app-builder/components/Decisions/OutcomeTag';
import { Spinner } from '@app-builder/components/Spinner';
import { type DetailedCaseDecision } from '@app-builder/models/cases';
import { type SarObjectRef, type SarSelectedObject, sarObjectKey } from '@app-builder/models/sar';
import { useCaseDecisionsQuery } from '@app-builder/queries/cases/list-decisions';
import { useFormatDateTime } from '@app-builder/utils/format';
import { useTranslation } from 'react-i18next';
import { Button, Checkbox, cn } from 'ui-design-system';

type SarAlertsSectionProps = {
  caseId: string;
  selection: SarSelectedObject[];
  disabled: boolean;
  onToggle: (object: SarObjectRef) => void;
};

function triggerObjectOf(decision: DetailedCaseDecision): SarObjectRef | null {
  const objectId = decision.triggerObject['object_id'];
  return typeof objectId === 'string' || typeof objectId === 'number'
    ? { table: decision.triggerObjectType, objectId: String(objectId) }
    : null;
}

export function SarAlertsSection({ caseId, selection, disabled, onToggle }: SarAlertsSectionProps) {
  const { t } = useTranslation(['sar', 'common']);
  const formatDateTime = useFormatDateTime();
  const decisionsQuery = useCaseDecisionsQuery(caseId);
  const selected = new Set(selection.map(sarObjectKey));
  const decisions = decisionsQuery.data?.pages.flatMap((page) => page?.decisions ?? []) ?? [];

  return (
    <section className="flex flex-col gap-sm">
      <h3 className="text-m font-semibold">{t('sar:inputs.alerts.title')}</h3>
      {decisionsQuery.isPending ? (
        <Spinner className="size-5" />
      ) : decisionsQuery.isError ? (
        <p className="text-grey-secondary">{t('common:global_error')}</p>
      ) : decisions.length === 0 ? (
        <p className="text-grey-secondary">{t('sar:inputs.alerts.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-sm">
          {decisions.map((decision) => {
            const triggerObject = triggerObjectOf(decision);
            const isSelected = triggerObject !== null && selected.has(sarObjectKey(triggerObject));
            const hitRules = decision.rules.filter((r) => r.outcome === 'hit').length;
            return (
              <li
                key={decision.id}
                className={cn(
                  'border-grey-border bg-surface-card flex items-center gap-md rounded-lg border p-md',
                  isSelected && 'border-purple-primary',
                )}
              >
                <Checkbox
                  aria-label={t('sar:inputs.alerts.select', { scenario: decision.scenario.name })}
                  checked={isSelected}
                  disabled={disabled || triggerObject === null}
                  onCheckedChange={() => triggerObject && onToggle(triggerObject)}
                />
                <OutcomeBadge outcome={decision.outcome} reviewStatus={decision.reviewStatus} size="md" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-s font-medium">{decision.scenario.name}</span>
                  <span className="text-xs text-grey-secondary">
                    {t('sar:inputs.alerts.details', {
                      table: decision.triggerObjectType,
                      hits: hitRules,
                      date: formatDateTime(decision.createdAt, { dateStyle: 'short', timeStyle: 'short' }),
                    })}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {decisionsQuery.hasNextPage ? (
        <Button variant="secondary" className="self-start" onClick={() => decisionsQuery.fetchNextPage()}>
          {t('common:load_more_results')}
        </Button>
      ) : null}
    </section>
  );
}
