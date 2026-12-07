import { Callout } from '@app-builder/components/Callout';
import { OutcomeBadge } from '@app-builder/components/Decisions/OutcomeTag';
import { Spinner } from '@app-builder/components/Spinner';
import { type DetailedCaseDecision } from '@app-builder/models/cases';
import { type SarObjectRef, type SarSelectedObject, sarObjectKey } from '@app-builder/models/sar';
import { useCaseDecisionsQuery } from '@app-builder/queries/cases/list-decisions';
import { useFormatDateTime } from '@app-builder/utils/format';
import { useTranslation } from 'react-i18next';
import { Button, Checkbox, cn, Tag } from 'ui-design-system';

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

/** The case's alerts (decisions): selecting one selects its trigger object. */
export function SarAlertsSection({ caseId, selection, disabled, onToggle }: SarAlertsSectionProps) {
  const { t } = useTranslation(['sar', 'common']);
  const formatDateTime = useFormatDateTime();
  const decisionsQuery = useCaseDecisionsQuery(caseId);
  const selected = new Set(selection.map(sarObjectKey));
  const decisions = decisionsQuery.data?.pages.flatMap((page) => page?.decisions ?? []) ?? [];
  const isSelected = (decision: DetailedCaseDecision) => {
    const triggerObject = triggerObjectOf(decision);
    return triggerObject !== null && selected.has(sarObjectKey(triggerObject));
  };

  return (
    <section className="flex flex-col gap-md">
      <Callout color="purple" icon="lightbulb">
        {t('sar:inputs.alerts.help')}
      </Callout>
      {decisionsQuery.isPending ? (
        <Spinner className="size-5" />
      ) : decisionsQuery.isError ? (
        <p className="text-grey-secondary">{t('common:global_error')}</p>
      ) : decisions.length === 0 ? (
        <p className="text-grey-secondary">{t('sar:inputs.alerts.empty')}</p>
      ) : (
        <>
          <p className="text-s text-grey-secondary">
            {t('sar:inputs.alerts.selected_count', { count: decisions.filter(isSelected).length })}
          </p>
          <ul className="flex flex-col gap-sm">
            {decisions.map((decision) => {
              const triggerObject = triggerObjectOf(decision);
              const checked = isSelected(decision);
              const hitRules = decision.rules.filter((r) => r.outcome === 'hit').length;
              return (
                <li
                  key={decision.id}
                  className={cn(
                    'border-grey-border bg-surface-card flex items-start gap-md rounded-lg border p-md',
                    checked && 'border-purple-primary',
                  )}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-xs">
                    <div className="flex items-center gap-sm">
                      <span className="truncate text-s font-semibold">{decision.scenario.name}</span>
                      <OutcomeBadge outcome={decision.outcome} reviewStatus={decision.reviewStatus} size="md" />
                    </div>
                    <span className="text-xs text-grey-secondary">
                      {t('sar:inputs.alerts.details', {
                        date: formatDateTime(decision.createdAt, { dateStyle: 'short', timeStyle: 'short' }),
                        hits: hitRules,
                      })}
                    </span>
                    {triggerObject ? (
                      <span className="text-s">
                        {t('sar:inputs.alerts.trigger_object', {
                          table: triggerObject.table,
                          id: triggerObject.objectId,
                        })}
                      </span>
                    ) : null}
                  </div>
                  {checked ? <Tag color="green">{t('sar:inputs.alerts.selected')}</Tag> : null}
                  <Checkbox
                    aria-label={t('sar:inputs.alerts.select', { scenario: decision.scenario.name })}
                    checked={checked}
                    disabled={disabled || triggerObject === null}
                    onCheckedChange={() => triggerObject && onToggle(triggerObject)}
                  />
                </li>
              );
            })}
          </ul>
        </>
      )}
      {decisionsQuery.hasNextPage ? (
        <Button variant="secondary" className="self-start" onClick={() => decisionsQuery.fetchNextPage()}>
          {t('common:load_more_results')}
        </Button>
      ) : null}
    </section>
  );
}
