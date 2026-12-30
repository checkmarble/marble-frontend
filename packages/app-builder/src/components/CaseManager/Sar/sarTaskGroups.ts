import { type SarJob } from '@app-builder/models/sar';
import { type ParseKeys } from 'i18next';

/** The backend plans the kinds per Format: one missing here shows the `other` label, never its raw name. */
const sarTaskLabelKey = new Map<string, ParseKeys<['sar']>>([
  ['narrative', 'sar:panel.agent.working.task.narrative'],
  ['understanding', 'sar:panel.agent.working.task.understanding'],
  ['placement', 'sar:panel.agent.working.task.placement'],
  ['fill_person', 'sar:panel.agent.working.task.fill_person'],
  ['fill_transaction', 'sar:panel.agent.working.task.fill_transaction'],
  ['compute', 'sar:panel.agent.working.task.compute'],
  ['judgment', 'sar:panel.agent.working.task.judgment'],
  ['correction', 'sar:panel.agent.working.task.correction'],
  ['review', 'sar:panel.agent.working.task.review'],
]);

/** One row per label, in job order. Transactions are filled in batches, so their counter counts batches. */
export function groupSarTasks(tasks: SarJob['tasks']) {
  const statusesByLabel = new Map<ParseKeys<['sar']>, SarJob['status'][]>();
  for (const { kind, status } of tasks) {
    const labelKey = sarTaskLabelKey.get(kind) ?? 'sar:panel.agent.working.task.other';
    statusesByLabel.set(labelKey, [...(statusesByLabel.get(labelKey) ?? []), status]);
  }
  return [...statusesByLabel].map(([labelKey, statuses]) => ({
    labelKey:
      labelKey === 'sar:panel.agent.working.task.fill_transaction' && statuses.length > 1
        ? ('sar:panel.agent.working.task.fill_transaction_batches' as const)
        : labelKey,
    status: groupedSarTaskStatus(statuses),
    done: statuses.filter((status) => status === 'done').length,
    total: statuses.length,
  }));
}

function groupedSarTaskStatus(statuses: SarJob['status'][]): SarJob['status'] {
  if (statuses.includes('failed')) return 'failed';
  if (statuses.every((status) => status === 'done')) return 'done';
  if (statuses.every((status) => status === 'pending')) return 'pending';
  return 'running';
}
