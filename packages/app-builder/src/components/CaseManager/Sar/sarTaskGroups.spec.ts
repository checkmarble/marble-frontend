import { type SarJob } from '@app-builder/models/sar';
import { describe, expect, it } from 'vitest';
import { groupSarTasks } from './sarTaskGroups';

const task = (kind: string, status: SarJob['status']) => ({ kind, status, error: null });

describe('groupSarTasks', () => {
  it('groups the tasks by kind in job order, and counts the done ones', () => {
    expect(
      groupSarTasks([
        task('understanding', 'done'),
        task('fill_person', 'done'),
        task('fill_transaction', 'done'),
        task('fill_person', 'pending'),
        task('fill_transaction', 'running'),
        task('kind_of_a_future_format', 'pending'),
      ]),
    ).toEqual([
      { labelKey: 'sar:panel.agent.working.task.understanding', status: 'done', done: 1, total: 1 },
      { labelKey: 'sar:panel.agent.working.task.fill_person', status: 'running', done: 1, total: 2 },
      { labelKey: 'sar:panel.agent.working.task.fill_transaction_batches', status: 'running', done: 1, total: 2 },
      { labelKey: 'sar:panel.agent.working.task.other', status: 'pending', done: 0, total: 1 },
    ]);
  });
});
