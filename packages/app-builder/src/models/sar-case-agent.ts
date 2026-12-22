import { exhaustiveUnionList } from '@app-builder/utils/types';
import {
  type SarAuditEventDto,
  type SarDecideMessageActionBodyDto,
  type SarMessageDto,
  type SarProposedActionDto,
  type SarSuggestionUpdateDto,
} from 'marble-api';
import {
  adaptSarCitation,
  type SarCandidate,
  type SarCitation,
  type SarObjectRef,
  type SarQuestion,
  type SarStep,
  type SarStructuredContextSectionKey,
  sarObjectKey,
} from './sar';

export const SAR_SUGGESTION_UPDATE_STATES = exhaustiveUnionList<SarSuggestionUpdateDto['state']>()([
  'suggested',
  'excluded',
]);
export const SAR_ACTION_DECISIONS = exhaustiveUnionList<SarDecideMessageActionBodyDto['decision']>()([
  'accept',
  'refuse',
]);

type SarProposedChange = { path: string; from: string | null; to: string; replacesHumanValue: boolean };

/** A change the Case Agent offers in the chat. Nothing is written until the analyst accepts it. */
export type SarProposedAction = {
  id: string;
  label: string;
  kind: SarProposedActionDto['kind'];
  status: SarProposedActionDto['status'];
  changes: SarProposedChange[];
  object: SarObjectRef | null;
  section: SarStructuredContextSectionKey | null;
  text: string | null;
};

export type SarMessage = {
  id: string;
  role: SarMessageDto['role'];
  text: string;
  path: string | null;
  sources: SarCitation[];
  proposedActions: SarProposedAction[];
  createdAt: string;
};

function adaptSarProposedAction(dto: SarProposedActionDto): SarProposedAction {
  return {
    id: dto.id,
    label: dto.label,
    kind: dto.kind,
    status: dto.status,
    changes: (dto.changes ?? []).map((change) => ({
      path: change.path,
      from: change.from ?? null,
      to: change.to,
      replacesHumanValue: change.replaces_human_value === true,
    })),
    object: dto.object ? { table: dto.object.table, objectId: dto.object.object_id } : null,
    section: dto.section ?? null,
    text: dto.text ?? null,
  };
}

export function adaptSarMessage(dto: SarMessageDto): SarMessage {
  return {
    id: dto.id,
    role: dto.role,
    text: dto.text,
    path: dto.path || null,
    sources: (dto.sources ?? []).map(adaptSarCitation),
    proposedActions: (dto.proposed_actions ?? []).map(adaptSarProposedAction),
    createdAt: dto.created_at,
  };
}

export function isSarProposalActionable(action: Pick<SarProposedAction, 'status'>): boolean {
  return action.status === 'proposed';
}

export type SarAuditActor = SarAuditEventDto['actor'];
export type SarAuditKind = SarAuditEventDto['kind'];

export type SarAuditEvent = {
  id: string;
  step: SarStep;
  kind: SarAuditKind;
  actor: SarAuditActor;
  actorId: string | null;
  summary: string;
  path: string | null;
  detail: string | null;
  createdAt: string;
};

export function adaptSarAuditEvent(dto: SarAuditEventDto): SarAuditEvent {
  return {
    id: dto.id,
    step: dto.step,
    kind: dto.kind,
    actor: dto.actor,
    actorId: dto.actor_id ?? null,
    summary: dto.summary,
    path: dto.path || null,
    detail: dto.detail?.trim() || null,
    createdAt: dto.created_at,
  };
}

export type SarAuditFilter = {
  query: string;
  actor: SarAuditActor | 'all';
  kind: SarAuditKind | 'all';
  step: SarStep | 'all';
};

export const SAR_AUDIT_FILTER_ALL: SarAuditFilter = { query: '', actor: 'all', kind: 'all', step: 'all' };

/** Events that match every filter, oldest first: the API order, settled by instant rather than by string. */
export function filterSarAuditEvents(events: readonly SarAuditEvent[], filter: SarAuditFilter): SarAuditEvent[] {
  const query = filter.query.trim().toLowerCase();
  return events
    .filter(
      (event) =>
        (filter.actor === 'all' || event.actor === filter.actor) &&
        (filter.kind === 'all' || event.kind === filter.kind) &&
        (filter.step === 'all' || event.step === filter.step) &&
        (!query ||
          [event.summary, event.detail, event.path].some((text) => text?.toLowerCase().includes(query) ?? false)),
    )
    .map((event, index) => ({ event, index }))
    .sort((a, b) => Date.parse(a.event.createdAt) - Date.parse(b.event.createdAt) || a.index - b.index)
    .map(({ event }) => event);
}

type SarAuditStepSummary = { step: SarStep; total: number; counts: Partial<Record<SarAuditKind, number>> };

export function sarAuditStepSummaries(
  events: readonly SarAuditEvent[],
  steps: readonly SarStep[],
): SarAuditStepSummary[] {
  return steps.flatMap((step) => {
    const inStep = events.filter((event) => event.step === step);
    if (inStep.length === 0) return [];
    const counts: Partial<Record<SarAuditKind, number>> = {};
    for (const event of inStep) counts[event.kind] = (counts[event.kind] ?? 0) + 1;
    return [{ step, total: inStep.length, counts }];
  });
}

type SarPrefillBriefing = {
  blocking: SarQuestion[];
  optional: SarQuestion[];
  suggested: SarCandidate[];
};

export function sarPrefillBriefing(
  questions: readonly SarQuestion[],
  candidates: readonly SarCandidate[],
  selected: ReadonlySet<string>,
): SarPrefillBriefing {
  const open = questions.filter((question) => question.status === 'open');
  return {
    blocking: open.filter((question) => question.blocking),
    optional: open.filter((question) => !question.blocking),
    suggested: candidates.filter(
      (candidate) => candidate.suggestion?.state === 'suggested' && !selected.has(sarObjectKey(candidate)),
    ),
  };
}
