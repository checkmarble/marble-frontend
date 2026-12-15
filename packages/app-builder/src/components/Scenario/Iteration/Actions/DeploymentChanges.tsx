import { type ScenarioIterationSummaryWithType } from '@app-builder/models/scenario/iteration';
import { useIterationDiffQuery } from '@app-builder/queries/scenarios/iteration-diff';
import { fromUUIDtoSUUID } from '@app-builder/utils/short-uuid';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Icon } from 'ui-icons';

import { ChangeSummaryTable, ChangeSummaryTableMessage, ChangeSummaryTableRows } from '../ChangeSummaryTable';
import { IterationTags } from '../DiffTags';

type DeploymentChangesProps = {
  scenarioId: string;
  base: ScenarioIterationSummaryWithType;
  targetIterationId: string;
  /** Says which version the base is, after its version tag (e.g. "current live version"). */
  baseDescription?: string;
};

/** Loads the diff between `base` and the target when mounted, and lists the changes by area. */
export function DeploymentChanges({ scenarioId, base, targetIterationId, baseDescription }: DeploymentChangesProps) {
  const { t } = useTranslation(['common', 'scenarios']);
  const diffQuery = useIterationDiffQuery(scenarioId, base.id, targetIterationId);

  return (
    <ChangeSummaryTable
      header={
        <>
          <span className="flex flex-wrap items-center gap-xs">
            {t('scenarios:deployment_modal.changes.compared_with')}
            <IterationTags iteration={base} />
            {baseDescription ? <span>{baseDescription}</span> : null}
          </span>
          <Link
            to="/detection/scenarios/$scenarioId/compare"
            params={{ scenarioId: fromUUIDtoSUUID(scenarioId) }}
            search={{ base: fromUUIDtoSUUID(base.id), target: fromUUIDtoSUUID(targetIterationId) }}
            target="_blank"
            className="text-purple-primary hover:text-purple-hover text-s inline-flex items-center gap-xs font-medium"
          >
            {t('scenarios:deployment_modal.changes.see_full_diff')}
            <Icon icon="openinnew" aria-hidden className="size-3.5" />
            <span className="sr-only">{t('scenarios:deployment_modal.changes.opens_in_new_tab')}</span>
          </Link>
        </>
      }
    >
      {diffQuery.isPending ? (
        <ChangeSummaryTableMessage>{t('common:loading')}</ChangeSummaryTableMessage>
      ) : diffQuery.isError || diffQuery.data?.status !== 'ok' ? (
        <ChangeSummaryTableMessage error>
          {t('scenarios:deployment_modal.changes.load_error')}
        </ChangeSummaryTableMessage>
      ) : (
        <ChangeSummaryTableRows diff={diffQuery.data.diff} />
      )}
    </ChangeSummaryTable>
  );
}
