import { type MarbleCoreApi } from '@app-builder/infra/marblecore-api';
import { type DateRangeFilter } from '@app-builder/utils/schema/filterSchema';
import { exhaustiveUnionList } from '@app-builder/utils/types';
import {
  type AiCaseReviewListItemDto,
  type CaseContributorDto,
  type CaseDetailDto,
  type CaseDto,
  CaseEntityDto,
  CaseEntityRefDto,
  type CaseEventDto,
  type CaseFileDto,
  type CaseReviewContentDto,
  type CaseReviewDto,
  type CaseReviewProofDto,
  type CaseStatusDto,
  type CaseStatusForCaseEventDto,
  type CaseTagDto,
  type CommentEntityAnnotationDto,
  type CreateCaseBodyDto,
  DetailedCaseDecisionDto,
  // biome-ignore lint/suspicious/noShadowRestrictedNames: <TBD>
  type Error,
  type FileEntityAnnotationDto,
  type Outcome,
  type PivotObjectDto,
  type ScreeningReviewCaseDto,
  type SuspiciousActivityReportDto,
  type TagEntityAnnotationDto,
  type UpdateCaseBodyDto,
} from 'marble-api';
import { match, P } from 'ts-pattern';
import { adaptContinuousScreening, ContinuousScreening } from './continuous-screening';
import {
  adaptClientObjectDetail,
  type ClientObjectDetail,
  type DataModelObject,
  DataModelObjectValue,
} from './data-model';
import { adaptRuleExecutionDto, type ReviewStatus, RuleExecution } from './decision';
import { type Outcome as DecisionOutcome } from './outcome';
import { type FiltersWithPagination } from './pagination';
import { type ScreeningMatchTentativeReviewStatus, ScreeningStatus } from './screening';

export interface CaseContributor {
  id: string;
  caseId: string;
  userId: string;
  createdAt: string;
}

function adaptCaseContributor(dto: CaseContributorDto): CaseContributor {
  return {
    id: dto.id,
    caseId: dto.case_id,
    userId: dto.user_id,
    createdAt: dto.created_at,
  };
}

interface CaseTag {
  id: string;
  caseId: string;
  tagId: string;
  createdAt: string;
}

function adaptCaseTag(dto: CaseTagDto): CaseTag {
  return {
    id: dto.id,
    caseId: dto.case_id,
    tagId: dto.tag_id,
    createdAt: dto.created_at,
  };
}

export type CaseStatus = CaseStatusDto;
export const caseStatuses: CaseStatus[] = ['pending', 'investigating', 'closed', 'waiting_for_action', 'snoozed'];

export type CaseOutcome = Outcome;

export type FinalOutcome = Exclude<CaseOutcome, 'unset'>;
export const finalOutcomes = exhaustiveUnionList<FinalOutcome>()([
  'false_positive',
  'valuable_alert',
  'confirmed_risk',
]);

// AI review levels from case review
const caseReviewLevels = ['probable_false_positive', 'investigate', 'escalate'] as const;
type CaseReviewLevel = (typeof caseReviewLevels)[number];

// Qualification levels combine review_level and outcome for filtering
// - green: probable_false_positive OR false_positive
// - yellow: investigate OR valuable_alert
// - red: escalate OR confirmed_risk
//
// TODO: Backend needs to implement filtering logic in marble-backend PR #1468 that takes
// qualification and translates it to a combination of review_level and outcome filters.
// Backend also needs to return review_level in the CaseDto (already added to OpenAPI spec).
export const qualificationLevels = ['green', 'yellow', 'red'] as const;
export type qualification = (typeof qualificationLevels)[number];

export interface Case {
  id: string;
  type: CaseDto['type'];
  createdAt: string;
  decisionsCount: number;
  name: string;
  status: CaseStatus;
  inboxId: string;
  contributors: CaseContributor[];
  outcome: CaseOutcome;
  reviewLevel?: CaseReviewLevel;
  tags: CaseTag[];
  snoozedUntil?: string;
  assignedTo?: string;
  dueAt?: string;
  sarStatus?: CaseSarStatus;
}

export type CaseSarStatus = NonNullable<CaseDto['sar_status']>;

export const adaptCase = (dto: CaseDto): Case => ({
  id: dto.id,
  type: dto.type,
  createdAt: dto.created_at,
  decisionsCount: dto.decisions_count,
  name: dto.name,
  status: dto.status,
  outcome: dto.outcome,
  reviewLevel: dto.review_level,
  inboxId: dto.inbox_id,
  contributors: dto.contributors.map(adaptCaseContributor),
  tags: dto.tags.map(adaptCaseTag),
  snoozedUntil: dto.snoozed_until,
  assignedTo: dto.assigned_to,
  dueAt: dto.due_at,
  sarStatus: dto.sar_status,
});

//
// Case Events
//

export type CaseEventType = CaseEventDto['event_type'];
const caseEventTypes = exhaustiveUnionList<CaseEventType>()([
  'case_created',
  'status_updated',
  'outcome_updated',
  'decision_added',
  'comment_added',
  'name_updated',
  'tags_updated',
  'file_added',
  'inbox_changed',
  'rule_snooze_created',
  'decision_reviewed',
  'case_snoozed',
  'case_unsnoozed',
  'case_assigned',
  'sar_created',
  'sar_deleted',
  'sar_status_changed',
  'sar_file_uploaded',
  'sar_declaration_created',
  'sar_declaration_sent_for_review',
  'sar_declaration_recalled',
  'sar_declaration_sent_back',
  'sar_declaration_filed',
  'sar_declaration_cancelled',
  'entity_annotated',
  'entity_added',
  'entity_removed',
  'screening_match_reviewed',
  'screening_match_commented',
  'sanction_check_reviewed',
]);

interface CaseEventBase<T extends CaseEventType> {
  id: string;
  caseId: string;
  createdAt: string;
  eventType: T;
  inboxId?: string;
}

export interface CaseCreatedEvent extends CaseEventBase<'case_created'> {
  userId?: string;
}

export interface CaseStatusUpdatedEvent extends CaseEventBase<'status_updated'> {
  userId: string;
  newStatus: CaseStatusForCaseEventDto;
}

export interface CaseOutcomeUpdatedEvent extends CaseEventBase<'outcome_updated'> {
  userId: string;
  newOutcome: CaseOutcome;
}

export interface DecisionAddedEvent extends CaseEventBase<'decision_added'> {
  userId?: string;
}

export interface CommentAddedEvent extends CaseEventBase<'comment_added'> {
  comment: string;
  userId: string;
}

export interface NameUpdatedEvent extends CaseEventBase<'name_updated'> {
  newName: string;
  userId: string;
}
export interface CaseTagsUpdatedEvent extends CaseEventBase<'tags_updated'> {
  tagIds: string[];
  userId: string;
}
export interface FileAddedEvent extends CaseEventBase<'file_added'> {
  fileName: string;
  userId: string;
}
export interface InboxChangedEvent extends CaseEventBase<'inbox_changed'> {
  newInboxId: string;
  userId: string;
}
export interface RuleSnoozeCreatedEvent extends CaseEventBase<'rule_snooze_created'> {
  ruleSnoozeId: string;
  resourceType: string;
  additionalNote: string;
  userId: string;
  comment: string;
}
export interface DecisionReviewedEvent extends CaseEventBase<'decision_reviewed'> {
  userId: string;
  comment: string;
  status: 'approve' | 'decline';
  previous: string;
  decisionId: string;
}

export interface CaseSnoozedEvent extends CaseEventBase<'case_snoozed'> {
  snoozeUntil: string;
  userId: string;
}

export interface CaseUnsnoozedEvent extends CaseEventBase<'case_unsnoozed'> {
  userId: string;
}

export interface CaseAssignedEvent extends CaseEventBase<'case_assigned'> {
  userId?: string;
  assignedTo: string;
}

export interface SarCreatedEvent extends CaseEventBase<'sar_created'> {
  userId?: string;
  sarId: string;
}

export interface SarDeletedEvent extends CaseEventBase<'sar_deleted'> {
  userId?: string;
  sarId: string;
}
export interface SarStatusChangedEvent extends CaseEventBase<'sar_status_changed'> {
  userId?: string;
  sarId: string;
  status: string;
}

export interface SarFileUploadedEvent extends CaseEventBase<'sar_file_uploaded'> {
  userId?: string;
  sarId: string;
  filename: string;
}

/** A SAR (SAR generation) changed state; separate from the Legacy SAR report events above. */
export type SarDeclarationEventType = Extract<
  CaseEventType,
  | 'sar_declaration_created'
  | 'sar_declaration_sent_for_review'
  | 'sar_declaration_recalled'
  | 'sar_declaration_sent_back'
  | 'sar_declaration_filed'
  | 'sar_declaration_cancelled'
>;

export interface SarDeclarationEvent extends CaseEventBase<SarDeclarationEventType> {
  userId?: string;
  sarId: string;
  detail: string | null;
}

export interface EntityAnnotatedEvent extends CaseEventBase<'entity_annotated'> {
  userId?: string;
  annotation: TagEntityAnnotationDto | CommentEntityAnnotationDto | FileEntityAnnotationDto;
}

export interface CaseEntityAddedEvent extends CaseEventBase<'entity_added'> {
  userId?: string | null;
  /** UUID of the manual link, not the client object id. */
  entityId: string;
  /** Client the link points at, when the event payload could be parsed. */
  tableName?: string;
  objectId?: string;
}

export interface CaseEntityRemovedEvent extends CaseEventBase<'entity_removed'> {
  userId?: string | null;
  /** UUID of the manual link, not the client object id. */
  entityId: string;
  /** Client the link pointed at, when the event payload could be parsed. */
  tableName?: string;
  objectId?: string;
}

export interface ScreeningMatchReviewedEvent extends CaseEventBase<'screening_match_reviewed'> {
  userId?: string | null;
  status: 'pending' | 'confirmed_hit' | 'no_hit' | 'skipped';
  matchId: string;
}

/** A reviewer submitted a tentative review on a screening match. */
export interface ScreeningMatchCommentedEvent extends CaseEventBase<'screening_match_commented'> {
  userId?: string | null;
  status: ScreeningMatchTentativeReviewStatus;
  comment: string;
  matchId: string;
}

/** A screening reached its final status, for a decision or a continuous screening. */
export interface ScreeningReviewedEvent extends CaseEventBase<'sanction_check_reviewed'> {
  userId?: string | null;
  status: 'confirmed_hit' | 'no_hit';
}

export type CaseEvent =
  | CaseCreatedEvent
  | CaseStatusUpdatedEvent
  | CaseOutcomeUpdatedEvent
  | DecisionAddedEvent
  | CommentAddedEvent
  | NameUpdatedEvent
  | CaseTagsUpdatedEvent
  | FileAddedEvent
  | InboxChangedEvent
  | RuleSnoozeCreatedEvent
  | DecisionReviewedEvent
  | CaseSnoozedEvent
  | CaseUnsnoozedEvent
  | CaseAssignedEvent
  | SarCreatedEvent
  | SarDeletedEvent
  | SarStatusChangedEvent
  | SarFileUploadedEvent
  | SarDeclarationEvent
  | EntityAnnotatedEvent
  | CaseEntityAddedEvent
  | CaseEntityRemovedEvent
  | ScreeningMatchReviewedEvent
  | ScreeningMatchCommentedEvent
  | ScreeningReviewedEvent;

async function adaptCaseEventDto(caseEventDto: CaseEventDto, marbleCoreApiClient: MarbleCoreApi): Promise<CaseEvent> {
  const baseEvent = {
    eventType: caseEventDto.event_type,
    id: caseEventDto.id,
    caseId: caseEventDto.case_id,
    createdAt: caseEventDto.created_at,
    inboxId: caseEventDto.inbox_id,
  };

  return match<CaseEventDto, Promise<CaseEvent>>(caseEventDto)
    .with({ event_type: 'case_created' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
    }))
    .with({ event_type: 'status_updated' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      newStatus: dto.new_value,
    }))
    .with({ event_type: 'outcome_updated' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      newOutcome: dto.new_value,
    }))
    .with({ event_type: 'decision_added' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
    }))
    .with({ event_type: 'comment_added' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      comment: dto.additional_note,
    }))
    .with({ event_type: 'name_updated' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      newName: dto.new_value,
    }))
    .with({ event_type: 'tags_updated' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      tagIds: dto.new_value.split(','),
    }))
    .with({ event_type: 'file_added' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      fileName: dto.additional_note,
    }))
    .with({ event_type: 'inbox_changed' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      newInboxId: dto.new_value,
    }))
    .with({ event_type: 'rule_snooze_created' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      comment: dto.additional_note,
      ruleSnoozeId: dto.resource_id,
      resourceType: dto.resource_type,
      additionalNote: dto.additional_note,
    }))
    .with({ event_type: 'decision_reviewed' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      comment: dto.additional_note,
      status: dto.new_value,
      previous: dto.previous_value,
      decisionId: dto.resource_id,
    }))
    .with({ event_type: 'case_snoozed' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      snoozeUntil: dto.new_value,
    }))
    .with({ event_type: 'case_unsnoozed' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
    }))
    .with({ event_type: 'case_assigned' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      assignedTo: dto.new_value,
    }))
    .with({ event_type: 'sar_created' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      sarId: dto.resource_id,
    }))
    .with({ event_type: 'sar_deleted' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      sarId: dto.resource_id,
    }))
    .with({ event_type: 'sar_status_changed' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      sarId: dto.resource_id,
      status: dto.new_value,
    }))
    .with({ event_type: 'sar_file_uploaded' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      sarId: dto.resource_id,
      filename: dto.new_value,
    }))
    .with(
      {
        event_type: P.union(
          'sar_declaration_created',
          'sar_declaration_sent_for_review',
          'sar_declaration_recalled',
          'sar_declaration_sent_back',
          'sar_declaration_filed',
          'sar_declaration_cancelled',
        ),
      },
      async (dto) => ({
        ...baseEvent,
        eventType: dto.event_type,
        userId: dto.user_id,
        sarId: dto.resource_id,
        detail: dto.new_value || null,
      }),
    )
    .with({ event_type: 'entity_added' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      entityId: dto.resource_id,
      ...parseCaseEntityRef(dto.new_value),
    }))
    .with({ event_type: 'entity_removed' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      entityId: dto.resource_id,
      ...parseCaseEntityRef(dto.previous_value),
    }))
    .with({ event_type: 'screening_match_reviewed' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      status: dto.new_value,
      matchId: dto.resource_id,
    }))
    .with({ event_type: 'screening_match_commented' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      status: dto.new_value,
      comment: dto.additional_note,
      matchId: dto.resource_id,
    }))
    .with({ event_type: 'sanction_check_reviewed' }, async (dto) => ({
      ...baseEvent,
      eventType: dto.event_type,
      userId: dto.user_id,
      status: dto.new_value,
    }))
    .with({ event_type: 'entity_annotated' }, async (dto) => {
      const annotation = await marbleCoreApiClient.getAnnotation(dto.resource_id);
      return {
        ...baseEvent,
        eventType: dto.event_type,
        userId: dto.user_id,
        annotation,
      };
    })

    .exhaustive();
}

function isShownCaseEvent(dto: CaseEventDto): boolean {
  if (!caseEventTypes.includes(dto.event_type)) return false;
  // Tentative reviews are shown on continuous screenings only, not on decision screenings.
  if (dto.event_type === 'screening_match_commented') return dto.resource_type === 'continuous_screening_match';
  return true;
}

/**
 * Skips event types this frontend doesn't know yet, so a newer backend can't break the case page,
 * and tentative reviews of decision screening matches.
 */
export function adaptCaseEvents(dtos: CaseEventDto[], marbleCoreApiClient: MarbleCoreApi): Promise<CaseEvent[]> {
  return Promise.all(dtos.filter(isShownCaseEvent).map((event) => adaptCaseEventDto(event, marbleCoreApiClient)));
}

function parseCaseEntityRef(value: string): { tableName: string; objectId: string } | undefined {
  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== 'object' || parsed === null) return undefined;

    const tableName = 'table_name' in parsed && typeof parsed.table_name === 'string' ? parsed.table_name.trim() : '';
    const objectId = 'object_id' in parsed && typeof parsed.object_id === 'string' ? parsed.object_id.trim() : '';
    if (!tableName || !objectId) return undefined;

    return { tableName, objectId };
  } catch {
    return undefined;
  }
}

//
// Case Files
//

interface CaseFile {
  id: string;
  caseId: string;
  fileName: string;
  createdAt: string;
}

function adaptCaseFile(dto: CaseFileDto): CaseFile {
  return {
    id: dto.id,
    caseId: dto.case_id,
    fileName: dto.file_name,
    createdAt: dto.created_at,
  };
}

type CaseEntity = {
  tableName: string;
  objectId: string;
  /** Available client object data, or null */
  data: {
    [key: string]: any;
  } | null;
};

function adaptCaseEntity(dto: CaseEntityDto): CaseEntity {
  return {
    tableName: dto.table_name,
    objectId: dto.object_id,
    data: dto.data,
  };
}

export interface ScreeningReviewCase {
  id: string;
  type: CaseDto['type'];
  createdAt: string;
  name: string;
  status: CaseStatus;
  outcome: CaseOutcome;
  inboxId: string;
  snoozedUntil?: string;
  assignedTo?: string;
  continuousScreenings: ContinuousScreening[];
}

export function adaptScreeningReviewCase(dto: ScreeningReviewCaseDto): ScreeningReviewCase {
  return {
    id: dto.id,
    type: dto.type,
    createdAt: dto.created_at,
    name: dto.name,
    status: dto.status,
    outcome: dto.outcome,
    inboxId: dto.inbox_id,
    snoozedUntil: dto.snoozed_until,
    assignedTo: dto.assigned_to,
    continuousScreenings: dto.continuous_screenings.map(adaptContinuousScreening),
  };
}

export interface CaseDetail extends Case {
  decisions: {
    id: string;
    createdAt: string;
    triggerObject: Record<string, DataModelObjectValue>;
    triggerObjectType: string;
    outcome: DecisionOutcome;
    pivotValues: {
      id?: string;
      value?: string;
    }[];
    reviewStatus?: ReviewStatus;
    scenario: {
      id: string;
      name: string;
      scenarioIterationId: string;
      version: number;
    };
    score: number;
    error?: Error;
  }[];
  continuousScreenings: ContinuousScreening[];
  events: CaseEvent[];
  files: CaseFile[];
  entities: CaseEntity[];
}

export async function adaptCaseDetail(dto: CaseDetailDto, marbleCoreApiClient: MarbleCoreApi): Promise<CaseDetail> {
  return {
    ...adaptCase(dto),
    decisions: dto.decisions.map((decisionDto) => ({
      id: decisionDto.id,
      createdAt: decisionDto.created_at,
      triggerObject: decisionDto.trigger_object,
      triggerObjectType: decisionDto.trigger_object_type,
      outcome: decisionDto.outcome,
      reviewStatus: decisionDto.review_status,
      pivotValues: decisionDto.pivot_values.map(({ pivot_id, pivot_value }) => ({
        id: pivot_id ?? undefined,
        value: pivot_value ?? undefined,
      })),
      scenario: {
        id: decisionDto.scenario.id,
        name: decisionDto.scenario.name,
        scenarioIterationId: decisionDto.scenario.scenario_iteration_id,
        version: decisionDto.scenario.version,
      },
      score: decisionDto.score,
    })),
    continuousScreenings: dto.continuous_screenings.map(adaptContinuousScreening),
    events: await adaptCaseEvents(dto.events, marbleCoreApiClient),
    files: dto.files.map(adaptCaseFile),
    entities: dto.entities.map(adaptCaseEntity),
  };
}

interface CaseCreateBody {
  name: string;
  inboxId: string;
  decisionIds?: string[];
}

export interface CaseObjectReference {
  objectType: string;
  objectId: string;
}

export function adaptCaseObjectReferences(objects: CaseObjectReference[]): CaseEntityRefDto[] {
  return objects.map(({ objectType, objectId }) => ({ table_name: objectType, object_id: objectId }));
}

export function adaptCaseCreateBody(body: CaseCreateBody): CreateCaseBodyDto {
  return {
    name: body.name,
    inbox_id: body.inboxId,
    decision_ids: body.decisionIds?.filter(Boolean),
  };
}

export interface CaseUpdateBody {
  name?: string;
  inboxId?: string;
  status?: CaseStatus;
  outcome?: CaseOutcome;
}

export function adaptUpdateCaseBodyDto(body: CaseUpdateBody): UpdateCaseBodyDto {
  return {
    name: body.name,
    inbox_id: body.inboxId,
    status: body.status,
    outcome: body.outcome,
  };
}

//
// Suspicious Activity Report
//

export type SuspiciousActivityReportStatus = 'pending' | 'completed';
export const suspiciousActivityReportStatuses = ['pending', 'completed'];

export interface SuspiciousActivityReport {
  id: string;
  createdAt: string;
  status: SuspiciousActivityReportStatus;
  hasFile: boolean;
  createdBy: string;
}

export function adaptSuspiciousActivityReport(dto: SuspiciousActivityReportDto): SuspiciousActivityReport {
  return {
    id: dto.id,
    createdAt: dto.created_at,
    status: dto.status,
    hasFile: dto.has_file,
    createdBy: dto.created_by,
  };
}

export type PivotObject = {
  /** The "object_id" field of the pivot object. Can be null if the pivot type is "field" or if the pivot does point to another unique field than "object_id", and the object has not been ingested yet. */
  pivotObjectId?: string;
  /** The actual pivot value, as on the decision. This value is used for grouping decisions. */
  pivotValue: string;
  pivotId?: string;
  pivotType: 'field' | 'object';
  /** Name of the entity on which the pivot value is found. */
  pivotObjectName: string;
  /** Name of the field used as a pivot value */
  pivotFieldName: string;
  /** Whether the pivot object has been ingested or not (only for pivot type "object") */
  isIngested: boolean;
  /** Metadata of the pivot object, if it has been ingested (only for pivot type "object") */
  pivotObjectMetadata?: {
    validFrom?: string;
    [key: string]: any;
  };
  /** -> Data of the pivot object, if it is a pivot object and it has been ingested (only for pivot type "object"), otherwise {key:value} with the pivot field used. If it is an ingested object, may include nested objects {link_name:{object}} where link_name is the name of a link pointing from the pivot object, and object is the full data present on the object found following that link. */
  pivotObjectData: ClientObjectDetail;
  numberOfDecisions: number;
};

/**
 * Stable key identifying a pivot object among a case's pivot objects. Prefers the
 * table name and object id (same format as entity keys), because several pivot objects
 * can share the same id or value string (e.g. a User "123" and a Merchant "123" under
 * polymorphic belongs_to) and must not be merged. Falls back to the value when the id is absent.
 */
function getPivotObjectKey(pivotObject: Pick<PivotObject, 'pivotObjectName' | 'pivotObjectId' | 'pivotValue'>): string {
  return pivotObject.pivotObjectId
    ? getEntityKey({ tableName: pivotObject.pivotObjectName, objectId: pivotObject.pivotObjectId })
    : pivotObject.pivotValue;
}

/**
 * A client shown on the case page. It comes either from a pivot object found on the case
 * decisions, or from an entity manually linked to the case. A case can have both, or only one kind.
 */
export type CaseClient = {
  /** Stable key identifying the client among the case's clients, used as route param. */
  key: string;
  tableName: string;
  /** The "object_id" of the client, when known (always known for entities). */
  objectId?: string;
  /** Whether the client object exists in the ingested data. */
  isIngested: boolean;
  /** Data of the client object, as much as is known (only the pivot field for a non ingested pivot). */
  object: DataModelObject;
} & ({ kind: 'pivot'; pivotObject: PivotObject } | { kind: 'entity'; entity: CaseEntity });

function getEntityKey(entity: Pick<CaseEntity, 'tableName' | 'objectId'>): string {
  return `${entity.tableName}:${entity.objectId}`;
}

function adaptPivotClient(pivotObject: PivotObject): CaseClient {
  const validFrom = pivotObject.pivotObjectData.metadata.validFrom;
  return {
    kind: 'pivot',
    key: getPivotObjectKey(pivotObject),
    tableName: pivotObject.pivotObjectName,
    objectId: pivotObject.pivotObjectId,
    isIngested: pivotObject.isIngested,
    object: {
      data: pivotObject.pivotObjectData.data,
      ...(validFrom ? { metadata: { validFrom } } : {}),
    },
    pivotObject,
  };
}

function adaptEntityClient(entity: CaseEntity): CaseClient {
  return {
    kind: 'entity',
    key: getEntityKey(entity),
    tableName: entity.tableName,
    objectId: entity.objectId,
    isIngested: entity.data !== null,
    object: { data: entity.data ?? {} },
    entity,
  };
}

/**
 * Pivot objects first, then manually added entities. An entity pointing to an object
 * already present as a pivot object is merged into it.
 */
export function getCaseClients(pivotObjects: PivotObject[], entities: CaseEntity[]): CaseClient[] {
  const pivotClients = pivotObjects.map(adaptPivotClient);
  const pivotObjectKeys = new Set(
    pivotClients.flatMap((client) =>
      client.objectId ? [getEntityKey({ tableName: client.tableName, objectId: client.objectId })] : [],
    ),
  );
  const entityClients = entities.filter((entity) => !pivotObjectKeys.has(getEntityKey(entity))).map(adaptEntityClient);

  return [...pivotClients, ...entityClients];
}

export function adaptPivotObject(dto: PivotObjectDto): PivotObject {
  return {
    pivotObjectId: dto.pivot_object_id,
    pivotValue: dto.pivot_value,
    pivotId: dto.pivot_id,
    pivotType: dto.pivot_type,
    pivotObjectName: dto.pivot_object_name,
    pivotFieldName: dto.pivot_field_name,
    isIngested: dto.is_ingested,
    pivotObjectData: adaptClientObjectDetail(dto.pivot_object_data),
    numberOfDecisions: dto.number_of_decisions,
  };
}

type CaseProofOrigin = 'data_model' | 'internal';

type CaseReviewProof = {
  id: string;
  type: string;
  origin: CaseProofOrigin;
  reason: string;
};

type CaseReviewContent = {
  version: string;
  output: string;
  proofs: CaseReviewProof[];
  thought?: string;
  summary?: string;
} & ({ ok: true; sanityCheck?: undefined } | { ok: false; sanityCheck: string });

export type CaseReview = {
  id: string;
  status: AiCaseReviewStatus;
  createdAt: string;
  updatedAt: string;
  reaction: 'ok' | 'ko' | null;
  version: string;
  review: CaseReviewContent | null;
};

function adaptCaseReviewProof(dto: CaseReviewProofDto): CaseReviewProof {
  return {
    id: dto.id,
    type: dto.type,
    origin: dto.origin,
    reason: dto.reason,
  };
}

function adaptCaseReviewContent(dto: CaseReviewContentDto): CaseReviewContent {
  const base = {
    version: dto.version,
    output: dto.output,
    thought: dto.thought,
    proofs: dto.proofs.map(adaptCaseReviewProof),
    summary: dto.summary,
  } as const;
  if (!dto.ok) {
    return { ...base, ok: false, sanityCheck: dto.sanity_check };
  }
  return { ...base, ok: true };
}

export function adaptCaseReview(dto: CaseReviewDto): CaseReview {
  return {
    id: dto.id,
    status: dto.status,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
    reaction: dto.reaction,
    version: dto.version,
    review: dto.review ? adaptCaseReviewContent(dto.review) : null,
  };
}

export type AiCaseReviewStatus = 'pending' | 'completed' | 'failed' | 'insufficient_funds';

export type AiCaseReviewListItem = {
  id: string;
  caseId: string;
  status: AiCaseReviewStatus;
  createdAt: string;
  reaction: 'ok' | 'ko' | null;
  review: CaseReviewContent | null;
};

export function adaptAiCaseReviewListItem(dto: AiCaseReviewListItemDto): AiCaseReviewListItem {
  return {
    id: dto.id,
    caseId: dto.case_id,
    status: dto.status,
    createdAt: dto.created_at,
    reaction: dto.reaction ?? null,
    review: dto.review ? adaptCaseReviewContent(dto.review) : null,
  };
}

export type DetailedCaseDecision = {
  id: string;
  createdAt: string;
  triggerObject: Record<string, DataModelObjectValue>;
  triggerObjectType: string;
  outcome: DecisionOutcome;
  pivotValues: {
    id?: string;
    value?: string;
  }[];
  reviewStatus?: ReviewStatus;
  scenario: {
    id: string;
    name: string;
    scenarioIterationId: string;
    version: number;
  };
  score: number;
  rules: RuleExecution[];
  screenings: {
    id: string;
    status: ScreeningStatus;
    partial: boolean;
    count: number;
    name: string;
  }[];
};

export function adaptDetailedCaseDecision(dto: DetailedCaseDecisionDto): DetailedCaseDecision {
  return {
    id: dto.id,
    createdAt: dto.created_at,
    triggerObject: dto.trigger_object,
    triggerObjectType: dto.trigger_object_type,
    outcome: dto.outcome,
    pivotValues: dto.pivot_values.map(({ pivot_id, pivot_value }) => ({
      id: pivot_id ?? undefined,
      value: pivot_value ?? undefined,
    })),
    reviewStatus: dto.review_status,
    scenario: {
      id: dto.scenario.id,
      name: dto.scenario.name,
      scenarioIterationId: dto.scenario.scenario_iteration_id,
      version: dto.scenario.version,
    },
    score: dto.score,
    rules: dto.rules.map((r) => adaptRuleExecutionDto(r, false)),
    screenings: dto.screenings ?? [],
  };
}

export const DEFAULT_CASE_PAGINATION_SIZE = 50;

type CaseFilters = {
  snoozed?: boolean;
  statuses?: CaseStatus[];
  name?: string;
  dateRange?: DateRangeFilter;
  inboxIds?: string[];
  assigneeId?: string;
  tagId?: string;
  qualification?: 'green' | 'yellow' | 'red';
  type?: Case['type'][];
};

export type CaseFiltersWithPagination = FiltersWithPagination<CaseFilters>;
