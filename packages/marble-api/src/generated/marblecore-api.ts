/**
 * Marble Core API
 * 1.0.0
 * DO NOT MODIFY - This file has been generated using oazapfts.
 * See https://www.npmjs.com/package/oazapfts
 */
import * as Oazapfts from "@oazapfts/runtime";
import * as QS from "@oazapfts/runtime/query";
export const defaults: Oazapfts.Defaults<Oazapfts.CustomHeaders> = {
    headers: {},
    baseUrl: "http://localhost:8080"
};
const oazapfts = Oazapfts.runtime(defaults);
export const servers = {
    localDevlopmentServer: "http://localhost:8080"
};
export type Client360Table = {
    id: string;
    name: string;
    alias?: string;
    description?: string;
    caption_field: string;
    ready: boolean;
};
export type ConstantDto = ((string | null) | (number | null) | (boolean | null) | (ConstantDto[] | null) | ({
    [key: string]: ConstantDto;
} | null)) | null;
export type NodeDto = {
    id?: string;
    name?: string;
    constant?: ConstantDto;
    children?: NodeDto[];
    named_children?: {
        [key: string]: NodeDto;
    };
};
export type CreateCustomerAggregateBodyDto = {
    name: string;
    "type": "period";
    expression: NodeDto;
    /** ID of the customer record used to evaluate the aggregate. */
    customer_id: string;
    /** ISO 8601 duration defining the comparison period. */
    time_slice: string;
};
export type CustomerAggregateResultDto = {
    name: string;
    value: number;
};
export type CustomerAggregateDto = {
    id: string;
    name: string;
    "type": "period";
    expression: NodeDto;
    /** ISO 8601 duration defining the comparison period. */
    time_slice: string;
    results?: CustomerAggregateResultDto[];
};
export type Token = {
    access_token: string;
    token_type: string;
    expires_at: string;
    /** Session max age set by the token organization, in seconds. Absent when the instance default applies. */
    session_max_age_seconds?: number;
    /** Session idle timeout set by the token organization, in seconds. Absent when the instance default applies. */
    session_idle_timeout_seconds?: number;
};
export type CredentialsDto = {
    credentials: {
        organization_id: string;
        auth_tenant_id?: string;
        /** Roles bound to the principal. Omitted when the principal has none. */
        roles?: string[];
        actor_identity: {
            user_id?: string;
            email?: string;
            first_name?: string;
            last_name?: string;
            api_key_name?: string;
        };
        /** Permissions granted by bindings whose conditions are met for this request. */
        permissions: string[];
        /** Whether the current sign-in used a second factor. */
        used_second_factor: boolean;
    };
    /** Visibility of each app section for the principal (true means visible). Sections left out are visible. */
    sections?: {
        [key: string]: boolean;
    };
};
export type OrganizationEnvironmentDto = "production" | "staging" | "demo";
export type UserOrganizationDto = {
    id: string;
    name: string;
    roles: string[];
    environment: OrganizationEnvironmentDto;
};
export type CustomRoleDto = {
    /** Organization-scoped role slug, for example org/fraud.analyst. */
    slug: string;
    name: string;
    permissions: string[];
    /** Visibility of each app section for this role (true means visible). */
    sections: {
        [key: string]: boolean;
    };
};
export type CreateCustomRoleBody = {
    /** Organization-scoped role slug, for example org/fraud.analyst. */
    slug: string;
    name: string;
};
export type UpdateCustomRolePermissionsBody = {
    /** Organization-scoped role slug. */
    role: string;
    /** Permission names replacing the role's current permissions. */
    permissions: string[];
};
export type OutcomeDto = "approve" | "review" | "decline" | "block_and_review" | "unknown";
export type ReviewStatusDto = "pending" | "approve" | "decline";
export type Pagination = {
    has_next_page: boolean;
};
export type CaseStatusDto = "pending" | "investigating" | "closed" | "waiting_for_action" | "snoozed";
export type CaseContributorDto = {
    id: string;
    case_id: string;
    user_id: string;
    created_at: string;
};
export type CaseTagDto = {
    id: string;
    case_id: string;
    tag_id: string;
    created_at: string;
};
export type CaseDto = {
    id: string;
    created_at: string;
    decisions_count: number;
    name: string;
    status: CaseStatusDto;
    outcome: "false_positive" | "valuable_alert" | "confirmed_risk" | "unset";
    review_level?: "probable_false_positive" | "investigate" | "escalate";
    inbox_id: string;
    contributors: CaseContributorDto[];
    tags: CaseTagDto[];
    snoozed_until?: string;
    assigned_to?: string;
    "type": "decision" | "continuous_screening";
    due_at?: string;
};
export type Error = {
    code: number;
    message: string;
};
export type PivotValueDto = {
    pivot_id: string | null;
    pivot_value: string | null;
};
export type DecisionDto = {
    id: string;
    "case"?: CaseDto;
    created_at: string;
    error?: Error;
    outcome: OutcomeDto;
    pivot_values: PivotValueDto[];
    review_status?: ReviewStatusDto;
    scenario: {
        id: string;
        name: string;
        scenario_iteration_id: string;
        version: number;
    };
    score: number;
    trigger_object: {
        [key: string]: any;
    };
    trigger_object_type: string;
    scheduled_execution_id?: string;
};
export type ComponentsSchemasTagEntityAnnotationDtoAllOf0 = {
    id: string;
    case_id: string;
    annotated_by: string;
    created_at: string;
    object_type: string;
    object_id: string;
};
export type CommentEntityAnnotationDto = ComponentsSchemasTagEntityAnnotationDtoAllOf0 & {
    "type": "comment";
    payload: {
        /** body of the comment */
        text: string;
    };
};
export type TagEntityAnnotationDto = {
    id: string;
    case_id: string;
    annotated_by: string;
    created_at: string;
    object_type: string;
    object_id: string;
} & {
    "type": "tag";
    payload: {
        tag_id: string;
    };
};
export type FileEntityAnnotationDto = ComponentsSchemasTagEntityAnnotationDtoAllOf0 & {
    "type": "file";
    payload: {
        caption: string;
        files: {
            id: string;
            filename: string;
            thumbnail_url?: string;
            content_type?: string;
        }[];
    };
};
export type RiskTagEntityAnnotationDto = ComponentsSchemasTagEntityAnnotationDtoAllOf0 & {
    "type": "risk_tag";
    payload: {
        tag: "sanctions" | "peps" | "adverse-media";
        continuous_screening_id?: string;
        opensanction_entity_id?: string;
    };
};
export type GroupedAnnotations = {
    comments: CommentEntityAnnotationDto[];
    tags: TagEntityAnnotationDto[];
    files: FileEntityAnnotationDto[];
    risk_tags: RiskTagEntityAnnotationDto[];
};
export type ComponentsSchemasTagEntityAnnotationDtoAllOf1 = {
    "type": "tag";
    payload: {
        tag_id: string;
    };
};
export type ComponentsSchemasCommentEntityAnnotationDtoAllOf1 = {
    "type": "comment";
    payload: {
        /** body of the comment */
        text: string;
    };
};
export type ComponentsSchemasRiskTagEntityAnnotationDtoAllOf1 = {
    "type": "risk_tag";
    payload: {
        tag: "sanctions" | "peps" | "adverse-media";
        continuous_screening_id?: string;
        opensanction_entity_id?: string;
    };
};
export type CreateAnnotationDto = (ComponentsSchemasTagEntityAnnotationDtoAllOf1 | ComponentsSchemasCommentEntityAnnotationDtoAllOf1 | ComponentsSchemasRiskTagEntityAnnotationDtoAllOf1) & {
    caseId?: string;
};
export type CaseEntityRefDto = {
    /** Table name; blank or whitespace-only values are rejected */
    table_name: string;
    /** Arbitrary object identifier; does not need to be a UUID */
    object_id: string;
};
export type CreateCaseBodyDto = {
    name: string;
    inbox_id: string;
    /** Optional manual links; duplicate (table_name, object_id) pairs are rejected */
    entities?: CaseEntityRefDto[];
    decision_ids?: string[];
};
export type CaseDecisionDto = {
    id: string;
    created_at: string;
    trigger_object: {
        [key: string]: any;
    };
    trigger_object_type: string;
    outcome: OutcomeDto;
    pivot_values: PivotValueDto[];
    review_status?: ReviewStatusDto;
    scenario: {
        id: string;
        name: string;
        scenario_iteration_id: string;
        version: number;
    };
    score: number;
    error?: Error;
};
export type CaseEntityDto = {
    table_name: string;
    /** Arbitrary object identifier; does not need to be a UUID */
    object_id: string;
    /** Available client object data, or null */
    data: {
        [key: string]: any;
    } | null;
};
export type ScreeningEntityDto = "Thing" | "Address" | "Airplane" | "Asset" | "Associate" | "Company" | "CryptoWallet" | "Debt" | "Directorship" | "Employment" | "Family" | "Identification" | "LegalEntity" | "Membership" | "Occupancy" | "Organization" | "Ownership" | "Passport" | "Payment" | "Person" | "Position" | "PublicBody" | "Representation" | "Sanction" | "Security" | "Succession" | "UnknownLink" | "Vessel" | "Vehicle";
export type ScreeningQueryDto = {
    schema: ScreeningEntityDto;
    properties: {
        [key: string]: string[];
    };
};
export type ContinuousScreeningRequestDto = {
    search_input: {
        queries: {
            [key: string]: ScreeningQueryDto;
        };
    };
};
export type ContinuousScreeningDtoBase = {
    id: string;
    org_id: string;
    continuous_screening_config_id: string;
    continuous_screening_config_stable_id: string;
    case_id?: string;
    status: "in_review" | "confirmed_hit" | "no_hit";
    trigger_type: string;
    request: ContinuousScreeningRequestDto;
    partial: boolean;
    number_of_matches: number;
    created_at: string;
    updated_at: string;
};
export type ScreeningSanctionEntityDto = {
    id: string;
    schema: "Sanction";
    properties: {
        [key: string]: string[];
    };
};
export type ScreeningMatchPayloadDto = {
    id: string;
    match: boolean;
    score: number;
    schema: ScreeningEntityDto;
    caption: string;
    properties: {
        sanctions?: ScreeningSanctionEntityDto[];
    } & {
        [key: string]: string[];
    };
    /** Non-zero Motiva scoring features, keyed by feature name */
    features?: {
        [key: string]: number;
    };
    /** Motiva scoring explanations (explain=true), keyed by feature name */
    explanations?: {
        [key: string]: {
            score?: number;
            weighted?: number;
            detail?: string;
        };
    };
};
export type ContinuousScreeningMatchPayloadDto = ScreeningMatchPayloadDto & {
    datasets: string[];
    target: boolean;
};
export type ScreeningMatchTentativeReviewStatusDto = "confirmed_hit" | "no_hit";
export type ScreeningMatchCommentDto = {
    id: string;
    author_id: string;
    comment: string;
    /** Set when the comment carries a tentative review that a newer one replaced. The active tentative review is returned on the match instead. */
    tentative_review?: {
        status: ScreeningMatchTentativeReviewStatusDto;
        /** The inbox of the case when the tentative review was submitted */
        inbox_id?: string;
        superseded_at?: string;
    };
    created_at: string;
};
export type ScreeningMatchTentativeReviewDto = {
    id: string;
    author_id: string;
    comment: string;
    status: ScreeningMatchTentativeReviewStatusDto;
    /** The inbox of the case when the tentative review was submitted */
    inbox_id: string;
    created_at: string;
} | null;
export type ContinuousScreeningMatchBaseDto = {
    id: string;
    continuous_screening_id: string;
    status: "pending" | "confirmed_hit" | "no_hit" | "skipped";
    payload: ContinuousScreeningMatchPayloadDto;
    reviewed_by?: string;
    comments: ScreeningMatchCommentDto[];
    tentative_review: ScreeningMatchTentativeReviewDto;
    created_at: string;
    updated_at: string;
};
export type ContinuousScreeningMatchScreeningEntityDto = ContinuousScreeningMatchBaseDto & {
    opensanction_entity_id: string;
};
export type ContinuousScreeningMarbleToScreeningEntityDto = {
    trigger_type: "object_added" | "object_updated";
} & ContinuousScreeningDtoBase & {
    object_type: string;
    object_id: string;
    object_internal_id: string;
    matches: ContinuousScreeningMatchScreeningEntityDto[];
};
export type OpenSanctionsEntityDto = {
    id: string;
    caption: string;
    schema: ScreeningEntityDto;
    properties: {
        [key: string]: string[];
    };
    datasets: string[];
};
export type ContinuousScreeningMatchMarbleDto = ContinuousScreeningMatchBaseDto & {
    object_type: string;
    object_id: string;
};
export type ContinuousScreeningScreeningEntityToMarbleDto = {
    trigger_type: "dataset_updated";
} & ContinuousScreeningDtoBase & {
    opensanction_entity_id: string;
    opensanction_entity_payload: OpenSanctionsEntityDto;
    matches: ContinuousScreeningMatchMarbleDto[];
};
export type ContinuousScreeningDto = ContinuousScreeningMarbleToScreeningEntityDto | ContinuousScreeningScreeningEntityToMarbleDto;
export type CaseEventDtoBase = {
    id: string;
    case_id: string;
    created_at: string;
    event_type: string;
    /** Previous value; may be empty. For entity_removed, a JSON-serialized CaseEntityRefDto string. */
    previous_value: string;
    inbox_id?: string;
};
export type CaseCreatedEventDto = {
    event_type: "case_created";
} & CaseEventDtoBase & {
    user_id?: string;
};
export type CaseStatusForCaseEventDto = "pending" | "investigating" | "closed" | "open" | "discarded" | "resolved";
export type CaseStatusUpdatedEventDto = {
    event_type: "status_updated";
} & CaseEventDtoBase & {
    new_value: CaseStatusForCaseEventDto;
    user_id: string;
};
export type Outcome = "false_positive" | "valuable_alert" | "confirmed_risk" | "unset";
export type CaseOutcomeUpdatedEventDto = {
    event_type: "outcome_updated";
} & CaseEventDtoBase & {
    new_value: Outcome;
    user_id: string;
};
export type DecisionAddedEventDto = {
    event_type: "decision_added";
} & CaseEventDtoBase & {
    user_id?: string;
};
export type CommentAddedEventDto = {
    event_type: "comment_added";
} & CaseEventDtoBase & {
    additional_note: string;
    user_id: string;
};
export type NameUpdatedEventDto = {
    event_type: "name_updated";
} & CaseEventDtoBase & {
    new_value: string;
    user_id: string;
};
export type CaseTagsUpdatedEventDto = {
    event_type: "tags_updated";
} & CaseEventDtoBase & {
    /** comma separated list of tag ids */
    new_value: string;
    user_id: string;
};
export type FileAddedEventDto = {
    event_type: "file_added";
} & CaseEventDtoBase & {
    additional_note: string;
    user_id: string;
};
export type InboxChangedEventDto = {
    event_type: "inbox_changed";
} & CaseEventDtoBase & {
    new_value: string;
    user_id: string;
};
export type RuleSnoozeCreatedDto = {
    event_type: "rule_snooze_created";
} & CaseEventDtoBase & {
    additional_note: string;
    resource_id: string;
    resource_type: string;
    user_id: string;
};
export type DecisionReviewedEventDto = {
    event_type: "decision_reviewed";
} & CaseEventDtoBase & {
    /** The note added by the user to justify the review */
    additional_note: string;
    /** The new review_status of the decision */
    new_value: "approve" | "decline";
    /** The previous review_status of the decision */
    previous_value: string;
    /** The id of the decision being reviewed */
    resource_id: string;
    resource_type: "decision";
    user_id: string;
};
export type CaseSnoozedDto = {
    event_type: "case_snoozed";
} & CaseEventDtoBase & {
    user_id: string;
    new_value: string;
    previous_value?: string;
};
export type CaseUnsnoozedDto = {
    event_type: "case_unsnoozed";
} & CaseEventDtoBase & {
    user_id: string;
    new_value: string;
    previous_value?: string;
};
export type CaseAssignedEventDto = {
    event_type: "case_assigned";
} & CaseEventDtoBase & {
    /** ID of the user the case was assigned to */
    new_value: string;
    user_id?: string;
};
export type SarCreatedEventDto = {
    event_type: "sar_created";
} & CaseEventDtoBase & {
    user_id?: string;
    /** Resource being created, should be `sar` */
    resource_type: string;
    /** ID of the suspicious activity report being created */
    resource_id: string;
};
export type SarDeletedEventDto = {
    event_type: "sar_deleted";
} & CaseEventDtoBase & {
    user_id?: string;
    /** Resource being deleted, should be `sar` */
    resource_type: string;
    /** ID of the suspicious activity report being deleted */
    resource_id: string;
};
export type SarStatusChangedEventDto = {
    event_type: "sar_status_changed";
} & CaseEventDtoBase & {
    /** New status for the suspicious activity report */
    new_value: string;
    user_id?: string;
    /** Resource being modified, should be `sar` */
    resource_type: string;
    /** ID of the suspicious activity report being modified */
    resource_id: string;
};
export type SarFileUploadedEventDto = {
    event_type: "sar_file_uploaded";
} & CaseEventDtoBase & {
    /** Name of the file that was uploaded */
    new_value: string;
    user_id?: string;
    /** Resource being modified, should be `sar` */
    resource_type: string;
    /** ID of the suspicious activity report the file was uploaded to */
    resource_id: string;
};
export type ComponentsSchemasSarDeclarationFiledEventDtoAllOf1 = {
    new_value?: string;
    user_id?: string;
    /** Should be `sar_declaration` */
    resource_type: string;
    /** ID of the SAR */
    resource_id: string;
};
export type SarDeclarationCreatedEventDto = {
    event_type: "sar_declaration_created";
} & CaseEventDtoBase & ComponentsSchemasSarDeclarationFiledEventDtoAllOf1;
export type SarDeclarationSentForReviewEventDto = {
    event_type: "sar_declaration_sent_for_review";
} & CaseEventDtoBase & ComponentsSchemasSarDeclarationFiledEventDtoAllOf1;
export type SarDeclarationRecalledEventDto = {
    event_type: "sar_declaration_recalled";
} & CaseEventDtoBase & ComponentsSchemasSarDeclarationFiledEventDtoAllOf1;
export type SarDeclarationSentBackEventDto = {
    event_type: "sar_declaration_sent_back";
} & CaseEventDtoBase & ComponentsSchemasSarDeclarationFiledEventDtoAllOf1;
export type SarDeclarationFiledEventDto = {
    event_type: "sar_declaration_filed";
} & CaseEventDtoBase & {
    new_value?: string;
    user_id?: string;
    /** Should be `sar_declaration` */
    resource_type: string;
    /** ID of the SAR */
    resource_id: string;
};
export type SarDeclarationCancelledEventDto = {
    event_type: "sar_declaration_cancelled";
} & CaseEventDtoBase & ComponentsSchemasSarDeclarationFiledEventDtoAllOf1;
export type EntityAnnotatedEventDto = {
    event_type: "entity_annotated";
} & CaseEventDtoBase & {
    /** Name of the file that was uploaded */
    new_value: string;
    user_id?: string;
    /** Resource being modified, should be `annotation` */
    resource_type: string;
    /** ID of the annotation */
    resource_id: string;
    /** The type of annotation */
    additional_note: string;
};
export type CaseEntityAddedEventDto = {
    event_type: "entity_added";
} & CaseEventDtoBase & {
    user_id?: string | null;
    /** JSON-serialized CaseEntityRefDto string for the added entity */
    new_value: string;
    resource_type: "case_manual_entity";
    /** UUID of the manual link, not the client object_id */
    resource_id: string;
};
export type CaseEntityRemovedEventDto = {
    event_type: "entity_removed";
} & CaseEventDtoBase & {
    user_id?: string | null;
    /** Empty for entity_removed */
    new_value: string;
    /** JSON-serialized CaseEntityRefDto string for the removed entity */
    previous_value: string;
    resource_type: "case_manual_entity";
    /** UUID of the manual link, not the client object_id */
    resource_id: string;
};
export type ScreeningMatchReviewedEventDto = {
    event_type: "screening_match_reviewed";
} & CaseEventDtoBase & {
    user_id?: string | null;
    /** The new status of the continuous screening match */
    new_value: "pending" | "confirmed_hit" | "no_hit" | "skipped";
    /** The previous status of the continuous screening match */
    previous_value?: string;
    resource_type: "continuous_screening_match";
    /** The id of the continuous screening match */
    resource_id: string;
};
export type ScreeningMatchCommentedEventDto = {
    event_type: "screening_match_commented";
} & CaseEventDtoBase & {
    user_id?: string | null;
    /** The status of the tentative review */
    new_value: "confirmed_hit" | "no_hit";
    /** The comment that carries the tentative review */
    additional_note: string;
    resource_type: "continuous_screening_match" | "screening_match";
    /** The id of the screening match */
    resource_id: string;
};
export type ScreeningReviewedEventDto = {
    event_type: "sanction_check_reviewed";
} & CaseEventDtoBase & {
    user_id?: string | null;
    /** The final status of the screening */
    new_value: "confirmed_hit" | "no_hit";
    /** The previous status of the screening, for continuous screenings */
    previous_value?: string;
    /** A decision for a decision screening, or the continuous screening */
    resource_type: "decision" | "continuous_screening";
    resource_id: string;
};
export type CaseEventDto = CaseCreatedEventDto | CaseStatusUpdatedEventDto | CaseOutcomeUpdatedEventDto | DecisionAddedEventDto | CommentAddedEventDto | NameUpdatedEventDto | CaseTagsUpdatedEventDto | FileAddedEventDto | InboxChangedEventDto | RuleSnoozeCreatedDto | DecisionReviewedEventDto | CaseSnoozedDto | CaseUnsnoozedDto | CaseAssignedEventDto | SarCreatedEventDto | SarDeletedEventDto | SarStatusChangedEventDto | SarFileUploadedEventDto | SarDeclarationCreatedEventDto | SarDeclarationSentForReviewEventDto | SarDeclarationRecalledEventDto | SarDeclarationSentBackEventDto | SarDeclarationFiledEventDto | SarDeclarationCancelledEventDto | EntityAnnotatedEventDto | CaseEntityAddedEventDto | CaseEntityRemovedEventDto | ScreeningMatchReviewedEventDto | ScreeningMatchCommentedEventDto | ScreeningReviewedEventDto;
export type CaseFileDto = {
    id: string;
    case_id: string;
    created_at: string;
    file_name: string;
};
export type CaseDetailDto = CaseDto & {
    decisions: CaseDecisionDto[];
    /** Manually linked entities only; always returned, empty when no manual links exist */
    entities: CaseEntityDto[];
    continuous_screenings: ContinuousScreeningDto[];
    events: CaseEventDto[];
    files: CaseFileDto[];
};
export type UpdateCaseBodyDto = {
    name?: string;
    inbox_id?: string;
    status?: CaseStatusDto;
    outcome?: Outcome;
};
export type AssignCaseBodyDto = {
    user_id: string;
};
export type EvaluationErrorCodeDto = "UNEXPECTED_ERROR" | "UNDEFINED_FUNCTION" | "WRONG_NUMBER_OF_ARGUMENTS" | "MISSING_NAMED_ARGUMENT" | "ARGUMENTS_MUST_BE_INT_OR_FLOAT" | "ARGUMENTS_MUST_BE_INT_FLOAT_OR_TIME" | "ARGUMENT_MUST_BE_INTEGER" | "ARGUMENT_MUST_BE_STRING" | "ARGUMENT_MUST_BE_BOOLEAN" | "ARGUMENT_MUST_BE_LIST" | "ARGUMENT_MUST_BE_CONVERTIBLE_TO_DURATION" | "ARGUMENT_MUST_BE_TIME" | "ARGUMENT_REQUIRED" | "ARGUMENT_INVALID_TYPE" | "LIST_NOT_FOUND" | "DATABASE_ACCESS_NOT_FOUND" | "PAYLOAD_FIELD_NOT_FOUND" | "NULL_FIELD_READ" | "NO_ROWS_READ" | "DIVISION_BY_ZERO" | "PAYLOAD_FIELD_NOT_FOUND" | "RUNTIME_EXPRESSION_ERROR";
export type EvaluationErrorDto = {
    error: EvaluationErrorCodeDto;
    message: string;
    argument_index?: number;
    argument_name?: string;
};
export type NodeEvaluationDto = {
    return_value: {
        value?: ConstantDto;
        is_omitted: boolean;
    };
    errors: EvaluationErrorDto[] | null;
    children?: NodeEvaluationDto[];
    named_children?: {
        [key: string]: NodeEvaluationDto;
    };
    skipped?: boolean;
};
export type RuleExecutionDto = {
    error?: Error;
    description: string;
    name: string;
    outcome: "hit" | "no_hit" | "snoozed" | "error";
    result: boolean;
    rule_id: string;
    score_modifier: number;
    rule_evaluation?: NodeEvaluationDto;
};
export type DetailedCaseDecisionDto = CaseDecisionDto & {
    rules: RuleExecutionDto[];
    screenings?: {
        id: string;
        status: "in_review" | "confirmed_hit";
        name: string;
        partial: boolean;
        count: number;
    }[];
};
export type UpdateCaseEntitiesBodyDto = {
    /** Duplicate (table_name, object_id) pairs are rejected, regardless of extra properties */
    entities: CaseEntityRefDto[];
};
export type ClientObjectDetailDto = {
    /** Metadata of the object, in particular the ingestion date. Only present if the object has actually been ingested. */
    metadata: {
        valid_from?: string;
        /** object type in the data model that the data corresponds to */
        object_type: string;
        /** Whether the object can be annotated or not. True for all objects that have been ingested, and for pivot objects that have the "object_id" field from a link. */
        can_be_annotated: boolean;
    };
    /** The actual data of the object, as described in the client data model. */
    data: {
        object_id: string;
        updated_at: string;
        [key: string]: any;
    };
    related_objects: {
        /** The name of the link pointing to the object */
        link_name?: string;
        related_object_detail?: ClientObjectDetailDto;
    }[];
    annotations?: GroupedAnnotations;
};
export type PivotObjectDto = {
    /** The "object_id" field of the pivot object. Can be null if the pivot type is "field" or if the pivot does point to another unique field than "object_id", and the object has not been ingested yet. */
    pivot_object_id?: string;
    /** The actual pivot value, as on the decision. This value is used for grouping decisions. */
    pivot_value: string;
    pivot_id?: string;
    pivot_type: "field" | "object";
    /** Name of the entity on which the pivot value is found. */
    pivot_object_name: string;
    /** Name of the field used as a pivot value */
    pivot_field_name: string;
    /** Whether the pivot object has been ingested or not (only for pivot type "object") */
    is_ingested: boolean;
    pivot_object_data: ClientObjectDetailDto;
    /** Number of decisions that have this pivot value */
    number_of_decisions: number;
};
export type NextCaseIdDto = {
    id: string;
};
export type CaseReviewFeedbackDto = ("ok" | "ko") | null;
export type CaseReviewProofDto = {
    /** The id of the object (could be the object_id if organization data model object) */
    id: string;
    /** The type of the object (case, decision, account, transaction, etc.) */
    "type": string;
    /** The origin of the object (organization data model object or internal object) */
    origin: "data_model" | "internal";
    /** The reason why the object was used to justify the review */
    reason: string;
};
export type GroundingCitationDto = {
    /** Title of the source */
    title: string;
    /** Domain of the source (not used for now) */
    domain: string;
    /** URL of the source */
    url: string;
    /** Date of the source */
    date: string;
};
export type KycAnalysisDto = {
    /** Output of LLM analysis on a pivot object */
    analysis: string;
    /** Name of the entity on which the pivot value is found. */
    entity_name: string;
    /** List of source used in the analysis. The analysis uses anchors ([1][2]), these anchors are used to justify the analysis and the index follow the list order */
    citations: GroundingCitationDto[];
};
export type CaseReviewOkDto = {
    ok: true;
};
export type CaseReviewNotOkDto = {
    ok: false;
    sanity_check: string;
};
export type CaseReviewContentDto = {
    version: string;
    output: string;
    proofs: CaseReviewProofDto[];
    thought?: string;
    /** The enrichments of the pivot objects (null if the feature is disabled) */
    pivot_enrichments?: {
        results?: KycAnalysisDto[];
    } | null;
    /** Summary of the case review by ai */
    summary?: string;
} & (CaseReviewOkDto | CaseReviewNotOkDto);
export type CaseReviewDto = {
    id: string;
    status: "pending" | "completed" | "failed" | "insufficient_funds";
    created_at: string;
    updated_at: string;
    reaction: CaseReviewFeedbackDto;
    version: string;
    review?: CaseReviewContentDto;
};
export type AiCaseReviewListItemDto = {
    id: string;
    case_id: string;
    status: "pending" | "completed" | "failed" | "insufficient_funds";
    created_at: string;
    updated_at: string;
    reaction?: CaseReviewFeedbackDto;
    review?: CaseReviewContentDto;
};
export type CaseMassUpdateChangeStatusDto = {
    case_ids: string[];
    action: "close" | "reopen";
};
export type CaseMassUpdateAssignDto = {
    case_ids: string[];
    action: "assign";
    assign: {
        assignee_id: string;
    };
};
export type CaseMassUpdateMoveToInboxDto = {
    case_ids: string[];
    action: "move_to_inbox";
    move_to_inbox: {
        inbox_id: string;
    };
};
export type SuspiciousActivityReportDto = {
    id: string;
    status: "pending" | "completed";
    has_file: boolean;
    created_by: string;
    created_at: string;
};
export type SuspiciousActivityReportBodyDto = {
    status?: "pending" | "completed";
    file?: Blob;
};
export type SarMappingsDto = {
    tables: {
        table: string;
        item_kind: string | null;
        fields: {
            field: string;
            item_kind: string;
            fact_path: string;
        }[];
    }[];
};
export type SarFactNodeDto = {
    kind: "group" | "fact";
    /** The generic fact key; it describes meaning and never identifies a value. */
    key?: string;
    /** The generic fact label, in English. */
    label?: string;
    /** The name of the format's slot. */
    field_name?: string;
    description?: string;
    template: string;
    exported?: boolean;
    repeatable?: boolean;
    min: number;
    /** Null when unbounded. */
    max?: number | null;
    items_editable?: boolean;
    object_backed?: boolean;
    "type"?: "string" | "date" | "decimal" | "integer" | "boolean" | "code" | "reference";
    required?: boolean;
    editable?: boolean;
    source?: "copied" | "judgment" | "format_parameter" | "computed" | "narrative";
    min_length?: number;
    max_length?: number;
    pattern?: string;
    fraction_digits?: number;
    code_list?: string;
    code_or_text?: boolean;
    other_precision_template?: string;
    ref_targets?: string[];
    ref_or_text?: boolean;
    mappable?: boolean;
    fact_path?: string;
    item_kind?: string;
    children?: SarFactNodeDto[];
};
export type SarFactCodeListDto = {
    name: string;
    codes: {
        code: string;
        label: string;
    }[];
    unknown_code?: string | null;
    other_codes?: string[];
    unavailable?: boolean;
};
export type SarFactSchemaDto = {
    format_key?: string;
    sections: SarFactNodeDto[];
    code_lists?: {
        [key: string]: SarFactCodeListDto;
    };
};
export type SarIssueSeverityDto = "blocking" | "warning";
export type SarIssueDto = {
    path: string;
    code: string;
    message: string;
    severity: SarIssueSeverityDto;
    rule_id?: string;
    params?: {
        [key: string]: string;
    };
    /** True when the analyst chose to ignore this Warning. */
    ignored?: boolean;
};
export type SarErrorDto = {
    message: string;
    error_code: string;
    details?: {
        issues?: SarIssueDto[];
    };
};
export type SarFormatStatusDto = "active" | "deprecated" | "retired";
export type SarFormatDto = {
    format_key: string;
    family: string;
    country: string;
    version: string;
    status: SarFormatStatusDto;
};
export type SarSpecNodeDto = {
    name: string;
    template: string;
    kind: "group" | "field";
    min: number;
    /** -1 when unbounded */
    max: number;
    attribute?: boolean;
    "export": boolean;
    export_id?: boolean;
    "type"?: "string" | "date" | "decimal" | "integer" | "boolean" | "code" | "ref";
    nature?: "copied" | "judgment" | "setting" | "computed" | "analyst";
    min_length?: number;
    max_length?: number;
    pattern?: string;
    fraction_digits?: number;
    code_list?: string;
    ref_targets?: string[];
    ref_or_text?: boolean;
    code_or_text?: boolean;
    /** Semantic key of this field or group in the format. */
    fact?: string;
    /** On a code field whose code list has other codes, the template of the field that takes the free-text precision when one of them is chosen. */
    other_precision?: string;
    label?: string;
    description?: string;
    children?: SarSpecNodeDto[];
};
export type SarCodeDto = {
    value: string;
    label: string;
};
export type SarCodeListDto = {
    name: string;
    codes?: SarCodeDto[];
    unavailable?: boolean;
    source?: string;
    unknown_code?: string;
    other_codes?: string[];
};
export type SarRuleDto = {
    id: string;
    kind: string;
    scope?: string;
    description: string;
    severity: SarIssueSeverityDto;
};
export type SarSpecDto = {
    format_key: string;
    root: SarSpecNodeDto;
    code_lists: {
        [key: string]: SarCodeListDto;
    };
    rules: SarRuleDto[];
};
export type SarFormatSettingsDto = {
    values: {
        [key: string]: string;
    };
    issues: SarIssueDto[];
    missing: string[];
    invalid: string[];
    complete: boolean;
};
export type SarFormatSettingsBodyDto = {
    values: {
        [key: string]: string;
    };
};
export type SarDeclarationStatusDto = "pending" | "in_review" | "filed" | "cancelled";
export type SarDeclarationSummaryDto = {
    id: string;
    case_id: string;
    format_key: string;
    version: number;
    created_at: string;
    updated_at: string;
    status?: SarDeclarationStatusDto;
    filed_at?: string | null;
    receipt_reference?: string | null;
    cancelled_at?: string | null;
    cancel_reason?: string | null;
    complement_of?: string | null;
    complement_of_receipt_reference?: string | null;
};
export type SarCreateDeclarationBodyDto = {
    format_key: string;
    /** Optional Filed SAR id to start a pre-filled Complement from. */
    complement_of?: string;
};
export type SarJobStatusDto = "pending" | "running" | "done" | "failed";
export type SarGenerationStateDto = {
    status: SarJobStatusDto;
    job_id: string;
    error: string | null;
};
export type SarSourceRefDto = {
    table: string;
    object_id: string;
    field: string;
    raw_value: string;
};
export type SarComputationDto = {
    name: string;
    inputs: string[];
};
export type SarConfidenceLevelDto = "high" | "medium" | "low";
export type SarValueAlternativeDto = {
    value: string;
    label?: string;
    confidence: SarConfidenceLevelDto;
};
export type SarValueDto = {
    value: string;
    origin: "llm" | "org_setting" | "computed" | "manual" | "mapping";
    /** The value was entered or confirmed by a person. */
    human_value?: boolean;
    sources: SarSourceRefDto[] | null;
    justification?: string;
    confidence?: "low" | "medium" | "high";
    reviewed: boolean;
    computation?: SarComputationDto;
    task_id?: string;
    cleared: boolean;
    /** Ranked runner-up values the Case Agent considered, best first. */
    alternatives?: SarValueAlternativeDto[];
};
export type SarObjectRefDto = {
    table: string;
    object_id: string;
};
export type SarDocumentDto = {
    values: {
        [key: string]: SarValueDto;
    };
    items: {
        [key: string]: string[];
    };
    item_sources: {
        [key: string]: SarObjectRefDto[];
    };
};
export type SarTodoDto = {
    kind: "issue" | "low_confidence" | "question" | "review_finding";
    severity: "blocking" | "review" | "warning";
    code?: string;
    paths: string[] | null;
    message: string;
    params?: {
        [key: string]: string;
    };
    ref_id?: string;
};
export type SarDeclarationActionDto = "send_for_review" | "recall" | "send_back" | "file" | "cancel" | "draft_complement";
export type SarAcknowledgmentDto = {
    id: string;
    file_name: string;
    content_type?: string;
    size?: number;
    created_at: string;
};
export type SarDocumentDeliveryModeDto = "embedded_xml" | "zip_package" | "listed_only";
export type SarExportDocumentDto = {
    case_file_id: string;
    file_name: string;
    mime_type: string;
    size?: number | null;
    attachment_type?: string | null;
    label?: string | null;
    delivery_mode?: (SarDocumentDeliveryModeDto) | null;
};
export type SarFilingDto = {
    export_id: string;
    receipt_reference: string;
    /** The date the regulator received the SAR. */
    filed_at: string;
    filed_by: string;
    recorded_at?: string;
    acknowledgment: (SarAcknowledgmentDto) | null;
    /** Frozen list of supporting documents attached at filing. */
    documents?: SarExportDocumentDto[];
    /** The case timeline event recorded when the SAR was filed. */
    case_event_id?: string;
    /** When the filing package was downloaded. Absent until that download is recorded. */
    package_downloaded_at?: string;
    /** When a follow-up reminder is due. Absent until one is scheduled. */
    reminder_at?: string;
};
export type SarStructuredContextSectionDto = {
    text: string;
    draft_text?: string | null;
    origin: "llm" | "manual";
    reviewed: boolean;
    human_value?: boolean;
    max_length?: number | null;
    updated_at?: string | null;
};
export type SarStructuredContextDto = {
    analysis: SarStructuredContextSectionDto;
    actions: SarStructuredContextSectionDto;
    composed_max_length?: number | null;
    composed_length?: number | null;
    rewrite_supported?: boolean;
};
export type SarConfidenceRatingRoleDto = "analyst" | "validator";
export type SarConfidenceRatingDto = {
    section_key: string;
    role: SarConfidenceRatingRoleDto;
    user_id: string;
    rating: SarConfidenceLevelDto;
    note?: string | null;
    updated_at: string;
    /** The section changed since it was rated. An outdated rating does not count; the section must be rated again. */
    outdated: boolean;
};
export type SarRatingSectionDto = {
    key: string;
    label: string;
};
export type SarDeclarationDto = {
    id: string;
    case_id: string;
    format_key: string;
    format_status: string;
    version: number;
    /** A generation finished or wrote to the document. Active jobs can also temporarily lock edits. */
    selection_frozen?: boolean;
    /** The selection update reached the limit on linked objects added for context. */
    context_truncated?: boolean;
    /** The original narrative generated by the Case Agent, when available. */
    narrative_draft?: string;
    analysis: string;
    extra_info: string;
    exports_count: number;
    last_export_at: string | null;
    active_job_id: string | null;
    generation: (SarGenerationStateDto) | null;
    /** The latest standalone pre-fill of the Inputs. */
    prefill?: (SarGenerationStateDto) | null;
    /** The latest job that drafted the Analysis section of Structured context. */
    analysis_generation?: (SarGenerationStateDto) | null;
    document: SarDocumentDto;
    issues: SarIssueDto[] | null;
    todo: SarTodoDto[] | null;
    resolved?: {
        [key: string]: string;
    };
    status?: SarDeclarationStatusDto;
    /** The state transitions the current user may make now. */
    allowed_actions?: SarDeclarationActionDto[];
    submitted_at?: string | null;
    submitted_by?: string | null;
    filing?: (SarFilingDto) | null;
    cancelled_at?: string | null;
    cancelled_by?: string | null;
    cancel_reason?: string | null;
    structured_context?: (SarStructuredContextDto) | null;
    confidence_ratings?: SarConfidenceRatingDto[];
    rating_sections?: SarRatingSectionDto[];
    linked_documents_count?: number;
    complement_of?: string | null;
    complement_of_receipt_reference?: string | null;
};
export type SarFieldInputDto = {
    path: string;
    value: string;
};
export type SarUpdateFieldsBodyDto = {
    version: number;
    fields: SarFieldInputDto[];
};
export type SarAddItemBodyDto = {
    version: number;
    container: string;
};
export type SarAddItemResponseDto = {
    item: string;
    state: SarDeclarationDto;
};
export type SarRemoveItemBodyDto = {
    version: number;
    item: string;
};
export type SarMarkReviewedBodyDto = {
    version: number;
    paths: string[];
};
export type SarXsdErrorDto = {
    message: string;
    line?: number;
    /** The concrete Format path the error points to, when known. */
    path?: string;
};
export type SarXsdCheckDto = {
    status: "passed" | "failed";
    errors: SarXsdErrorDto[];
};
export type SarExportArtifactDto = {
    kind: "xml" | "package" | "manifest";
    file_name: string;
    size?: number | null;
    download_path?: string | null;
};
export type SarExportDto = {
    id: string;
    declaration_id: string;
    declaration_version: number;
    sha256: string;
    created_by: string | null;
    created_at: string;
    /** The check of the generated file against the format's XSD. Absent when the check did not run. */
    xsd_check?: (SarXsdCheckDto) | null;
    documents?: SarExportDocumentDto[];
    artifacts?: SarExportArtifactDto[];
};
export type SarVersionBodyDto = {
    version: number;
};
export type SarUpdateAnalysisBodyDto = {
    version: number;
    analysis: string;
    extra_info: string;
};
export type SarLinkOptionDto = {
    name: string;
    kind: "to_single" | "to_many";
    target_table: string;
};
export type SarReachedFromDto = {
    table: string;
    object_id: string;
    link: string;
};
export type SarCitationDto = {
    kind: "object" | "alert" | "document" | "rule" | "note";
    label: string;
    table?: string;
    object_id?: string;
    /** A rule or guide reference, or a case file id. */
    reference?: string;
};
export type SarSuggestionDto = {
    state: "suggested" | "included" | "excluded";
    reason: string;
    sources?: SarCitationDto[];
};
export type SarCandidateDto = {
    table: string;
    object_id: string;
    reason: "trigger_object" | "pivot" | "case_entity" | "linked";
    data: {
        [key: string]: any;
    } | null;
    links: SarLinkOptionDto[] | null;
    selected: boolean;
    context_only: boolean;
    reached_from: (SarReachedFromDto) | null;
    suggestion?: (SarSuggestionDto) | null;
};
export type SarNavigateResponseDto = {
    objects: SarCandidateDto[] | null;
    next_cursor: string | null;
};
export type SarSelectedObjectDto = {
    table: string;
    object_id: string;
    snapshot: {
        [key: string]: any;
    } | null;
    origin: "decision" | "ingested";
    reached_from: (SarReachedFromDto) | null;
    context_only: boolean;
    created_at: string;
};
export type SarSelectionAddDto = {
    table: string;
    object_id: string;
    reached_from?: SarReachedFromDto;
};
export type SarSelectionRemoveDto = {
    table: string;
    object_id: string;
};
export type SarUpdateSelectionBodyDto = {
    version: number;
    add?: SarSelectionAddDto[];
    remove?: SarSelectionRemoveDto[];
};
export type SarTaskDto = {
    id: string;
    kind: string;
    target_path: string;
    status: SarJobStatusDto;
    attempts: number;
    error?: string;
    started_at: string | null;
    finished_at: string | null;
};
export type SarJobDto = {
    id: string;
    declaration_id: string;
    /** generate writes the Draft, review re-checks it, prefill suggests Inputs before the first Draft, and analysis drafts the Analysis section of Structured context. */
    kind: "generate" | "review" | "prefill" | "analysis";
    status: SarJobStatusDto;
    done: number;
    total: number;
    last_error?: string;
    attempt: number;
    max_attempts: number;
    tasks: SarTaskDto[] | null;
    created_at: string;
    updated_at: string;
};
export type SarQuestionOptionFillDto = {
    path: string;
    value: string;
};
export type SarQuestionOptionDto = {
    label: string;
    fills: SarQuestionOptionFillDto[] | null;
    remove_item?: string;
    clear?: string[] | null;
};
export type SarQuestionDto = {
    id: string;
    declaration_id: string;
    kind: "question" | "review_finding";
    status: "open" | "resolved" | "dismissed" | "replaced";
    /** major or minor for a review finding, blocking for a question that blocks the export */
    severity?: "blocking" | "major" | "minor";
    paths: string[] | null;
    text: string;
    options: SarQuestionOptionDto[] | null;
    /** Why the Case Agent asks. */
    reason?: string;
    /** The Inputs the Question is about, when it was raised before the first Draft. */
    objects?: SarObjectRefDto[];
    /** The case material, rules or notes the Question cites. */
    sources?: SarCitationDto[];
    created_at: string;
    closed_at: string | null;
};
export type SarChooseOptionBodyDto = {
    version: number;
    option_index: number;
};
export type SarAnswerQuestionBodyDto = {
    version: number;
    value: string;
    path?: string;
};
export type SarDismissQuestionBodyDto = {
    /** Why the analyst dismisses the Question and keeps their Human value. */
    reason?: string;
};
export type SarSendForReviewBodyDto = {
    version: number;
    note?: string;
};
export type SarSendBackBodyDto = {
    version: number;
    comment: string;
};
export type SarFileBodyDto = {
    version: number;
    /** The export sent to the regulator; it must be the latest export of the current version whose XSD check has not failed (a missing result does not block). */
    export_id: string;
    receipt_reference: string;
    filed_at: string;
    acknowledgment_id: string;
};
export type SarCancelBodyDto = {
    version: number;
    reason: string;
};
export type SarTransitionDto = {
    id: string;
    action: SarDeclarationActionDto;
    from_status: SarDeclarationStatusDto;
    to_status: SarDeclarationStatusDto;
    actor_id: string;
    created_at: string;
    /** The note sent for review, the comment sent back, or the cancel reason. */
    note?: string;
    export_id?: string;
};
export type SarExportSnapshotDto = {
    export_id: string;
    declaration_version: number;
    format_key: string;
    document: SarDocumentDto;
};
export type SarDocumentConstraintsDto = {
    max_count?: number | null;
    max_file_size_bytes?: number | null;
    max_total_size_bytes?: number | null;
    allowed_mime_types?: string[];
    label_max_length?: number | null;
    type_code_list?: (SarFactCodeListDto) | null;
    identity_type_codes?: string[];
};
export type SarDocumentIdentityDetailsDto = {
    document_number?: string | null;
    issuing_authority?: string | null;
    issuing_country?: string | null;
    issue_date?: string | null;
    expiry_date?: string | null;
};
export type SarDeclarationDocumentDto = {
    case_file_id: string;
    file_name: string;
    mime_type: string;
    size?: number | null;
    source: "case_file" | "comment" | "screening" | "uploaded";
    source_label?: string | null;
    created_at: string;
    selected: boolean;
    delivery_mode?: (SarDocumentDeliveryModeDto) | null;
    attachment_type?: string | null;
    label?: string | null;
    identity_details?: (SarDocumentIdentityDetailsDto) | null;
};
export type SarDocumentsResponseDto = {
    version: number;
    frozen: boolean;
    delivery_modes: SarDocumentDeliveryModeDto[];
    constraints: SarDocumentConstraintsDto;
    documents: SarDeclarationDocumentDto[];
    export_invalidated?: boolean;
};
export type SarDocumentUpdateDto = {
    case_file_id: string;
    selected: boolean;
    delivery_mode?: (SarDocumentDeliveryModeDto) | null;
    attachment_type?: string | null;
    label?: string | null;
    identity_details?: (SarDocumentIdentityDetailsDto) | null;
};
export type SarUpdateDocumentsBodyDto = {
    version: number;
    updates: SarDocumentUpdateDto[];
};
export type SarUpdateDocumentsResponseDto = {
    sar: SarDeclarationDto;
    documents: SarDocumentsResponseDto;
};
export type SarStructuredContextSectionKeyDto = "analysis" | "actions";
export type SarUpdateStructuredContextBodyDto = {
    version: number;
    section: SarStructuredContextSectionKeyDto;
    text?: string;
    accept?: boolean;
};
export type SarRewriteStructuredContextBodyDto = {
    version: number;
    instructions?: string;
};
export type SarStructuredContextProposalDto = {
    section: SarStructuredContextSectionKeyDto;
    proposed_text: string;
    rationale?: string | null;
};
export type SarPutConfidenceRatingBodyDto = {
    rating: SarConfidenceLevelDto;
    note?: string | null;
};
export type SarSuggestionUpdateDto = {
    table: string;
    object_id: string;
    state: "suggested" | "excluded";
};
export type SarUpdateSuggestionsBodyDto = {
    version: number;
    updates: SarSuggestionUpdateDto[];
};
export type SarIssueRefDto = {
    path: string;
    code: string;
};
export type SarIgnoreIssuesBodyDto = {
    version: number;
    issues: SarIssueRefDto[];
    ignored: boolean;
};
export type SarUndoQuestionResponseDto = {
    declaration: SarDeclarationDto;
    question: SarQuestionDto;
};
export type SarProposedChangeDto = {
    path: string;
    "from"?: string | null;
    to: string;
    replaces_human_value?: boolean;
};
export type SarProposedActionDto = {
    id: string;
    label: string;
    kind: "set_values" | "include_object" | "exclude_object" | "update_structured_context";
    status: "proposed" | "accepted" | "refused" | "expired";
    changes?: SarProposedChangeDto[];
    "object"?: SarObjectRefDto;
    section?: SarStructuredContextSectionKeyDto;
    text?: string;
};
export type SarMessageDto = {
    id: string;
    role: "analyst" | "agent";
    author_id?: string;
    text: string;
    /** The Fact the message is scoped to. */
    path?: string;
    sources?: SarCitationDto[];
    proposed_actions?: SarProposedActionDto[];
    created_at: string;
};
export type SarPostMessageBodyDto = {
    version: number;
    text: string;
    path?: string;
};
export type SarPostMessageResponseDto = {
    messages: SarMessageDto[];
};
export type SarDecideMessageActionBodyDto = {
    version: number;
    decision: "accept" | "refuse";
};
export type SarDecideMessageActionResponseDto = {
    message: SarMessageDto;
    declaration?: (SarDeclarationDto) | null;
};
export type SarAuditEventDto = {
    id: string;
    step: "inputs" | "draft" | "review";
    kind: "question" | "answer" | "edit" | "decision" | "message" | "transition" | "job";
    actor: "agent" | "analyst" | "system";
    actor_id?: string;
    summary: string;
    path?: string;
    detail?: string;
    created_at: string;
};
export type Tag = {
    id: string;
    name: string;
    color: string;
    organization_id: string;
    created_at: string;
    cases_count?: number;
};
export type ScheduledExecutionDto = {
    /** The effective dedup setting for this run (snapshotted from scenario at execution time) */
    deduplicate_objects: boolean;
    finished_at: string | null;
    id: string;
    /** Whether the execution was manual or not */
    manual: boolean;
    /** Number of manifest rows consumed (evaluated or skipped by dedup). Only advances for v2 batch executions. */
    manifest_rows_processed: number;
    /** Number of decisions who were created (matched the trigger condition) */
    number_of_created_decisions: number;
    /** Number of decisions who were executed (even if they did not match the trigger condition) */
    number_of_evaluated_decisions: number;
    /** Number of decisions who have been planned (using the preliminary filter of ingsted entities in the DB). Null before the execution initial filter has run. */
    number_of_planned_decisions: number | null;
    scenario_id: string;
    scenario_iteration_id: string;
    scenario_name: string;
    scenario_trigger_object_type: string;
    started_at: string;
    status: "pending" | "processing" | "success" | "failure" | "partial_failure" | "cancelling" | "cancelled";
};
export type DecisionDetailDto = DecisionDto & {
    rules: RuleExecutionDto[];
};
export type RuleSnoozeDto = {
    id: string;
    pivot_value: string;
    starts_at: string;
    ends_at: string;
    created_by_user: string;
    created_from_decision_id?: string;
    created_from_rule_id: string;
};
export type RuleSnoozeWithRuleIdDto = RuleSnoozeDto & {
    rule_id: string;
};
export type SnoozesOfDecisionDto = {
    decision_id: string;
    rule_snoozes: RuleSnoozeWithRuleIdDto[];
};
export type SnoozeDecisionInputDto = {
    rule_id: string;
    duration: string;
    comment?: string;
};
export type UploadLog = {
    started_at: string;
    finished_at: string;
    status: "success" | "failure" | "progressing" | "pending";
    lines_processed: number;
    num_rows_ingested: number;
};
export type DataModelObjectDto = {
    data: {
        [key: string]: any;
    };
    metadata: {
        valid_from: string;
    };
};
export type ClientDataListFilterDto = {
    /** Name of a field of the explored table. */
    field_name: string;
    /** 'contains' is a case-insensitive substring match (text fields). 'in' matches any of the values. The comparison operators apply to numbers and timestamps. */
    operator: "contains" | "in" | ">=" | "<=" | "<";
    /** A single value for every operator except 'in'. Numbers for number fields, strings otherwise (RFC 3339 for timestamps, 'true' or 'false' for booleans). */
    values: (string | number)[];
};
export type ClientDataListRequestBody = {
    exploration_options: {
        /** The table from which we want to start the exploration. */
        source_table_name: string;
        /** The main field on which we want to filter the objects */
        filter_field_name: string;
        /** The value of the main field on which we want to filter the objects, based on the 'source' object used as a reference. */
        filter_field_value: string | number;
        /** The field on which we want to order the objects (in descending order) */
        ordering_field_name: string;
        /** Additional filters on fields of the explored table, all applied together (AND). The same field can appear several times, e.g. to express a range. */
        filters?: ClientDataListFilterDto[];
    };
    /** The id of the object after which to paginate, using ordering by the specified field in 'exploration_options' */
    cursor_id?: string | number;
    /** The maximum number of objects to return */
    limit?: number;
};
export type FieldStatisticsDtoBase = object;
export type StringFieldStatisticsDto = {
    "type": "String";
} & FieldStatisticsDtoBase & {
    max_length?: number;
    format?: string;
};
export type BoolFieldStatisticsDto = {
    "type": "Bool";
} & FieldStatisticsDtoBase;
export type IntFieldStatisticsDto = {
    "type": "Int";
} & FieldStatisticsDtoBase & {
    max_length?: number;
};
export type FloatFieldStatisticsDto = {
    "type": "Float";
} & FieldStatisticsDtoBase & {
    max_length?: number;
};
export type TimestampFieldStatisticsDto = {
    "type": "Timestamp";
} & FieldStatisticsDtoBase;
export type IpAddressFieldStatisticsDto = {
    "type": "IpAddress";
} & FieldStatisticsDtoBase;
export type CoordsFieldStatisticsDto = {
    "type": "Coords";
} & FieldStatisticsDtoBase;
export type FieldStatisticsDto = StringFieldStatisticsDto | BoolFieldStatisticsDto | IntFieldStatisticsDto | FloatFieldStatisticsDto | TimestampFieldStatisticsDto | IpAddressFieldStatisticsDto | CoordsFieldStatisticsDto;
export type ClientDataListResponseDto = {
    data: ClientObjectDetailDto[];
    metadata: {
        field_statistics: {
            [key: string]: FieldStatisticsDto;
        };
    };
    pagination: {
        /** The id of the object after which to paginate, using ordering by the specified field in 'exploration_options' */
        next_cursor_id?: string | number;
        /** Whether there are more objects to paginate */
        has_next_page: boolean;
    };
};
export type CustomListDto = {
    id: string;
    name: string;
    description: string;
    kind: "text" | "cidrs";
    created_at: string;
    updated_at: string;
    /** Count of values in a custom list */
    values_count: {
        count: number;
        has_more: boolean;
    };
};
export type CreateCustomListBodyDto = {
    name: string;
    description: string;
    kind: "text" | "cidrs";
};
export type CustomListValueDto = {
    id: string;
    value: string;
};
export type CustomListWithValuesDto = CustomListDto & {
    values: CustomListValueDto[];
};
export type UpdateCustomListBodyDto = {
    name: string;
    description: string;
};
export type CreateCustomListValueBody = {
    value: string;
};
export type ScenarioDto = {
    id: string;
    archived: boolean;
    created_at: string;
    deduplicate_batch_objects: boolean;
    description: string;
    live_version_id?: string;
    /** Highest version among the scenario's iterations. Only returned when listing scenarios, and only once an iteration has a version. */
    latest_version?: number;
    name: string;
    organization_id: string;
    trigger_object_type: string;
};
export type ScenarioCreateInputDto = {
    description: string;
    name: string;
    trigger_object_type: string;
};
export type RuleCatalogLocalizedTextDto = {
    ar: string;
    en: string;
    fr: string;
};
export type RuleCatalogRuleDto = {
    prompt: string;
    name: RuleCatalogLocalizedTextDto;
    description: RuleCatalogLocalizedTextDto;
};
export type RuleCatalogDto = {
    rules: RuleCatalogRuleDto[];
};
export type ScenarioUpdateInputDto = {
    archived?: boolean;
    deduplicate_batch_objects?: boolean;
    description?: string;
    name?: string;
};
export type ScenarioCopyInputDto = {
    name?: string;
};
export type ScenarioAstValidateInputDto = {
    node?: NodeDto;
    expected_return_type?: "string" | "int" | "float" | "bool";
};
export type ScenarioValidationErrorCodeDto = "DATA_MODEL_NOT_FOUND" | "TRIGGER_OBJECT_NOT_FOUND" | "TRIGGER_CONDITION_REQUIRED" | "RULE_FORMULA_REQUIRED" | "FORMULA_MUST_RETURN_BOOLEAN" | "FORMULA_INCORRECT_RETURN_TYPE" | "SCORE_THRESHOLD_MISSING" | "SCORE_THRESHOLDS_MISMATCH";
export type ScenarioValidationErrorDto = {
    error: ScenarioValidationErrorCodeDto;
    message: string;
};
export type AstValidationDto = {
    errors: ScenarioValidationErrorDto[];
    evaluation: NodeEvaluationDto;
};
export type ScenarioRuleLatestVersionDto = {
    "type": "rule" | "screening";
    stable_id: string;
    name: string;
    latest_version: string;
};
export type ScenarioAstAiDescriptionDto = {
    /** The AI description for the AST expression */
    description: string;
    /** Whether the rule is valid, if not, no description will be generated */
    is_rule_valid: boolean;
};
export type UserRefDto = {
    user_id: string;
    /** First and last name, or the email when the user has neither. A deleted user keeps their name. */
    name: string;
};
export type ScenarioIterationDto = {
    id: string;
    scenario_id: string;
    version: number | null;
    created_at: string;
    updated_at: string;
    archived: boolean;
    /** The author's account of what this version changes and why. Null on drafts and on versions committed without a note. */
    version_note: string | null;
    /** When the draft was committed into this version. Null on drafts and on versions committed before this field existed. */
    committed_at: string | null;
    /** Who committed this version. Null on drafts, on old versions and on commits made with an API key. */
    committed_by: (UserRefDto) | null;
};
export type ScreeningConfigBodySectionDto = {
    enabled?: boolean;
    datasets?: string[];
    topics?: {
        [key: string]: string[];
    };
};
export type ScreeningConfigBodyFiltersDto = {
    sanctions?: ScreeningConfigBodySectionDto;
    peps?: ScreeningConfigBodySectionDto;
    adverse_media?: ScreeningConfigBodySectionDto;
    other?: ScreeningConfigBodySectionDto;
    custom?: ScreeningConfigBodySectionDto;
    "global"?: ScreeningConfigBodySectionDto;
};
export type ScreeningConfigDto = {
    id?: string;
    /** Identifies the screening config across iterations. A draft created from an iteration keeps it. Ignored on create and update. */
    stable_screening_config_id?: string;
    name?: string;
    description?: string;
    rule_group?: string;
    datasets?: string[];
    filters?: ScreeningConfigBodyFiltersDto;
    threshold?: number;
    forced_outcome?: OutcomeDto;
    trigger_rule?: NodeDto;
    entity_type?: "Thing" | "Person" | "Organization" | "Vehicle";
    /** Mapping from OpenSanction entity field to AST node. All entity types support the `name` field. Additional field will depend on the selected entity type. */
    query?: {
        name: NodeDto;
        [key: string]: NodeDto;
    };
    counterparty_id_expression?: NodeDto;
    /** Configuration of preprocessing steps for the counterparty name */
    preprocessing?: {
        /** Whether the counterparty name should go through Name Entity Recognition */
        use_ner?: boolean;
        /** Whether NER produces generic screening queries (true) or queries matching the detected classification (false). */
        ner_ignore_classification?: boolean;
        /** Whether to skip the rule if the counterparty name is under X characters */
        skip_if_under?: number;
        /** Whether to strip numbers from the counterparty name */
        remove_numbers?: boolean;
        /** Whether to strip items from a custom list from the counterparty name */
        ignore_list_id?: string;
    };
};
export type ScenarioIterationRuleMetadataDto = {
    id: string;
    /** Identifies the rule across iterations. A draft created from an iteration keeps it. */
    stable_rule_id: string;
    scenario_iteration_id: string;
    display_order: number;
    name: string;
    description: string;
    ai_description: string;
    rule_group: string;
    score_modifier: number;
    created_at: string;
};
export type ScenarioIterationRuleDto = ScenarioIterationRuleMetadataDto & {
    formula_ast_expression: (NodeDto) | null;
};
export type ScenarioIterationWithBodyDto = ScenarioIterationDto & {
    body: {
        screening_configs?: ScreeningConfigDto[];
        trigger_condition_ast_expression?: (NodeDto) | null;
        score_review_threshold?: number;
        score_block_and_review_threshold?: number;
        score_decline_threshold?: number;
        rules: ScenarioIterationRuleDto[];
        schedule?: string;
    };
};
export type CreateScenarioIterationRuleBodyDto = {
    scenario_iteration_id: string;
    display_order: number;
    name: string;
    description: string;
    rule_group: string;
    formula_ast_expression: (NodeDto) | null;
    score_modifier: number;
};
export type CreateScenarioIterationBody = {
    scenario_id: string;
    body?: {
        trigger_condition_ast_expression?: (NodeDto) | null;
        score_review_threshold?: number;
        score_block_and_review_threshold?: number;
        score_decline_threshold?: number;
        rules?: CreateScenarioIterationRuleBodyDto[];
    };
};
export type UpdateScenarioIterationBody = {
    body?: {
        trigger_condition_ast_expression?: (NodeDto) | null;
        score_review_threshold?: number;
        score_block_and_review_threshold?: number;
        score_decline_threshold?: number;
        schedule?: string;
    };
};
export type ScenarioValidationDto = {
    trigger: {
        errors: ScenarioValidationErrorDto[];
        trigger_evaluation: NodeEvaluationDto;
    };
    rules: {
        errors: ScenarioValidationErrorDto[];
        rules: {
            [key: string]: {
                errors: ScenarioValidationErrorDto[];
                rule_evaluation: NodeEvaluationDto;
            };
        };
    };
    screening_configs?: {
        trigger: {
            errors: ScenarioValidationErrorDto[];
            trigger_evaluation: NodeEvaluationDto;
        };
        query: {
            errors: ScenarioValidationErrorDto[];
            rule_evaluation: NodeEvaluationDto;
        };
        query_fields: {
            [key: string]: {
                errors: ScenarioValidationErrorDto[];
                rule_evaluation: NodeEvaluationDto;
            };
        };
        counterparty_id_expression: {
            errors: ScenarioValidationErrorDto[];
            rule_evaluation: NodeEvaluationDto;
        };
    }[];
    decision: {
        errors: ScenarioValidationErrorDto[];
    };
};
export type RuleSnoozeInformationDto = {
    rule_id: string;
    snooze_group_id: string;
    has_snoozes_active: boolean;
};
export type SnoozesOfIterationDto = {
    iteration_id: string;
    rule_snoozes: RuleSnoozeInformationDto[];
};
export type CommitScenarioIterationBody = {
    /** Trimmed by the backend. An empty note is stored as null. */
    version_note?: string;
};
export type ScreeningRequestDto = {
    threshold: number;
    limit: number;
    search_input: {
        queries: {
            [key: string]: ScreeningQueryDto;
        };
    };
};
export type ScreeningMatchDto = {
    id: string;
    entity_id: string;
    query_ids: string[];
    status: "pending" | "confirmed_hit" | "no_hit" | "skipped";
    datasets: any;
    payload: ScreeningMatchPayloadDto;
    enriched: boolean;
    comments: ScreeningMatchCommentDto[];
};
export type ScreeningSuccessDto = {
    id: string;
    config: {
        name: string;
    };
    unique_counterparty_identifier?: string;
    decision_id: string;
    status: "in_review" | "confirmed_hit";
    request: ScreeningRequestDto;
    initial_query?: ScreeningQueryDto[];
    partial: boolean;
    is_manual: boolean;
    matches: ScreeningMatchDto[];
};
export type ScreeningErrorDto = {
    id: string;
    config: {
        name: string;
    };
    unique_counterparty_identifier?: string;
    decision_id: string;
    status: "error";
    request?: ScreeningRequestDto;
    initial_query?: ScreeningQueryDto[];
    partial: boolean;
    is_manual: boolean;
    matches: ScreeningMatchDto[];
    error_codes: "all_fields_null_or_empty"[];
};
export type ScreeningDto = ScreeningSuccessDto | {
    id: string;
    config: {
        name: string;
    };
    unique_counterparty_identifier?: string;
    decision_id: string;
    status: "no_hit";
    request?: ScreeningRequestDto;
    initial_query?: ScreeningQueryDto[];
    partial: boolean;
    is_manual: boolean;
    matches: ScreeningMatchDto[];
} | ScreeningErrorDto;
export type OpenSanctionsCatalogDataset = {
    name: string;
    title: string;
    tag?: string;
};
export type OpenSanctionsCatalogSection = {
    name: string;
    title: string;
    datasets: OpenSanctionsCatalogDataset[];
};
export type OpenSanctionsCatalogDto = {
    sections: OpenSanctionsCatalogSection[];
};
export type ScreeningAvailableFiltersSection = {
    self?: string;
    datasets?: {
        section?: string;
        name: string;
        title: string;
    }[];
    topics?: {
        [key: string]: {
            name: string;
            title: string;
        }[];
    };
    enabled?: boolean;
};
export type ScreeningAvailableFilters = {
    provider: "opensanctions" | "lexisnexis";
    sections: {
        sanctions?: ScreeningAvailableFiltersSection;
        peps?: ScreeningAvailableFiltersSection;
        adverse_media?: ScreeningAvailableFiltersSection;
        other?: ScreeningAvailableFiltersSection;
        custom?: ScreeningAvailableFiltersSection;
        "global"?: ScreeningAvailableFiltersSection;
    };
};
export type ScreeningFileDto = {
    id: string;
    filename: string;
    created_at: string;
};
export type ScreeningAiSuggestionDto = {
    /** ID of the screening match this suggestion applies to */
    match_id: string;
    /** ID of the sanctioned entity proposed as a match */
    entity_id: string;
    /** AI assessment of the match */
    confidence: "probable_false_positive" | "inconclusive" | "investigate";
    /** Concise AI explanation for the suggestion (1–3 sentences) */
    reason: string;
    /** Schema version of the suggestion object */
    version: string;
    /** When the suggestion was generated */
    created_at: string;
};
export type UpdateScreeningMatchDto = {
    status: "confirmed_hit" | "no_hit";
    comment?: string;
    whitelist?: boolean;
};
export type ScreeningRefineDto = object;
export type ScreeningFreeformSearchConfigDto = {
    provider: string;
    filters: ScreeningConfigBodyFiltersDto;
    threshold?: number | null;
    limit: number;
};
export type ScreeningFreeformSearchDto = {
    id: string;
    user_id?: string;
    api_key_id?: string;
    created_at: string;
    search_input: {
        "type": "Thing" | "Person" | "Organization" | "Vehicle";
        query: {
            [key: string]: string[];
        };
    };
    search_config: ScreeningFreeformSearchConfigDto;
    is_saved: boolean;
    nb_hits: number;
    matches?: ScreeningMatchPayloadDto[];
};
export type OpenSanctionsUpstreamDatasetFreshnessDto = {
    version: string;
    name: string;
    last_export: string;
};
export type OpenSanctionsDatasetFreshnessDto = {
    upstream: OpenSanctionsUpstreamDatasetFreshnessDto;
    version: string;
    up_to_date: boolean;
};
export type Schema = {
    /** One of Thing, Person, Organization, or Vehicle must be provided */
    query: {
        Thing?: {
            name: string;
        };
        Person?: {
            name?: string;
            birthDate?: string;
            nationality?: string;
            passportNumber?: string;
            address?: string;
        };
        Organization?: {
            name?: string;
            country?: string;
            registrationNumber?: string;
            address?: string;
        };
        Vehicle?: {
            name?: string;
            registrationNumber?: string;
        };
    };
    datasets?: string[];
    threshold?: number;
};
export type ScreeningSavedSearch = {
    id: string;
    org_id: string;
    name: string;
    provider: string;
    config: Schema;
    created_at: string;
};
export type SaveScreeningSearchDto = {
    name: string;
    config: Schema;
};
export type UpdateScenarioIterationRuleBodyDto = {
    display_order?: number;
    name?: string;
    description?: string;
    rule_group?: string;
    formula_ast_expression?: (NodeDto) | null;
    score_modifier?: number;
};
export type ContinuousScreeningConfigDto = {
    id: string;
    stable_id: string;
    inbox_id: string;
    name: string;
    description?: string;
    object_types: string[];
    algorithm: string;
    datasets: string[];
    filters?: ScreeningConfigBodyFiltersDto;
    match_threshold: number;
    match_limit: number;
    enabled: boolean;
    created_at: string;
    updated_at: string;
};
export type ContinuousScreeningMappingFieldDto = {
    object_field_id: string;
    ftm_property: string;
};
export type ContinuousScreeningMappingConfigDto = {
    object_type: string;
    ftm_entity: string;
    object_field_mappings?: ContinuousScreeningMappingFieldDto[];
};
export type CreateContinuousScreeningConfigDto = {
    name: string;
    description?: string;
    inbox_id: string;
    algorithm?: string;
    datasets: string[];
    filters?: ScreeningConfigBodyFiltersDto;
    match_threshold: number;
    match_limit: number;
    object_types: string[];
    mapping_configs?: ContinuousScreeningMappingConfigDto[];
};
export type UpdateContinuousScreeningConfigDto = {
    name?: string;
    description?: string;
    inbox_id?: string;
    algorithm?: string;
    datasets?: string[];
    filters?: ScreeningConfigBodyFiltersDto;
    match_threshold?: number;
    match_limit?: number;
    enabled?: boolean;
    mapping_configs?: ContinuousScreeningMappingConfigDto[];
};
export type ContinuousScreeningObjectDto = {
    id: string;
    object_type: string;
    object_id: string;
    config_stable_id: string;
    created_at: string;
};
export type CreateContinuousScreeningObjectDto = {
    object_type: string;
    config_stable_id: string;
    object_id: string;
    object_payload?: object;
    /** Whether to skip screening the object immediately when adding it under monitoring */
    skip_screen?: boolean;
} | {
    object_type: string;
    config_stable_id: string;
    object_id?: string;
    object_payload: object;
    /** Whether to skip screening the object immediately when adding it under monitoring */
    skip_screen?: boolean;
};
export type DeleteContinuousScreeningObjectDto = {
    object_type: string;
    object_id: string;
    config_stable_id: string;
};
export type ContinuousScreeningDatasetUpdateSummaryDto = {
    id: string;
    dataset_name: string;
    version: string;
    live_version: string;
    title: string;
    is_current: boolean;
    total_items: number;
    status: "pending" | "processing" | "completed" | "failed";
    completion: {
        completed: number;
        processing: number;
        pending: number;
        failed: number;
        total: number;
        items_processed: number;
        items_total: number;
    };
    created_at: string;
};
export type ContinuousScreeningJobErrorDto = {
    id: string;
    update_job_id: string;
    details: object;
    created_at: string;
};
export type ContinuousScreeningUpdateJobSummaryDto = {
    id: string;
    status: "pending" | "processing" | "completed" | "failed";
    job_start: string;
    job_end: string;
    config_name: string;
    description: string;
    total_items: number;
    reception_time: string;
    version: string;
    items_processed?: number | null;
    errors: ContinuousScreeningJobErrorDto[];
};
export type ContinuousScreeningClientDataIndexingDto = {
    id: string;
    /** Full-dataset generation time. */
    job_date: string;
    total_items: number;
    version: string;
};
export type ContinuousScreeningClientDataIndexingResponseDto = {
    /** Full-dataset version. Empty when no dataset has been generated. */
    version: string;
    /** Version processed by Motiva. Null when Motiva has not indexed a dataset. */
    index_version: string | null;
    /** Whether Motiva has indexed the current full-dataset version. */
    index_current: boolean;
    /** Number of rows not yet indexed by Motiva. */
    pending_items: number;
    /** Dataset versions processed by Motiva. */
    items: ContinuousScreeningClientDataIndexingDto[];
    has_next_page: boolean;
};
export type CreateScreeningMatchCommentDto = {
    comment: string;
    /** Makes the comment a tentative review. Allowed only on a pending match of a screening in review, attached to a case. */
    tentative_review?: {
        status: ScreeningMatchTentativeReviewStatusDto;
    };
};
export type ScreeningReviewCaseDto = {
    id: string;
    "type": "decision" | "continuous_screening";
    created_at: string;
    name: string;
    status: CaseStatusDto;
    outcome: Outcome;
    inbox_id: string;
    assigned_to?: string;
    snoozed_until?: string;
    boost?: string;
    continuous_screenings: ContinuousScreeningDto[];
};
export type ScreeningReviewCasesPageDto = {
    items: ScreeningReviewCaseDto[];
    has_next_page: boolean;
    next_cursor?: string;
};
export type ScenarioPublication = {
    id: string;
    created_at: string;
    scenario_iteration_id: string;
    /** Besides publish and unpublish, the backend records the preparation of a version as a `prepare` action. */
    publication_action: "publish" | "unpublish" | "prepare";
    /** Who made this publication. Null on publications made with an API key or before this field existed, and on `prepare` actions. */
    published_by: (UserRefDto) | null;
};
export type PublicationAction = "publish" | "unpublish";
export type CreateScenarioPublicationBody = {
    scenario_iteration_id: string;
    publication_action: PublicationAction;
};
export type ScenarioPublicationStatusDto = {
    preparation_status: "required" | "ready_to_activate";
    preparation_service_status: "available" | "occupied";
};
export type FieldDto = {
    id: string;
    data_type: "Bool" | "Int" | "Float" | "String" | "Timestamp" | "IpAddress" | "Coords" | "unknown";
    description: string;
    is_enum: boolean;
    name: string;
    nullable: boolean;
    table_id: string;
    values?: (string | number)[];
    unicity_constraint: "no_unicity_constraint" | "pending_unique_constraint" | "active_unique_constraint";
    ftm_property?: string;
};
export type LinkToSingleDto = {
    id: string;
    parent_table_name: string;
    parent_table_id: string;
    parent_field_name: string;
    parent_field_id: string;
    child_table_name: string;
    child_table_id: string;
    child_field_name: string;
    child_field_id: string;
};
export type NavigationOptionDto = {
    /** name of the table we use as a starting point to explore "many" entries from another table, by correlating fields. */
    source_table_name: string;
    source_table_id: string;
    /** name of the field whose value we use as a filter on this object. */
    source_field_name: string;
    source_field_id: string;
    /** name of the table for which we explore "many" entries from a reference object. May be the same as the parent table. */
    target_table_name: string;
    target_table_id: string;
    /** name of the field on which to filter the target table (on the "many" side of the relation) */
    filter_field_name: string;
    filter_field_id: string;
    /** name of the field on which to order the target table (on the "many" side of the relation) */
    ordering_field_name: string;
    ordering_field_id: string;
    /** status of the index that is created in the database to allow data exploration on the child table. */
    status: "pending" | "valid" | "invalid";
};
export type FtmEntity = "Person" | "Company" | "Organization" | "Vessel" | "Airplane";
export type TableDto = {
    id: string;
    name: string;
    description: string;
    fields: {
        [key: string]: FieldDto;
    };
    links_to_single?: {
        [key: string]: LinkToSingleDto;
    };
    navigation_options?: NavigationOptionDto[];
    ftm_entity?: FtmEntity;
    metadata?: {
        [key: string]: any;
    } | null;
    /** Name of the field used as default ordering */
    primary_ordering_field?: string;
    lifecycle?: {
        enabled: boolean;
        delete_stale_rows_after?: string | null;
        delete_active_rows_after?: string | null;
    };
};
export type DataModelDto = {
    tables: {
        [key: string]: TableDto;
    };
};
export type FieldSemanticType = "name" | "first_name" | "middle_name" | "last_name" | "enum" | "currency" | "country" | "address" | "id" | "registration_number" | "tax_id" | "account_number" | "iban" | "bic" | "foreign_key" | "url" | "email" | "phone_number" | "date_of_birth" | "last_update" | "creation_date" | "deletion_date" | "initiation_date" | "validation_date" | "monetary_amount" | "percentage";
export type CreateTableBodyField = {
    name: string;
    description?: string;
    "type": "Bool" | "Int" | "Float" | "String" | "Timestamp" | "IpAddress" | "Coords";
    alias?: string;
    semantic_type?: (FieldSemanticType) | null;
    nullable?: boolean;
    is_enum?: boolean;
    is_unique?: boolean;
    ftm_property?: string | null;
    metadata?: {
        [key: string]: any;
    } | null;
};
export type CreateTableBodyLink = {
    name: string;
    link_type: "related" | "belongs_to";
    /** Name of a field defined in the 'fields' array */
    child_field_name: string;
    parent_table_id: string;
};
export type CreateTableBody = {
    /** snake_case table name */
    name: string;
    description?: string;
    /** Human-readable display name */
    alias?: string;
    semantic_type: "person" | "company" | "account" | "transaction" | "event" | "partner" | "other";
    ftm_entity?: FtmEntity;
    metadata?: {
        [key: string]: any;
    } | null;
    /** Name of the field used as default ordering */
    primary_ordering_field?: string;
    fields?: CreateTableBodyField[];
    links?: CreateTableBodyLink[];
    lifecycle?: {
        enabled: boolean;
        delete_stale_rows_after?: string | null;
        delete_active_rows_after?: string | null;
    };
};
export type CreateTableResponseDto = {
    /** ID of the newly created table */
    id: string;
};
export type AddFieldOperationDto = {
    op: "ADD";
    data: CreateTableBodyField;
};
export type ModFieldDataDto = {
    id: string;
    description?: string;
    is_enum?: boolean;
    is_unique?: boolean;
    is_nullable?: boolean;
    ftm_property?: string | null;
    alias?: string;
    semantic_type?: (FieldSemanticType) | null;
    metadata?: {
        [key: string]: any;
    } | null;
};
export type ModFieldOperationDto = {
    op: "MOD";
    data: ModFieldDataDto;
};
export type DelFieldDataDto = {
    id: string;
};
export type DelFieldOperationDto = {
    op: "DEL";
    data: DelFieldDataDto;
};
export type FieldOperationDto = AddFieldOperationDto | ModFieldOperationDto | DelFieldOperationDto;
export type AddLinkOperationDto = {
    op: "ADD";
    data: CreateTableBodyLink;
};
export type DelLinkDataDto = {
    id: string;
};
export type DelLinkOperationDto = {
    op: "DEL";
    data: DelLinkDataDto;
};
export type LinkOperationDto = AddLinkOperationDto | {
    op: "MOD";
    data: {
        id: string;
        name?: string;
        link_type?: "related" | "belongs_to";
        /** Name of a field defined in the 'fields' array */
        child_field_name?: string;
        parent_table_id?: string;
    };
} | DelLinkOperationDto;
export type UpdateTableBodyDto = {
    description?: string | null;
    semantic_type?: ("person" | "company" | "account" | "transaction" | "event" | "partner" | "other") | null;
    caption_field?: string | null;
    alias?: string | null;
    ftm_entity?: (FtmEntity) | null;
    primary_ordering_field?: string | null;
    fields?: FieldOperationDto[];
    links?: LinkOperationDto[];
    metadata?: {
        [key: string]: any;
    } | null;
    lifecycle?: {
        enabled: boolean;
        delete_stale_rows_after?: string | null;
        delete_active_rows_after?: string | null;
    };
};
export type Items = {
    id?: string;
    label?: string;
};
export type Schema2 = {
    performed?: boolean;
    conflicts?: {
        /** Whether a continuous screening config uses the resource */
        continuous_screening: boolean;
        /** List of links using the resource */
        links: string[];
        /** List of pivots using the resource */
        pivots: string[];
        /** Number of analytics settings referring to the resource */
        analytics_settings: number;
        /** Scenarios using the resource as a trigger object */
        scenarios: Items[];
        /** List of scenarios that would have no live or draft version after deleting the resource */
        empty_scenarios: Items[];
        /** Map of scenario iterations which components refer to the resource */
        scenario_iterations: {
            [key: string]: {
                name?: string;
                scenario_id?: string;
                draft?: boolean;
                trigger_condition?: boolean;
                rules?: Items[];
                screenings?: Items[];
            };
        };
        /** List of scenarios which workflows use the resource */
        workflows: Items[];
        /** Whether an active test run uses an iteration that would be disabled */
        test_runs: boolean;
    };
    archived_iterations?: {
        id?: string;
        label?: string;
    }[];
};
export type CreateTableFieldDto = {
    name: string;
    description: string;
    "type": "Bool" | "Int" | "Float" | "String" | "Timestamp" | "IpAddress" | "Coords";
    nullable: boolean;
    is_enum?: boolean;
    is_unique?: boolean;
    ftm_property?: string;
    metadata?: {
        [key: string]: any;
    } | null;
};
export type UpdateTableFieldDto = {
    description?: string;
    is_enum?: boolean;
    is_unique?: boolean;
    is_nullable?: boolean;
    ftm_property?: string | null;
    alias?: string;
    semantic_type?: (FieldSemanticType) | null;
    metadata?: {
        [key: string]: any;
    } | null;
};
export type CreateTableLinkBody = {
    name: string;
    parent_table_id: string;
    parent_field_id: string;
    child_table_id: string;
    child_field_id: string;
};
export type OpenApiSpec = {
    info?: object;
    openapi: string;
    tags: object[];
    paths: object;
    components?: {
        schemas?: object;
        securitySchemes?: object;
    };
};
export type PivotDto = {
    id: string;
    created_at: string;
    base_table: string;
    base_table_id: string;
    pivot_table: string;
    pivot_table_id: string;
    field: string;
    field_id: string;
    path_links: string[];
    path_link_ids: string[];
};
export type CreatePivotInputDto = {
    base_table_id: string;
    field_id?: string;
    path_link_ids?: string[];
};
export type CreateNavigationOptionDto = {
    source_field_id?: string;
    target_table_id?: string;
    filter_field_id?: string;
    ordering_field_id?: string;
};
export type IngestedDataFieldDto = {
    Path: string[];
    Name: string;
};
export type ExportedFieldsDto = {
    trigger_object_fields: string[];
    ingested_data_fields: IngestedDataFieldDto[];
};
export type LegacyAnalyticsDto = {
    embedding_type: "global_dashboard" | "unknown_embedding_type";
    signed_embedding_url: string;
};
export type AppConfigDto = {
    version: string;
    outdated: {
        outdated: boolean;
        latest_version?: string;
        latest_url?: string;
        release_notes?: string[];
    };
    status: {
        migrations: boolean;
        has_org: boolean;
        has_user: boolean;
    };
    urls: {
        marble: string;
        metabase: string;
        blobs: string[];
    };
    auth: {
        providers: ("firebase" | "oidc" | "oidc-legacy")[];
        firebase: {
            is_emulator: boolean;
            emulator_host: string;
            project_id: string;
            api_key: string;
            auth_domain: string;
        };
        oidc?: {
            issuer: string;
            client_id: string;
            redirect_uri: string;
            scopes: string[];
            extra_params: {
                [key: string]: string;
            };
        };
    };
    features: {
        sso: boolean;
        segment: boolean;
        webhook_secret_rotation: boolean;
    };
    is_managed_marble: boolean;
};
export type OrganizationFeatureFlagsDto = {
    flags: {
        [key: string]: boolean;
    };
};
export type ArchetypeDto = {
    name: string;
    label?: string;
    description?: string;
};
export type CreateNewOrgAdmin = {
    email: string;
    first_name?: string;
    last_name?: string;
};
export type ArchetypeApplyDto = {
    name: string;
} | {
    name: string;
    org_name: string;
    admins: CreateNewOrgAdmin[];
};
export type CreateInitialOrgBody = {
    organization: string;
    email: string;
    firstname: string;
    lastname: string;
    /** Required unless the instance authenticates through OpenID Connect, in which case credentials are owned by the identity provider.
     */
    password?: string;
};
export type RoleBinding = {
    id?: string;
    /** Native role name or organization-scoped custom role slug. */
    role: string;
    /** All provided conditions must be met for the binding to apply. Dates and times have inclusive bounds; days and times use the organization's time zone, or UTC if none is configured. */
    conditions?: {
        not_before?: string;
        not_after?: string;
        /** Days from 0 (Sunday) to 6 (Saturday). An empty list allows every day. */
        day_of_week?: number[];
        /** Inclusive start and end in HHMM format. The range may span midnight. */
        time_of_day?: number[];
        /** CIDRs or individual IP addresses. An empty list or unknown client IP does not restrict access. */
        networks?: string[];
        /** Require a Firebase TOTP sign-in when true. */
        used_second_factor?: boolean;
    };
};
export type ApiKeyDto = {
    id: string;
    description: string;
    organization_id: string;
    /** 3 first characters of the API key */
    prefix: string;
    roles: RoleBinding[];
};
export type CreateApiKeyBody = {
    description: string;
    roles: RoleBinding[];
};
export type CreatedApiKeyDto = ApiKeyDto & {
    key: string;
};
export type UserDto = {
    user_id: string;
    email: string;
    first_name: string;
    last_name: string;
    roles: RoleBinding[];
    organization_id: string;
    /** Whether the user has at least one MFA factor enrolled. Only present when requested with `with_tfa=true`. */
    tfa_enabled?: boolean;
    /** The user's direct organization grants. Only present when requested with `with_grants=true`. */
    grants?: {
        organization_id: string;
        tenant_id: string;
        role: "VIEWER" | "BUILDER" | "PUBLISHER" | "ADMIN" | "ANALYST";
    }[];
};
export type CreateUser = {
    email: string;
    roles: RoleBinding[];
    organization_id?: string;
    first_name: string;
    last_name: string;
};
export type UpdateUser = {
    email?: string;
    roles?: RoleBinding[];
    organization_id?: string;
    first_name?: string;
    last_name?: string;
};
export type Items2 = {
    organization_id: string;
    tenant_id: string;
    role: "VIEWER" | "BUILDER" | "PUBLISHER" | "ADMIN" | "ANALYST";
};
export type TenantOidcConfiguration = {
    tenant_id: string;
    issuer: string;
    client_id: string;
    client_secret_set: boolean;
    scopes: string[];
    extra_params: {
        [key: string]: string;
    } | null;
    email_claim: string;
    sso_enabled: boolean;
};
export type TenantDto = {
    id: string;
    name: string;
    /** The tenant OIDC configuration, without the client secret. Null when none is configured. */
    oidc_configuration: (TenantOidcConfiguration) | null;
};
export type Schema3 = {
    id: string;
    tenant_id: string;
    domain: string;
    verified_at: string;
    created_at: string;
};
export type OrganizationDto = {
    id: string;
    /** ID of the tenant grouping this organization with the other organizations of the same customer */
    tenant_id: string;
    /** (Immutable) name of the organization */
    name: string;
    /** Timezone (IANA format) used by default for scenarios of this organization, when interpreting timestamps as datetimes. */
    default_scenario_timezone?: string;
    /** Threshold for screenings */
    sanctions_threshold?: number;
    /** Limit for screenings */
    sanctions_limit?: number;
    /** Maximum number of assignable cases for a user */
    auto_assign_queue_limit?: number;
    allowed_networks: string[];
    /** Whether Sentry session replay is enabled for this organization */
    sentry_replay_enabled?: boolean;
    screening_providers?: {
        transaction_monitoring?: "opensanctions" | "lexisnexis";
        continuous_monitoring?: "opensanctions" | "lexisnexis";
        manual_search?: "opensanctions" | "lexisnexis";
    };
    environment: OrganizationEnvironmentDto;
    /** Maximum session lifetime in seconds. Null when the instance default applies. */
    session_max_age_seconds?: number | null;
    /** Session idle timeout in seconds. Null when the instance default applies. */
    session_idle_timeout_seconds?: number | null;
};
export type CreateOrganizationBodyDto = {
    name: string;
    environment?: OrganizationEnvironmentDto;
};
export type UpdateOrganizationBodyDto = {
    default_scenario_timezone?: string;
    sanctions_threshold?: number;
    sanctions_limit?: number;
    auto_assign_queue_limit?: number;
    screening_providers?: {
        transaction_monitoring?: "opensanctions" | "lexisnexis";
        continuous_monitoring?: "opensanctions" | "lexisnexis";
        manual_search?: "opensanctions" | "lexisnexis";
    };
    environment?: OrganizationEnvironmentDto;
    /** Maximum session lifetime in seconds. null resets to the instance default. */
    session_max_age_seconds?: number | null;
    /** Session idle timeout in seconds. null resets to the instance default. */
    session_idle_timeout_seconds?: number | null;
};
export type OrganizationSubnetsDto = {
    /** List of CIDR subnets (x.x.x.x/yy) */
    subnets?: string[];
};
export type AuditEventDto = {
    id?: string;
    actor?: {
        "type"?: "user" | "api_key";
        id?: string;
        name?: string;
    };
    operation?: "INSERT" | "UPDATE" | "DELETE";
    table?: string;
    entity_id?: string;
    /** Arbitrary JSON representing the old entity */
    old_data?: {
        [key: string]: any;
    };
    /** Arbitrary JSON representing the new entity */
    new_data?: {
        [key: string]: any;
    };
    created_at?: string;
};
export type InboxUserDto = {
    id: string;
    inbox_id: string;
    user_id: string;
    role: string;
    auto_assignable: boolean;
};
export type InboxDto = {
    id: string;
    name: string;
    created_at: string;
    updated_at: string;
    status: "active" | "archived";
    users?: InboxUserDto[];
    cases_count?: number;
    has_cases?: boolean;
    escalation_inbox_id?: string;
    auto_assign_enabled: boolean;
    case_review_manual?: boolean;
    case_review_on_case_created?: boolean;
    case_review_on_escalate?: boolean;
    sla?: number;
};
export type CreateInboxBodyDto = {
    name: string;
};
export type UpdateInboxesDto = {
    inboxes: {
        id: string;
        sla?: number | null;
    }[];
};
export type InboxMetadataDto = {
    id: string;
    name: string;
};
export type AddInboxUserBodyDto = {
    user_id: string;
    role: string;
    auto_assignable: boolean;
};
export type WebhookDto = {
    id: string;
    event_types?: string[];
    url: string;
    http_timeout?: number;
    rate_limit?: number;
    rate_limit_duration?: number;
};
export type WebhookRegisterBodyDto = {
    event_types: string[];
    url: string;
    http_timeout?: number;
    rate_limit?: number;
    rate_limit_duration?: number;
};
export type WebhookSecretDto = {
    id?: string;
    created_at?: string;
    deleted_at?: string;
    expires_at?: string;
    updated_at?: string;
    value?: string;
};
export type WebhookWithSecretDto = WebhookDto & {
    secrets?: WebhookSecretDto[];
};
export type WebhookUpdateBodyDto = {
    event_types?: string[];
    url?: string;
    http_timeout?: number;
    rate_limit?: number;
    rate_limit_duration?: number;
};
export type TestRunStatusDto = "pending" | "up" | "down" | "unknown";
export type TestRunDto = {
    id: string;
    scenario_id: string;
    ref_iteration_id: string;
    test_iteration_id: string;
    start_date: string;
    end_date: string;
    creator_id: string;
    status: TestRunStatusDto;
};
export type TestRunCreateInputDto = {
    scenario_id: string;
    test_iteration_id: string;
    end_date: string;
};
export type TestRunDecisionDataDto = {
    version: string;
    outcome: OutcomeDto;
    score?: number;
    total: number;
};
export type TestRunRuleExecutionDataDto = {
    version: string;
    name: string;
    status: "hit" | "no_hit" | "error" | "snoozed";
    total: number;
    stable_rule_id?: string;
};
export type WorkflowRuleDto = {
    id: string;
    name: string;
    fallthrough: boolean;
};
export type AlwaysMatches = {
    "function": "always";
};
export type NeverMatches = {
    "function": "never";
};
export type IfOutcomeIn = {
    "function": "outcome_in";
    params: OutcomeDto[];
};
export type WorkflowConditionDetailDto = AlwaysMatches | NeverMatches | IfOutcomeIn | {
    "function": "rule_hit";
    params: {
        /** IDs of rules that must match */
        rule_id: string[];
    };
} | {
    "function": "payload_evaluates";
    params: {
        expression: NodeDto;
    };
};
export type WorkflowConditionDto = {
    id: string;
} & WorkflowConditionDetailDto;
export type ActionDoNothing = {
    action: "DISABLED";
};
export type ActionCreateOrAddToACase = {
    action: "CREATE_CASE" | "ADD_TO_CASE_IF_POSSIBLE";
    params: {
        inbox_id: string;
        any_inbox?: boolean;
        title_template?: NodeDto;
        tags_to_add?: string[];
    };
};
export type WorkflowActionDetailDto = ActionDoNothing | ActionCreateOrAddToACase;
export type WorkflowActionDto = {
    id: string;
} & WorkflowActionDetailDto;
export type CreateWorkflowRuleDto = {
    scenario_id: string;
    name: string;
    fallthrough: boolean;
};
export type WorkflowRuleDetailDto = WorkflowRuleDto & {
    conditions?: WorkflowConditionDto[];
    actions?: WorkflowActionDto[];
};
export type PersonalSettingsUnavailableDto = {
    until: string;
};
export type KycEnrichmentSettingDto = {
    /** The model to use for KYC enrichment (sonar or sonar-pro) */
    model?: string | null;
    /** The domains to filter the KYC enrichment for, we can filter in or out (by adding - to the domain) by providing a list of domains or a list of domains to exclude, but can not mix both. */
    domain_filter: string[];
    /** The search context for Perplexity */
    search_context_size?: ("low" | "medium" | "high") | null;
    /** By default, the KYC enrichment is disabled and the user has to enable it manually. */
    enabled: boolean;
    /** Organization specific instructions for the KYC enrichment (guideline, format, etc.). Null if there is no instruction. */
    custom_instructions?: string | null;
};
export type CaseReviewSettingDto = {
    /** The description of the organization to give more context to the AI case review */
    org_description: string | null;
    /** The language of the report to be generated */
    language: string;
    /** Instruction for the AI to follow when generating the report */
    structure: string | null;
    /** Additional instruction for the AI case review during the case review step generation */
    additional_case_review_instruction?: string | null;
};
export type AiSettingsDto = {
    kyc_enrichment_setting: KycEnrichmentSettingDto;
    case_review_setting: CaseReviewSettingDto;
};
export type UpsertAiSettingsDto = {
    kyc_enrichment_setting: KycEnrichmentSettingDto;
    case_review_setting: CaseReviewSettingDto;
};
export type FieldFilterDto = {
    source: "trigger_object";
    field: string;
    op: "=" | "!=" | ">" | ">=" | "<" | "<=" | "in";
    values: (string | number | boolean)[];
};
export type AnalyticsQueryDto = {
    scenario_id: string;
    scenario_versions: number[];
} & {
    start: string;
    end: string;
} & {
    fields: FieldFilterDto[];
};
export type DecisionOutcomesPerDayResponseDto = {
    date: string;
    approve: number;
    block_and_review: number;
    decline: number;
    review: number;
};
export type RuleHitTableResponseDto = {
    rule_name: string;
    hit_count: number;
    hit_ratio: number;
    distinct_pivots: number;
    repeat_ratio: number;
    false_positive_ratio: number;
};
export type ScreeningHitTableResponseDto = {
    config_id: string;
    name: string;
    execs: number;
    hits: number;
    hit_ratio: number;
    avg_hits_per_screening: number;
};
export type DecisionsScoreDistributionResponseDto = {
    score: number;
    decisions: number;
};
export type RuleVsDecisionOutcomeResponseDto = {
    rule_name: string;
    outcome: OutcomeDto;
    decisions: number;
};
export type CaseAnalyticsQueryDto = {
    start: string;
    end: string;
    timezone: string;
    inbox_id?: string;
    assigned_user_id?: string;
};
export type CaseStatusByDateResponseDto = {
    date: string;
    pending: number;
    investigating: number;
    closed: number;
    snoozed: number;
};
export type CaseStatusByInboxResponseDto = {
    inbox: string;
    pending: number;
    investigating: number;
    closed: number;
    snoozed: number;
};
export type SarCompletedResponseDto = {
    count: number;
};
export type SarDelayResponseDto = {
    date: string;
    sum_days: number;
    max_days: number;
    count_sars: number;
};
export type AnalyticsBracketDto = "0-2" | "3-10" | "11-30" | "31+";
export type SarDelayDistributionResponseDto = {
    bracket: AnalyticsBracketDto;
    count: number;
};
export type CasesCreatedResponseDto = {
    date: string;
    count: number;
};
export type CasesFalsePositiveRateResponseDto = {
    date: string;
    total_closed: number;
    false_positives: number;
};
export type CasesDurationResponseDto = {
    date: string;
    sum_days: number;
    max_days: number;
    count_cases: number;
};
export type OpenCasesByAgeResponseDto = {
    bracket: AnalyticsBracketDto;
    count: number;
};
export type CaseSlaStatusByDateResponseDto = {
    date: string;
    completed_within_sla: number;
    sla_breached: number;
    still_open_within_sla: number;
};
export type AvailableFiltersRequestDto = {
    scenario_id: string;
    start: string;
    end: string;
};
export type AvailableFiltersResponseDto = {
    name: string;
    "type": string;
    source: "trigger_object";
}[];
export type ScoringSettings = {
    max_risk_level: number;
    created_at: string;
    updated_at: string;
};
export type UpdateScoringSettings = {
    max_risk_level: number;
};
export type ScoringRuleset = {
    id: string;
    org_id: string;
    version: number;
    status: "draft" | "committed";
    name: string;
    description: string;
    record_type: string;
    thresholds: number[];
    cooldown_seconds: number;
    scoring_interval_seconds: number;
    created_at: string;
};
export type ScoringRulesetWithRules = ScoringRuleset & {
    rules: {
        stable_id: string;
        name: string;
        description?: string;
        risk_type: string;
        ast: NodeDto;
    }[];
};
export type UpdateScoringRuleset = {
    name: string;
    description?: string;
    thresholds: number[];
    cooldown_seconds?: number;
    scoring_interval_seconds?: number;
    rules: {
        stable_id: string;
        name: string;
        description?: string;
        risk_type: string;
        /** An AST representation of the rule.
        
        The root node should be supported by the scoring facility, namely either `ScoringComputation`
        and `Switch`.
         */
        ast: NodeDto;
    }[];
};
export type ScoringDryRun = {
    id: string;
    ruleset_id: string;
    status: "pending" | "completed" | "running" | "cancelled";
    record_count: number;
    progress: number;
    distribution: {
        risk_level: number;
        count: number;
    }[];
    created_at: string;
};
export type ScoringScore = {
    id: string;
    risk_level: number;
    source: "ruleset" | "override";
    overriden_by?: string;
    current: boolean;
    created_at: string;
    stale_at?: string;
    ruleset_id?: string;
    evaluations?: NodeEvaluationDto[];
};
export type GraphRelation = {
    id: string;
    group_id: string;
    label: string;
    left_type: string;
    left_field: string;
    right_type: string;
    right_field: string;
    created_at: string;
};
export type CreateGraphRelation = {
    group_id?: string;
    label: string;
    left_type: string;
    left_field: string;
    right_type: string;
    right_field: string;
};
export type GraphNodeRef = {
    "type": string;
    id: string;
};
export type GraphNode = GraphNodeRef & {
    "type"?: string;
    id?: string;
    connector?: boolean;
    connector_kind?: "match" | "link";
    hypernode_count?: number;
    metadata?: {
        label?: string;
        risk_level?: number;
        tags?: string[];
    };
};
export type GraphEdge = {
    kind: string;
    label: string;
    "from": GraphNodeRef;
    to: GraphNodeRef;
    through?: string[];
    field?: string;
    value?: string;
};
export type Graph = {
    start: GraphNodeRef;
    nodes: GraphNode[];
    edges: GraphEdge[];
};
/**
 * Get searchable tables
 */
export function getClient360Tables(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Client360Table[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/client360/tables", {
        ...opts
    }));
}
/**
 * Get a list of object corresponding to a search query
 */
export function searchClient360(body?: {
    table: string;
    terms: string;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            items: {
                [key: string]: any;
            }[];
            has_next_page: boolean;
        };
    }>("/client360/search", oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Create a customer aggregate
 */
export function createCustomerAggregate(recordType: string, createCustomerAggregateBodyDto: CreateCustomerAggregateBodyDto, { dryRun }: {
    dryRun?: boolean;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: CustomerAggregateDto;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 422;
        data: object;
    }>(`/client360/${encodeURIComponent(recordType)}/aggregates${QS.query(QS.explode({
        dry_run: dryRun
    }))}`, oazapfts.json({
        ...opts,
        method: "POST",
        body: createCustomerAggregateBodyDto
    })));
}
/**
 * Update a customer aggregate
 */
export function updateCustomerAggregate(recordType: string, id: string, createCustomerAggregateBodyDto: CreateCustomerAggregateBodyDto, { dryRun }: {
    dryRun?: boolean;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: CustomerAggregateDto;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 422;
        data: object;
    }>(`/client360/${encodeURIComponent(recordType)}/aggregates/${encodeURIComponent(id)}${QS.query(QS.explode({
        dry_run: dryRun
    }))}`, oazapfts.json({
        ...opts,
        method: "PUT",
        body: createCustomerAggregateBodyDto
    })));
}
/**
 * Delete a customer aggregate
 */
export function deleteCustomerAggregate(recordType: string, id: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 422;
        data: object;
    }>(`/client360/${encodeURIComponent(recordType)}/aggregates/${encodeURIComponent(id)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * List customer aggregates
 */
export function listCustomerAggregates(recordType: string, customerId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CustomerAggregateDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/client360/${encodeURIComponent(recordType)}/aggregates/${encodeURIComponent(customerId)}/compute`, {
        ...opts
    }));
}
/**
 * Get an access token
 */
export function postToken({ xApiKey, authorization, xOidcAccessToken, xMarbleTenantId, organizationId }: {
    xApiKey?: string;
    authorization?: string;
    xOidcAccessToken?: string;
    xMarbleTenantId?: string;
    organizationId?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Token;
    } | {
        status: 401;
        data: string;
    }>(`/token${QS.query(QS.explode({
        organization_id: organizationId
    }))}`, {
        ...opts,
        method: "POST",
        headers: oazapfts.mergeHeaders(opts?.headers, {
            "X-API-Key": xApiKey,
            Authorization: authorization,
            "x-oidc-access-token": xOidcAccessToken,
            "x-marble-tenant-id": xMarbleTenantId
        })
    }));
}
/**
 * Get user credentials included in the token
 */
export function getCredentials(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CredentialsDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/credentials", {
        ...opts
    }));
}
/**
 * Discover the OIDC configuration for a domain
 */
export function discoverTenantOidc(body: {
    domain: string;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            tenant_id: string;
            issuer: string;
            client_id: string;
            redirect_uri: string;
            scopes: string[];
            extra_params: {
                [key: string]: string;
            } | null;
        };
    } | {
        status: 400;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/auth/discovery", oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Exchange an authorization code or refresh token for OIDC tokens
 */
export function exchangeOidcToken(body: {
    grant_type: "authorization_code" | "refresh_token";
    code?: string;
    code_verifier?: string;
    refresh_token?: string;
}, { xMarbleTenantId }: {
    xMarbleTenantId?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            token_type: string;
            access_token: string;
            refresh_token: string;
            id_token: string;
            expiry: string;
            expires_in: number;
        };
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/oidc/token", oazapfts.form({
        ...opts,
        method: "POST",
        body,
        headers: oazapfts.mergeHeaders(opts?.headers, {
            "x-marble-tenant-id": xMarbleTenantId
        })
    })));
}
/**
 * List the current user's organizations
 */
export function listMyOrganizations(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            organizations: UserOrganizationDto[];
        };
    } | {
        status: 401;
        data: string;
    }>("/me/organizations", {
        ...opts
    }));
}
/**
 * List the current organization's custom roles
 */
export function listCustomRoles(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CustomRoleDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/roles", {
        ...opts
    }));
}
/**
 * Create a custom role without permissions
 */
export function createCustomRole(createCustomRoleBody: CreateCustomRoleBody, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: CustomRoleDto;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 409;
        data: string;
    }>("/roles", oazapfts.json({
        ...opts,
        method: "POST",
        body: createCustomRoleBody
    })));
}
/**
 * Replace a custom role's permissions
 */
export function updateCustomRolePermissions(updateCustomRolePermissionsBody: UpdateCustomRolePermissionsBody, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CustomRoleDto;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 409;
        data: string;
    }>("/roles/permissions", oazapfts.json({
        ...opts,
        method: "PUT",
        body: updateCustomRolePermissionsBody
    })));
}
/**
 * Replace a custom role's section visibility
 */
export function updateCustomRoleSections(body: {
    /** Organization-scoped role slug. */
    role: string;
    /** Visibility per app section; sections left out stay visible. */
    sections: {
        [key: string]: boolean;
    };
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CustomRoleDto;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/roles/sections", oazapfts.json({
        ...opts,
        method: "PUT",
        body
    })));
}
/**
 * Delete a custom role
 */
export function deleteCustomRole(slug: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 409;
        data: string;
    }>(`/roles/${encodeURIComponent(slug)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * List decisions
 */
export function listDecisions({ caseId, endDate, hasCase, outcome, pivotValue, scenarioId, caseInboxId, reviewStatus, scheduledExecutionId, startDate, triggerObject, triggerObjectId, limit, offsetId, order, sorting }: {
    caseId?: string[];
    endDate?: string;
    hasCase?: boolean;
    outcome?: OutcomeDto[];
    pivotValue?: string;
    scenarioId?: string[];
    caseInboxId?: string[];
    reviewStatus?: ReviewStatusDto[];
    scheduledExecutionId?: string[];
    startDate?: string;
    triggerObject?: string[];
    triggerObjectId?: string[];
    limit?: number;
    offsetId?: string;
    order?: "ASC" | "DESC";
    sorting?: "created_at";
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Pagination & {
            items: DecisionDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/decisions${QS.query(QS.explode({
        "case_id[]": caseId,
        end_date: endDate,
        has_case: hasCase,
        "outcome[]": outcome,
        pivot_value: pivotValue,
        "scenario_id[]": scenarioId,
        "case_inbox_id[]": caseInboxId,
        "review_status[]": reviewStatus,
        "scheduled_execution_id[]": scheduledExecutionId,
        start_date: startDate,
        "trigger_object[]": triggerObject,
        trigger_object_id: triggerObjectId,
        limit,
        offset_id: offsetId,
        order,
        sorting
    }))}`, {
        ...opts
    }));
}
/**
 * Removes an annotation by ID
 */
export function deleteAnnotation(annotationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 422;
        data: object;
    }>(`/annotations/${encodeURIComponent(annotationId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Download an annotation file
 */
export function downloadAnnotationFile(annotationId: string, fileId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            /** Signed url to download the case file's content */
            url: string;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/annotations/file/${encodeURIComponent(annotationId)}/${encodeURIComponent(fileId)}`, {
        ...opts
    }));
}
/**
 * Get an annotation by ID
 */
export function getAnnotation(annotationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CommentEntityAnnotationDto | TagEntityAnnotationDto | FileEntityAnnotationDto;
    }>(`/client_data/annotations/${encodeURIComponent(annotationId)}`, {
        ...opts
    }));
}
/**
 * Get annotations by table name and object ID
 */
export function getAnnotationsByTableNameAndObjectId(tableName: string, objectId: string, { loadThumbnails }: {
    loadThumbnails?: boolean;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: GroupedAnnotations;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 422;
        data: object;
    }>(`/client_data/${encodeURIComponent(tableName)}/${encodeURIComponent(objectId)}/annotations${QS.query(QS.explode({
        load_thumbnails: loadThumbnails
    }))}`, {
        ...opts
    }));
}
/**
 * Create an annotation on client data
 */
export function createAnnotation(tableName: string, objectId: string, createAnnotationDto: CreateAnnotationDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 422;
        data: object;
    }>(`/client_data/${encodeURIComponent(tableName)}/${encodeURIComponent(objectId)}/annotations`, oazapfts.json({
        ...opts,
        method: "POST",
        body: createAnnotationDto
    })));
}
/**
 * List cases
 */
export function listCases({ status, inboxId, startDate, endDate, sorting, name, offsetId, limit, order, includeSnoozed, excludeAssigned, assigneeId, tagId, qualification, $type }: {
    status?: CaseStatusDto[];
    inboxId?: string[];
    startDate?: string;
    endDate?: string;
    sorting?: "created_at";
    name?: string;
    offsetId?: string;
    limit?: number;
    order?: "ASC" | "DESC";
    includeSnoozed?: boolean;
    excludeAssigned?: boolean;
    assigneeId?: string;
    tagId?: string;
    qualification?: "green" | "yellow" | "red";
    $type?: ("decision" | "continuous_screening")[];
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Pagination & {
            items: CaseDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/cases${QS.query(QS.explode({
        "status[]": status,
        "inbox_id[]": inboxId,
        start_date: startDate,
        end_date: endDate,
        sorting,
        name,
        offset_id: offsetId,
        limit,
        order,
        include_snoozed: includeSnoozed,
        exclude_assigned: excludeAssigned,
        assignee_id: assigneeId,
        tag_id: tagId,
        qualification,
        "type[]": $type
    }))}`, {
        ...opts
    }));
}
/**
 * Create a case
 */
export function createCase(createCaseBodyDto: CreateCaseBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: {
            "case": CaseDetailDto;
        };
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 422;
        data: object;
    }>("/cases", oazapfts.json({
        ...opts,
        method: "POST",
        body: createCaseBodyDto
    })));
}
/**
 * Get a case by id
 */
export function getCase(caseId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CaseDetailDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}`, {
        ...opts
    }));
}
/**
 * Update a case
 */
export function updateCase(caseId: string, updateCaseBodyDto: UpdateCaseBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            "case": CaseDetailDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: updateCaseBodyDto
    })));
}
/**
 * Assign a user to a case
 */
export function assignUser(caseId: string, assignCaseBodyDto: AssignCaseBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/assignee`, oazapfts.json({
        ...opts,
        method: "POST",
        body: assignCaseBodyDto
    })));
}
/**
 * Unassign a user from a case
 */
export function unassignUser(caseId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/assignee`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * List a case decisions
 */
export function getPaginatedCaseDecisions(caseId: string, { cursorId, limit }: {
    cursorId?: string;
    limit?: number;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            decisions: DetailedCaseDecisionDto[];
            pagination: {
                has_more?: boolean;
                next_cursor_id?: string;
            };
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/decisions${QS.query(QS.explode({
        cursor_id: cursorId,
        limit
    }))}`, {
        ...opts
    }));
}
/**
 * Add decisions to a case
 */
export function addDecisionsToCase(caseId: string, body: {
    /** List of decision IDs to add to the case */
    decision_ids: string[];
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            "case": CaseDetailDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/decisions`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Add manual entities to a case
 */
export function addEntitiesToCase(caseId: string, updateCaseEntitiesBodyDto: UpdateCaseEntitiesBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            "case": CaseDetailDto;
        };
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 422;
        data: object;
    }>(`/cases/${encodeURIComponent(caseId)}/entities`, oazapfts.json({
        ...opts,
        method: "POST",
        body: updateCaseEntitiesBodyDto
    })));
}
/**
 * Remove manual entities from a case
 */
export function removeEntitiesFromCase(caseId: string, updateCaseEntitiesBodyDto: UpdateCaseEntitiesBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            "case": CaseDetailDto;
        };
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 422;
        data: object;
    }>(`/cases/${encodeURIComponent(caseId)}/entities`, oazapfts.json({
        ...opts,
        method: "DELETE",
        body: updateCaseEntitiesBodyDto
    })));
}
/**
 * Add a comment to a case
 */
export function addCommentToCase(caseId: string, body: {
    comment: string;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            "case": CaseDetailDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/comments`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Snooze a case
 */
export function snoozeCase(caseId: string, body: {
    until: string;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/snooze`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Snooze a case
 */
export function unsnoozeCase(caseId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/snooze`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Define tags for a case
 */
export function updateTagsForCase(caseId: string, body: {
    /** List of all tag IDs for the case */
    tag_ids: string[];
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: {
            "case": CaseDetailDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/case_tags`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Download a case file
 */
export function downloadCaseFile(caseFileId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            /** Signed url to download the case file's content */
            url: string;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/cases/files/${encodeURIComponent(caseFileId)}/download_link`, {
        ...opts
    }));
}
/**
 * Review a decision
 */
export function reviewDecision(body: {
    decision_id: string;
    review_comment: string;
    review_status: ReviewStatusDto;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            "case": CaseDetailDto;
        };
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/cases/review_decision", oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Get case pivot objects
 */
export function getPivotObjectsForCase(caseId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            pivot_objects?: PivotObjectDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/pivot_objects`, {
        ...opts
    }));
}
/**
 * Get cases related to a pivot from a pivot value
 */
export function getPivotRelatedCases(pivotValue: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CaseDto[];
    }>(`/cases/related/pivot/${encodeURIComponent(pivotValue)}`, {
        ...opts
    }));
}
/**
 * Get cases related to an object from its type and id
 */
export function getObjectRelatedCases(objectType: string, objectId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CaseDto[];
    }>(`/cases/related/object_type/${encodeURIComponent(objectType)}/object_id/${encodeURIComponent(objectId)}`, {
        ...opts
    }));
}
/**
 * Get the next unassigned case
 */
export function getNextCase(caseId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: NextCaseIdDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/next`, {
        ...opts
    }));
}
/**
 * Escalate a case
 */
export function escalateCase(caseId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/escalate`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Get the most recent AI generated review (if present) for a case
 */
export function getMostRecentCaseReview(caseId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CaseReviewDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/review`, {
        ...opts
    }));
}
/**
 * Enqueue a review for a case powered by AI
 */
export function enqueueReviewForCase(caseId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 202;
        data: {
            review_id: string;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/review/enqueue`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Get a specific AI generated review by ID
 */
export function getCaseReviewById(caseId: string, reviewId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CaseReviewDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/review/${encodeURIComponent(reviewId)}`, {
        ...opts
    }));
}
/**
 * Add or update feedback for a case review
 */
export function addOrUpdateCaseReviewFeedback(caseId: string, reviewId: string, body?: {
    reaction: CaseReviewFeedbackDto;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CaseReviewDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/review/${encodeURIComponent(reviewId)}/feedback`, oazapfts.json({
        ...opts,
        method: "PUT",
        body
    })));
}
/**
 * List all AI generated reviews for a case
 */
export function listCaseReviews(caseId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: AiCaseReviewListItemDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/reviews`, {
        ...opts
    }));
}
/**
 * Download a case data for investigation
 */
export function downloadCaseData(caseId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Blob;
    } | {
        status: 401;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/data_for_investigation`, {
        ...opts
    }));
}
/**
 * Enrich the pivot object of the case with KYC data (if present)
 */
export function enrichPivotObjectOfCaseWithKyc(caseId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            results?: KycAnalysisDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/enrich_kyc`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Mass update a list of cases
 */
export function massUpdateCases(body?: CaseMassUpdateChangeStatusDto | CaseMassUpdateAssignDto | CaseMassUpdateMoveToInboxDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/cases/mass-update", oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * List suspicious activity reports for a case
 */
export function sarList(caseId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SuspiciousActivityReportDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/sar`, {
        ...opts
    }));
}
/**
 * Create a suspicious activity report
 */
export function sarCreate(caseId: string, suspiciousActivityReportBodyDto: SuspiciousActivityReportBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: SuspiciousActivityReportDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/sar`, oazapfts.multipart({
        ...opts,
        method: "POST",
        body: suspiciousActivityReportBodyDto
    })));
}
/**
 * Update a suspicious activity report
 */
export function sarUpdate(caseId: string, reportId: string, suspiciousActivityReportBodyDto: SuspiciousActivityReportBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SuspiciousActivityReportDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/sar/${encodeURIComponent(reportId)}`, oazapfts.multipart({
        ...opts,
        method: "PATCH",
        body: suspiciousActivityReportBodyDto
    })));
}
/**
 * Delete a suspicious activity report
 */
export function sarDelete(caseId: string, reportId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/sar/${encodeURIComponent(reportId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Download a suspicious activity report file
 */
export function sarDownload(caseId: string, reportId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            url: string;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/cases/${encodeURIComponent(caseId)}/sar/${encodeURIComponent(reportId)}/download`, {
        ...opts
    }));
}
/**
 * Get the organization's effective SAR table and field mappings
 */
export function getSarDataModelMappings(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarMappingsDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/sar-data-model-mappings", {
        ...opts
    }));
}
/**
 * Get the facts in report order
 */
export function getSarFactSchema(formatKey: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarFactSchemaDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-formats/${encodeURIComponent(formatKey)}/schema`, {
        ...opts
    }));
}
/**
 * List the SAR formats
 */
export function listSarFormats(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarFormatDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/sar-formats", {
        ...opts
    }));
}
/**
 * Get the spec of a SAR format
 */
export function getSarFormatSpec(formatKey: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarSpecDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-formats/${encodeURIComponent(formatKey)}/spec`, {
        ...opts
    }));
}
/**
 * Get the format parameters of a format family
 */
export function getSarFormatSettings(family: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarFormatSettingsDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-format-settings/${encodeURIComponent(family)}`, {
        ...opts
    }));
}
/**
 * Replace the format parameters of a format family
 */
export function putSarFormatSettings(family: string, sarFormatSettingsBodyDto: SarFormatSettingsBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarFormatSettingsDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/sar-format-settings/${encodeURIComponent(family)}`, oazapfts.json({
        ...opts,
        method: "PUT",
        body: sarFormatSettingsBodyDto
    })));
}
/**
 * List the SAR declarations of a case
 */
export function listSarDeclarations(caseId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationSummaryDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/cases/${encodeURIComponent(caseId)}/sar-declarations`, {
        ...opts
    }));
}
/**
 * Create a SAR declaration on a case
 */
export function createSarDeclaration(caseId: string, sarCreateDeclarationBodyDto: SarCreateDeclarationBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/cases/${encodeURIComponent(caseId)}/sar-declarations`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarCreateDeclarationBodyDto
    })));
}
/**
 * Get a SAR declaration
 */
export function getSarDeclaration(declarationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}`, {
        ...opts
    }));
}
/**
 * Write values of a SAR declaration
 */
export function updateSarFields(declarationId: string, sarUpdateFieldsBodyDto: SarUpdateFieldsBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/fields`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: sarUpdateFieldsBodyDto
    })));
}
/**
 * Add an item to a repeatable group of a SAR declaration
 */
export function addSarItem(declarationId: string, sarAddItemBodyDto: SarAddItemBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: SarAddItemResponseDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/items`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarAddItemBodyDto
    })));
}
/**
 * Remove an item from a repeatable group of a SAR declaration
 */
export function removeSarItem(declarationId: string, sarRemoveItemBodyDto: SarRemoveItemBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/items`, oazapfts.json({
        ...opts,
        method: "DELETE",
        body: sarRemoveItemBodyDto
    })));
}
/**
 * Mark values of a SAR declaration as reviewed
 */
export function markSarReviewed(declarationId: string, sarMarkReviewedBodyDto: SarMarkReviewedBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/mark-reviewed`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarMarkReviewedBodyDto
    })));
}
/**
 * List the exports of a SAR declaration
 */
export function listSarExports(declarationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarExportDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/exports`, {
        ...opts
    }));
}
/**
 * Generate the regulator's file of a SAR declaration
 */
export function createSarExport(declarationId: string, sarVersionBodyDto: SarVersionBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: SarExportDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/exports`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarVersionBodyDto
    })));
}
/**
 * Download the file of a SAR export
 */
export function downloadSarExport(declarationId: string, exportId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Blob;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/exports/${encodeURIComponent(exportId)}/download`, {
        ...opts
    }));
}
/**
 * Write the input text of a SAR declaration
 */
export function updateSarAnalysis(declarationId: string, sarUpdateAnalysisBodyDto: SarUpdateAnalysisBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/analysis`, oazapfts.json({
        ...opts,
        method: "PUT",
        body: sarUpdateAnalysisBodyDto
    })));
}
/**
 * List the objects a SAR declaration can be about
 */
export function listSarCandidates(declarationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarCandidateDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/candidates`, {
        ...opts
    }));
}
/**
 * List the objects reached by following a link from an object
 */
export function navigateSar(declarationId: string, table: string, objectId: string, link: string, { limit, cursor }: {
    limit?: number;
    cursor?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarNavigateResponseDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/navigate${QS.query(QS.explode({
        table,
        object_id: objectId,
        link,
        limit,
        cursor
    }))}`, {
        ...opts
    }));
}
/**
 * List the objects selected as inputs of a SAR declaration
 */
export function getSarSelection(declarationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarSelectedObjectDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/selection`, {
        ...opts
    }));
}
/**
 * Add and remove objects of the selection of a SAR declaration
 */
export function updateSarSelection(declarationId: string, sarUpdateSelectionBodyDto: SarUpdateSelectionBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/selection`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: sarUpdateSelectionBodyDto
    })));
}
/**
 * List the values the data-model mappings suggest for the fields of a SAR declaration
 */
export function listSarFieldSuggestions(declarationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            /** The field the value is for or, for a repeatable field, the list it would be added to. */
            path: string;
            value: string;
            source: SarSourceRefDto;
        }[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/field-suggestions`, {
        ...opts
    }));
}
/**
 * Start the generation of the draft of a SAR declaration
 */
export function generateSar(declarationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 202;
        data: SarJobDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/generate`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Get the progress of a SAR generation job
 */
export function getSarJob(jobId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarJobDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-generation-jobs/${encodeURIComponent(jobId)}`, {
        ...opts
    }));
}
/**
 * Resume a failed or stuck SAR generation job
 */
export function resumeSarJob(jobId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 202;
        data: SarJobDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-generation-jobs/${encodeURIComponent(jobId)}/resume`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Ask the Case Agent to review the whole draft of a SAR declaration
 */
export function startSarReviewCheck(declarationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 202;
        data: SarJobDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/review-check`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * List the questions of a SAR declaration
 */
export function listSarQuestions(declarationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarQuestionDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/questions`, {
        ...opts
    }));
}
/**
 * Answer a question with one of its options
 */
export function chooseSarQuestionOption(questionId: string, sarChooseOptionBodyDto: SarChooseOptionBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-questions/${encodeURIComponent(questionId)}/choose`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarChooseOptionBodyDto
    })));
}
/**
 * Answer a question with a free value
 */
export function answerSarQuestion(questionId: string, sarAnswerQuestionBodyDto: SarAnswerQuestionBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-questions/${encodeURIComponent(questionId)}/answer`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarAnswerQuestionBodyDto
    })));
}
/**
 * Dismiss a non-blocking question
 */
export function dismissSarQuestion(questionId: string, sarDismissQuestionBodyDto?: SarDismissQuestionBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-questions/${encodeURIComponent(questionId)}/dismiss`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarDismissQuestionBodyDto
    })));
}
/**
 * Send a Pending SAR to a validator
 */
export function sendSarForReview(declarationId: string, sarSendForReviewBodyDto: SarSendForReviewBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/send-for-review`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarSendForReviewBodyDto
    })));
}
/**
 * Recall an In review SAR to Pending
 */
export function recallSar(declarationId: string, sarVersionBodyDto: SarVersionBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/recall`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarVersionBodyDto
    })));
}
/**
 * Send an In review SAR back to Pending with a comment
 */
export function sendSarBack(declarationId: string, sarSendBackBodyDto: SarSendBackBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/send-back`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarSendBackBodyDto
    })));
}
/**
 * Record that the regulator received an export of the SAR
 */
export function fileSar(declarationId: string, sarFileBodyDto: SarFileBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/file`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarFileBodyDto
    })));
}
/**
 * Cancel a Pending or In review SAR with a reason
 */
export function cancelSar(declarationId: string, sarCancelBodyDto: SarCancelBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/cancel`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarCancelBodyDto
    })));
}
/**
 * List the state transitions of a SAR, oldest first
 */
export function listSarTransitions(declarationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarTransitionDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/history`, {
        ...opts
    }));
}
/**
 * Upload the regulator's acknowledgment of receipt before filing
 */
export function uploadSarAcknowledgment(declarationId: string, body: {
    file: Blob;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: SarAcknowledgmentDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/acknowledgments`, oazapfts.multipart({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Download the acknowledgment of receipt of a SAR
 */
export function downloadSarAcknowledgment(declarationId: string, acknowledgmentId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Blob;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/acknowledgments/${encodeURIComponent(acknowledgmentId)}/download`, {
        ...opts
    }));
}
/**
 * Get the document saved with an export, for the Report recap
 */
export function getSarExportSnapshot(declarationId: string, exportId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarExportSnapshotDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/exports/${encodeURIComponent(exportId)}/snapshot`, {
        ...opts
    }));
}
/**
 * List case files and their SAR attachment metadata and limits
 */
export function listSarDocuments(declarationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDocumentsResponseDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/documents`, {
        ...opts
    }));
}
/**
 * Select, deselect or update attachment details of case files on a SAR
 */
export function updateSarDocuments(declarationId: string, sarUpdateDocumentsBodyDto: SarUpdateDocumentsBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarUpdateDocumentsResponseDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/documents`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: sarUpdateDocumentsBodyDto
    })));
}
/**
 * Edit or accept one section (Analysis or Actions) of Structured context
 */
export function updateSarStructuredContext(declarationId: string, sarUpdateStructuredContextBodyDto: SarUpdateStructuredContextBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/structured-context`, oazapfts.json({
        ...opts,
        method: "PUT",
        body: sarUpdateStructuredContextBodyDto
    })));
}
/**
 * Ask the Case Agent to draft the Analysis section of Structured context
 */
export function generateSarAnalysis(declarationId: string, body?: {
    /** Confirms the replacement of an Analysis the Case Agent drafted. An Analysis the analyst wrote is never replaced. */
    overwrite?: boolean;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 202;
        data: SarJobDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/structured-context/analysis/generate`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Ask the Case Agent for a proposed revision of Analysis or Actions
 */
export function rewriteSarStructuredContextSection(declarationId: string, section: SarStructuredContextSectionKeyDto, sarRewriteStructuredContextBodyDto: SarRewriteStructuredContextBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarStructuredContextProposalDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/structured-context/${encodeURIComponent(section)}/rewrite`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarRewriteStructuredContextBodyDto
    })));
}
/**
 * Record the acting user's Confidence rating for one SAR section
 */
export function putSarConfidenceRating(declarationId: string, sectionKey: string, sarPutConfidenceRatingBodyDto: SarPutConfidenceRatingBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/confidence-ratings/${encodeURIComponent(sectionKey)}`, oazapfts.json({
        ...opts,
        method: "PUT",
        body: sarPutConfidenceRatingBodyDto
    })));
}
/**
 * Start the standalone pre-fill of a SAR's Inputs
 */
export function startSarPrefill(declarationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 202;
        data: SarJobDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/pre-fill`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Stop a running pre-fill, Draft or Re-check job
 */
export function cancelSarJob(jobId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarJobDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-generation-jobs/${encodeURIComponent(jobId)}/cancel`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Exclude a suggested input, or restore an excluded suggestion
 */
export function updateSarSuggestions(declarationId: string, sarUpdateSuggestionsBodyDto: SarUpdateSuggestionsBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/suggestions`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: sarUpdateSuggestionsBodyDto
    })));
}
/**
 * Ignore Warnings, or restore ignored ones
 */
export function ignoreSarIssues(declarationId: string, sarIgnoreIssuesBodyDto: SarIgnoreIssuesBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDeclarationDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/issues/ignore`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarIgnoreIssuesBodyDto
    })));
}
/**
 * Undo the answer to a Question
 */
export function undoSarQuestion(questionId: string, sarVersionBodyDto: SarVersionBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarUndoQuestionResponseDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-questions/${encodeURIComponent(questionId)}/undo`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarVersionBodyDto
    })));
}
/**
 * List the Case Agent chat of a SAR
 */
export function listSarMessages(declarationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarMessageDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/messages`, {
        ...opts
    }));
}
/**
 * Ask the Case Agent a question about the SAR, optionally scoped to one Fact
 */
export function postSarMessage(declarationId: string, sarPostMessageBodyDto: SarPostMessageBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarPostMessageResponseDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/messages`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarPostMessageBodyDto
    })));
}
/**
 * Accept or refuse a change the Case Agent proposed in the chat
 */
export function decideSarMessageAction(declarationId: string, messageId: string, actionId: string, sarDecideMessageActionBodyDto: SarDecideMessageActionBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDecideMessageActionResponseDto;
    } | {
        status: 400;
        data: SarErrorDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    } | {
        status: 409;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/messages/${encodeURIComponent(messageId)}/actions/${encodeURIComponent(actionId)}`, oazapfts.json({
        ...opts,
        method: "POST",
        body: sarDecideMessageActionBodyDto
    })));
}
/**
 * List every recorded event of a SAR for its Audit trail
 */
export function listSarAuditTrail(declarationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarAuditEventDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: SarErrorDto;
    }>(`/sar-declarations/${encodeURIComponent(declarationId)}/audit-trail`, {
        ...opts
    }));
}
/**
 * List tags
 */
export function listTags({ target, withCaseCount }: {
    target?: "case" | "object";
    withCaseCount?: boolean;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            tags: Tag[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/tags${QS.query(QS.explode({
        target,
        withCaseCount
    }))}`, {
        ...opts
    }));
}
/**
 * Create a tag
 */
export function createTag(body: {
    name: string;
    color: string;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            tag: Tag;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/tags", oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Update a tag
 */
export function updateTag(tagId: string, body: {
    name: string;
    color: string;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            tag: Tag;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/tags/${encodeURIComponent(tagId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body
    })));
}
/**
 * Delete a tag
 */
export function deleteTag(tagId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Tag;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/tags/${encodeURIComponent(tagId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * List Scheduled Executions
 */
export function listScheduledExecutions({ scenarioId }: {
    scenarioId?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            scheduled_executions: ScheduledExecutionDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/scheduled-executions${QS.query(QS.explode({
        scenario_id: scenarioId
    }))}`, {
        ...opts
    }));
}
/**
 * Cancel a scheduled execution by id
 */
export function cancelScheduledExecution(executionId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 409;
        data: string;
    }>(`/scheduled-executions/${encodeURIComponent(executionId)}/cancel`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Get a decision by id
 */
export function getDecision(decisionId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: DecisionDetailDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/decisions/${encodeURIComponent(decisionId)}`, {
        ...opts
    }));
}
/**
 * Get active snoozes for a decision
 */
export function getDecisionActiveSnoozes(decisionId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            snoozes: SnoozesOfDecisionDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/decisions/${encodeURIComponent(decisionId)}/active-snoozes`, {
        ...opts
    }));
}
/**
 * Create a snooze for a decision
 */
export function createSnoozeForDecision(decisionId: string, snoozeDecisionInputDto: SnoozeDecisionInputDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            snoozes: SnoozesOfDecisionDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/decisions/${encodeURIComponent(decisionId)}/snooze`, oazapfts.json({
        ...opts,
        method: "POST",
        body: snoozeDecisionInputDto
    })));
}
/**
 * Ingest some data
 */
export function createIngestion(objectType: string, body: object, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 422;
        data: object;
    }>(`/ingestion/${encodeURIComponent(objectType)}`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Get ingestion upload logs for an object type
 */
export function getIngestionUploadLogs(objectType: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: UploadLog[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/ingestion/${encodeURIComponent(objectType)}/upload-logs`, {
        ...opts
    }));
}
/**
 * Get an ingested object based on the tableId and objectId passed
 */
export function getIngestedObject(tableName: string, objectId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: DataModelObjectDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/client_data/${encodeURIComponent(tableName)}/${encodeURIComponent(objectId)}`, {
        ...opts
    }));
}
/**
 * Get cases for an object
 */
export function getCasesForObject(objectType: string, objectId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CaseDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 422;
        data: object;
    }>(`/client_data/${encodeURIComponent(objectType)}/${encodeURIComponent(objectId)}/cases`, {
        ...opts
    }));
}
/**
 * Get a list of objects from a table, given a starting object, a set of filters & ordering field matching the exploration options available on the starting object, and optional cursor pagination.
 */
export function listClientObjects(tableName: string, clientDataListRequestBody: ClientDataListRequestBody, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ClientDataListResponseDto;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 422;
        data: object;
    }>(`/client_data/${encodeURIComponent(tableName)}/list`, oazapfts.json({
        ...opts,
        method: "POST",
        body: clientDataListRequestBody
    })));
}
/**
 * List custom list
 */
export function listCustomLists(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            custom_lists: CustomListDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/custom-lists", {
        ...opts
    }));
}
/**
 * Create a custom list
 */
export function createCustomList(createCustomListBodyDto: CreateCustomListBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            custom_list: CustomListDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 422;
        data: object;
    }>("/custom-lists", oazapfts.json({
        ...opts,
        method: "POST",
        body: createCustomListBodyDto
    })));
}
/**
 * Get values of the corresponding custom list
 */
export function getCustomList(customListId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            custom_list: CustomListWithValuesDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/custom-lists/${encodeURIComponent(customListId)}`, {
        ...opts
    }));
}
/**
 * Update a custom list
 */
export function updateCustomList(customListId: string, updateCustomListBodyDto: UpdateCustomListBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            custom_list: CustomListDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/custom-lists/${encodeURIComponent(customListId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: updateCustomListBodyDto
    })));
}
/**
 * Delete a custom list
 */
export function deleteCustomList(customListId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CustomListDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/custom-lists/${encodeURIComponent(customListId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Download a custom list values as a CSV file
 */
export function downloadListValuesAsCsvFile(customListId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: string;
    } | {
        status: 401;
        data: string;
    }>(`/custom-lists/${encodeURIComponent(customListId)}/values`, {
        ...opts
    }));
}
/**
 * Create a custom list value
 */
export function createCustomListValue(customListId: string, createCustomListValueBody: CreateCustomListValueBody, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            custom_list_value: CustomListValueDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 409;
        data: string;
    } | {
        status: 422;
        data: object;
    }>(`/custom-lists/${encodeURIComponent(customListId)}/values`, oazapfts.json({
        ...opts,
        method: "POST",
        body: createCustomListValueBody
    })));
}
/**
 * Delete a custom list value
 */
export function deleteCustomListValue(customListId: string, customListValueId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CustomListValueDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/custom-lists/${encodeURIComponent(customListId)}/values/${encodeURIComponent(customListValueId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * List scenarios
 */
export function listScenarios(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/scenarios", {
        ...opts
    }));
}
/**
 * Create a scenario
 */
export function createScenario(scenarioCreateInputDto: ScenarioCreateInputDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 422;
        data: object;
    }>("/scenarios", oazapfts.json({
        ...opts,
        method: "POST",
        body: scenarioCreateInputDto
    })));
}
/**
 * Get the rule catalog
 */
export function getRuleCatalog(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: RuleCatalogDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/scenarios/catalog", {
        ...opts
    }));
}
/**
 * Get a scenario by id
 */
export function getScenario(scenarioId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenarios/${encodeURIComponent(scenarioId)}`, {
        ...opts
    }));
}
/**
 * Update a scenario
 */
export function updateScenario(scenarioId: string, scenarioUpdateInputDto: ScenarioUpdateInputDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenarios/${encodeURIComponent(scenarioId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: scenarioUpdateInputDto
    })));
}
/**
 * Copy a scenario
 */
export function copyScenario(scenarioId: string, scenarioCopyInputDto: ScenarioCopyInputDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenarios/${encodeURIComponent(scenarioId)}/copy`, oazapfts.json({
        ...opts,
        method: "POST",
        body: scenarioCopyInputDto
    })));
}
/**
 * Validate an AST
 */
export function validateAstNode(scenarioId: string, scenarioAstValidateInputDto?: ScenarioAstValidateInputDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            ast_validation: AstValidationDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenarios/${encodeURIComponent(scenarioId)}/validate-ast`, oazapfts.json({
        ...opts,
        method: "POST",
        body: scenarioAstValidateInputDto
    })));
}
/**
 * Get latest rules references for a scenario
 */
export function scenarioRuleLatestVersions(scenarioId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioRuleLatestVersionDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenarios/${encodeURIComponent(scenarioId)}/rules/latest`, {
        ...opts
    }));
}
/**
 * Generate AI description for an AST expression
 */
export function generateAiDescriptionForAstExpression(scenarioId: string, body: {
    ast_expression: NodeDto;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioAstAiDescriptionDto;
    }>(`/scenarios/${encodeURIComponent(scenarioId)}/ast-ai-description`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Generate a rule formula using AI
 */
export function generateRuleAst(scenarioId: string, body: {
    /** ID of the rule to generate formula for */
    rule_id: string;
    /** Natural language description of the rule to generate */
    instruction: string;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            rule_ast: NodeDto;
            validation: {
                is_valid: boolean;
                errors: string[];
                warnings: string[];
            };
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenarios/${encodeURIComponent(scenarioId)}/generate-ast`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * List iterations with full body
 */
export function listScenarioIterations(scenarioId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioIterationWithBodyDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iterations${QS.query(QS.explode({
        scenario_id: scenarioId
    }))}`, {
        ...opts
    }));
}
/**
 * Create a scenario iteration
 */
export function createScenarioIteration(createScenarioIterationBody: CreateScenarioIterationBody, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioIterationWithBodyDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/scenario-iterations", oazapfts.json({
        ...opts,
        method: "POST",
        body: createScenarioIterationBody
    })));
}
/**
 * List iterations metadata
 */
export function listScenarioIterationsMetadata({ scenarioId }: {
    scenarioId?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioIterationDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iterations/metadata${QS.query(QS.explode({
        scenario_id: scenarioId
    }))}`, {
        ...opts
    }));
}
/**
 * Get a scenario iteration by id
 */
export function getScenarioIteration(scenarioIterationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioIterationWithBodyDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iterations/${encodeURIComponent(scenarioIterationId)}`, {
        ...opts
    }));
}
/**
 * Create draft from a scenario iteration
 */
export function createDraftFromScenarioIteration(scenarioIterationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioIterationWithBodyDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iterations/${encodeURIComponent(scenarioIterationId)}`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Update a scenario iteration
 */
export function updateScenarioIteration(scenarioIterationId: string, updateScenarioIterationBody: UpdateScenarioIterationBody, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            iteration: ScenarioIterationWithBodyDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iterations/${encodeURIComponent(scenarioIterationId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: updateScenarioIterationBody
    })));
}
/**
 * Schedule a scenario execution
 */
export function scheduleScenarioExecution(scenarioIterationId: string, body?: {
    /** Override the scenario's deduplicate setting for this execution only. Null means use the scenario's default. */
    deduplicate_objects?: boolean | null;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iterations/${encodeURIComponent(scenarioIterationId)}/schedule-execution`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Validate a scenario iteration by id. A rule or trigger can be override in the body
 */
export function validateScenarioIteration(scenarioIterationId: string, body?: {
    trigger_or_rule: NodeDto;
    rule_id: string | null;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            scenario_validation: ScenarioValidationDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iterations/${encodeURIComponent(scenarioIterationId)}/validate`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Get active snoozes for a scenario iteration
 */
export function getScenarioIterationActiveSnoozes(scenarioIterationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            snoozes: SnoozesOfIterationDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iterations/${encodeURIComponent(scenarioIterationId)}/active-snoozes`, {
        ...opts
    }));
}
/**
 * Commit a scenario iteration
 */
export function commitScenarioIteration(scenarioIterationId: string, commitScenarioIterationBody?: CommitScenarioIterationBody, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            iteration: ScenarioIterationWithBodyDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iterations/${encodeURIComponent(scenarioIterationId)}/commit`, oazapfts.json({
        ...opts,
        method: "POST",
        body: commitScenarioIterationBody
    })));
}
/**
 * Create a screening for a scenario iteration
 */
export function createScreeningConfig(scenarioIterationId: string, screeningConfigDto?: ScreeningConfigDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningConfigDto;
    }>(`/scenario-iterations/${encodeURIComponent(scenarioIterationId)}/screening`, oazapfts.json({
        ...opts,
        method: "POST",
        body: screeningConfigDto
    })));
}
/**
 * Delete a screening for a scenario iteration
 */
export function deleteScreeningConfig(scenarioIterationId: string, screeningConfigId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iterations/${encodeURIComponent(scenarioIterationId)}/screening/${encodeURIComponent(screeningConfigId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Update a screening for a scenario iteration
 */
export function upsertScreeningConfig(scenarioIterationId: string, screeningConfigId: string, screeningConfigDto?: ScreeningConfigDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningConfigDto;
    }>(`/scenario-iterations/${encodeURIComponent(scenarioIterationId)}/screening/${encodeURIComponent(screeningConfigId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: screeningConfigDto
    })));
}
/**
 * List screenings for a decision
 */
export function listScreenings(decisionId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningDto[];
    }>(`/screenings${QS.query(QS.explode({
        decision_id: decisionId
    }))}`, {
        ...opts
    }));
}
/**
 * List Open Sanction Dataset
 */
export function listOpenSanctionDatasets(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: OpenSanctionsCatalogDto;
    }>("/screenings/datasets", {
        ...opts
    }));
}
/**
 * List available filter for the current provider
 */
export function listScreeningAvailableFilters(feature: "transaction_monitoring" | "continuous_monitoring" | "manual_search", opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningAvailableFilters;
    }>(`/screenings/available-filters${QS.query(QS.explode({
        feature
    }))}`, {
        ...opts
    }));
}
/**
 * List files for screening
 */
export function listScreeningFiles(screeningId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningFileDto[];
    }>(`/screenings/${encodeURIComponent(screeningId)}/files`, {
        ...opts
    }));
}
/**
 * Upload a file to a screening
 */
export function uploadScreeningFile(screeningId: string, body?: {
    file?: Blob;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchText(`/screenings/${encodeURIComponent(screeningId)}/files`, oazapfts.multipart({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Download a screening uploaded file
 */
export function downloadScreeningFile(screeningId: string, fileId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            /** Signed url to download the screening file's content */
            url: string;
        };
    } | {
        status: 401;
        data: string;
    }>(`/screenings/${encodeURIComponent(screeningId)}/files/${encodeURIComponent(fileId)}`, {
        ...opts
    }));
}
/**
 * Retrieve AI-generated suggestions for all hits in a screening
 */
export function getScreeningAiSuggestions(screeningId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningAiSuggestionDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/screenings/${encodeURIComponent(screeningId)}/ai-suggestions`, {
        ...opts
    }));
}
/**
 * Enqueue an async job to generate AI suggestions for a screening's hits
 */
export function enqueueScreeningAiSuggestions(screeningId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 202;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/screenings/${encodeURIComponent(screeningId)}/ai-suggestions/enqueue`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Update the status of a screening match
 */
export function updateScreeningMatch(matchId: string, updateScreeningMatchDto: UpdateScreeningMatchDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningMatchDto;
    }>(`/screenings/matches/${encodeURIComponent(matchId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: updateScreeningMatchDto
    })));
}
/**
 * Enrich the match payload with complete data
 */
export function enrichScreeningMatch(matchId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningMatchDto;
    } | {
        status: 404;
        data: string;
    } | {
        status: 409;
        data: string;
    }>(`/screenings/matches/${encodeURIComponent(matchId)}/enrich`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Search possible matches
 */
export function searchScreeningMatches(screeningRefineDto?: ScreeningRefineDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningMatchPayloadDto[];
    }>("/screenings/search", oazapfts.json({
        ...opts,
        method: "POST",
        body: screeningRefineDto
    })));
}
/**
 * Try refine the search
 */
export function refineScreening(screeningRefineDto?: ScreeningRefineDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningDto;
    }>("/screenings/refine", oazapfts.json({
        ...opts,
        method: "POST",
        body: screeningRefineDto
    })));
}
/**
 * Freeform search for sanctions matches
 */
export function freeformSearch(body?: {
    /** One of Thing, Person, Organization, or Vehicle must be provided */
    query: {
        Thing?: {
            name: string;
        };
        Person?: {
            name?: string;
            birthDate?: string;
            nationality?: string;
            passportNumber?: string;
            address?: string;
        };
        Organization?: {
            name?: string;
            country?: string;
            registrationNumber?: string;
            address?: string;
        };
        Vehicle?: {
            name?: string;
            registrationNumber?: string;
        };
    };
    datasets?: string[];
    threshold?: number;
}, { limit }: {
    limit?: number;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            id: string;
            matches: ScreeningMatchPayloadDto[];
        };
    }>(`/screenings/freeform-search${QS.query(QS.explode({
        limit
    }))}`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * List past freeform searches
 */
export function listFreeformSearches({ limit, offsetId, order, userId, apiKeyId, savedOnly, createdAfter, createdBefore }: {
    limit?: number;
    offsetId?: string;
    order?: "ASC" | "DESC";
    userId?: string;
    apiKeyId?: string;
    savedOnly?: boolean;
    createdAfter?: string;
    createdBefore?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            data: ScreeningFreeformSearchDto[];
            has_next_page: boolean;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/screenings/freeform-search${QS.query(QS.explode({
        limit,
        offset_id: offsetId,
        order,
        user_id: userId,
        api_key_id: apiKeyId,
        saved_only: savedOnly,
        created_after: createdAfter,
        created_before: createdBefore
    }))}`, {
        ...opts
    }));
}
/**
 * Get a freeform search and its results
 */
export function getFreeformSearch(id: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningFreeformSearchDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/screenings/freeform-search/${encodeURIComponent(id)}`, {
        ...opts
    }));
}
/**
 * Manually save a freeform search and its results. Idempotent if called multiple times. Returns a 409 if the set of entities returned by the search has changed since the initial search was done.
 */
export function saveFreeformSearch(id: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 409;
        data: string;
    }>(`/screenings/freeform-search/${encodeURIComponent(id)}/save`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Retrieve the freshness of sanction datasets
 */
export function getDatasetsFreshness(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: OpenSanctionsDatasetFreshnessDto;
    }>("/screenings/freshness", {
        ...opts
    }));
}
/**
 * Get the enriched data for an entity
 */
export function getEnrichedData(entityId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningMatchPayloadDto;
    }>(`/screenings/entities/${encodeURIComponent(entityId)}`, {
        ...opts
    }));
}
/**
 * List saved search in the organization
 */
export function listScreeningSavedSearches(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningSavedSearch[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/screenings/searches", {
        ...opts
    }));
}
/**
 * Save a screening search
 */
export function saveScreeningSearch(saveScreeningSearchDto?: SaveScreeningSearchDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: ScreeningSavedSearch;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 409;
        data: string;
    }>("/screenings/searches", oazapfts.json({
        ...opts,
        method: "POST",
        body: saveScreeningSearchDto
    })));
}
/**
 * Delete a saved screening search
 */
export function deleteScreeningSavedSearch(id: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/screenings/searches/${encodeURIComponent(id)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * List rules with full data
 */
export function listScenarioIterationRules(scenarioIterationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioIterationRuleDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iteration-rules${QS.query(QS.explode({
        scenarioIterationId
    }))}`, {
        ...opts
    }));
}
/**
 * Create a scenario iteration rule
 */
export function createScenarioIterationRule(createScenarioIterationRuleBodyDto: CreateScenarioIterationRuleBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            rule: ScenarioIterationRuleDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/scenario-iteration-rules", oazapfts.json({
        ...opts,
        method: "POST",
        body: createScenarioIterationRuleBodyDto
    })));
}
/**
 * List rules metadata
 */
export function listScenarioIterationRulesMetadata({ scenarioIterationId }: {
    scenarioIterationId?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioIterationRuleMetadataDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iteration-rules/metadata${QS.query(QS.explode({
        scenarioIterationId
    }))}`, {
        ...opts
    }));
}
/**
 * Get a scenario iteration rule by id
 */
export function getScenarioIterationRule(ruleId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            rule: ScenarioIterationRuleDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iteration-rules/${encodeURIComponent(ruleId)}`, {
        ...opts
    }));
}
/**
 * Update a scenario iteration rule
 */
export function updateScenarioIterationRule(ruleId: string, updateScenarioIterationRuleBodyDto: UpdateScenarioIterationRuleBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            rule: ScenarioIterationRuleDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iteration-rules/${encodeURIComponent(ruleId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: updateScenarioIterationRuleBodyDto
    })));
}
/**
 * Delete a scenario iteration rule
 */
export function deleteScenarioIterationRule(ruleId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-iteration-rules/${encodeURIComponent(ruleId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * List continuous screening configurations
 */
export function listContinuousScreeningConfigs(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ContinuousScreeningConfigDto[];
    }>("/continuous-screenings/configs", {
        ...opts
    }));
}
/**
 * Create a continuous screening configuration
 */
export function createContinuousScreeningConfig(createContinuousScreeningConfigDto: CreateContinuousScreeningConfigDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: ContinuousScreeningConfigDto;
    }>("/continuous-screenings/configs", oazapfts.json({
        ...opts,
        method: "POST",
        body: createContinuousScreeningConfigDto
    })));
}
/**
 * Get a continuous screening configuration
 */
export function getContinuousScreeningConfig(stableId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ContinuousScreeningConfigDto;
    }>(`/continuous-screenings/configs/${encodeURIComponent(stableId)}`, {
        ...opts
    }));
}
/**
 * Update a continuous screening configuration
 */
export function updateContinuousScreeningConfig(stableId: string, updateContinuousScreeningConfigDto: UpdateContinuousScreeningConfigDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ContinuousScreeningConfigDto;
    }>(`/continuous-screenings/configs/${encodeURIComponent(stableId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: updateContinuousScreeningConfigDto
    })));
}
/**
 * List monitored objects
 */
export function listContinuousScreeningObjects({ objectType, objectId, configStableId, startDate, endDate, limit, order, sortBy }: {
    objectType?: string[];
    objectId?: string[];
    configStableId?: string[];
    startDate?: string;
    endDate?: string;
    limit?: number;
    order?: "ASC" | "DESC";
    sortBy?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ContinuousScreeningObjectDto[];
    }>(`/continuous-screenings/objects${QS.query(QS.explode({
        "object_type[]": objectType,
        "object_id[]": objectId,
        "config_stable_id[]": configStableId,
        start_date: startDate,
        end_date: endDate,
        limit,
        order,
        sort_by: sortBy
    }))}`, {
        ...opts
    }));
}
/**
 * Add an object under continuous screening with given configuration
 */
export function createContinuousScreeningObject(createContinuousScreeningObjectDto: CreateContinuousScreeningObjectDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: ContinuousScreeningDto;
    }>("/continuous-screenings/objects", oazapfts.json({
        ...opts,
        method: "POST",
        body: createContinuousScreeningObjectDto
    })));
}
/**
 * Remove an object from continuous screening
 */
export function deleteContinuousScreeningObject(deleteContinuousScreeningObjectDto: DeleteContinuousScreeningObjectDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchText("/continuous-screenings/objects", oazapfts.json({
        ...opts,
        method: "DELETE",
        body: deleteContinuousScreeningObjectDto
    })));
}
/**
 * List continuous screening dataset update summaries
 */
export function listContinuousScreeningDatasetUpdates({ offsetId, sorting, order, limit }: {
    offsetId?: string;
    sorting?: string;
    order?: "ASC" | "DESC";
    limit?: number;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Pagination & {
            items: ContinuousScreeningDatasetUpdateSummaryDto[];
        };
    }>(`/continuous-screenings/dataset-updates${QS.query(QS.explode({
        offset_id: offsetId,
        sorting,
        order,
        limit
    }))}`, {
        ...opts
    }));
}
/**
 * List continuous screening update job summaries
 */
export function listContinuousScreeningUpdateJobs({ offsetId, sorting, order, limit }: {
    offsetId?: string;
    sorting?: string;
    order?: "ASC" | "DESC";
    limit?: number;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Pagination & {
            items: ContinuousScreeningUpdateJobSummaryDto[];
        };
    }>(`/continuous-screenings/update-jobs${QS.query(QS.explode({
        offset_id: offsetId,
        sorting,
        order,
        limit
    }))}`, {
        ...opts
    }));
}
/**
 * List continuous screening client data indexing summaries
 */
export function listContinuousScreeningClientDataIndexing({ offsetId, sorting, order, limit }: {
    offsetId?: string;
    sorting?: string;
    order?: "ASC" | "DESC";
    limit?: number;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ContinuousScreeningClientDataIndexingResponseDto;
    }>(`/continuous-screenings/client-data-indexing${QS.query(QS.explode({
        offset_id: offsetId,
        sorting,
        order,
        limit
    }))}`, {
        ...opts
    }));
}
/**
 * Update a continuous screening match status
 */
export function updateContinuousScreeningMatch(id: string, updateScreeningMatchDto: UpdateScreeningMatchDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ContinuousScreeningMatchScreeningEntityDto;
    }>(`/continuous-screenings/matches/${encodeURIComponent(id)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: updateScreeningMatchDto
    })));
}
/**
 * Comment on a continuous screening match, optionally with a tentative review
 */
export function createContinuousScreeningMatchComment(id: string, createScreeningMatchCommentDto: CreateScreeningMatchCommentDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: ScreeningMatchCommentDto;
    } | {
        status: 422;
    }>(`/continuous-screenings/matches/${encodeURIComponent(id)}/comments`, oazapfts.json({
        ...opts,
        method: "POST",
        body: createScreeningMatchCommentDto
    })));
}
/**
 * Review several continuous screening matches
 */
export function reviewContinuousScreeningMatches(body: {
    matches: (UpdateScreeningMatchDto & {
        match_id: string;
    })[];
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            results: {
                match_id: string;
                /** The status the single match update would have answered */
                status_code: number;
                message?: string;
            }[];
        };
    }>("/continuous-screenings/matches/review", oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * List continuous screenings for organization
 */
export function listContinuousScreenings({ limit, order, sortBy }: {
    limit?: number;
    order?: "ASC" | "DESC";
    sortBy?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ContinuousScreeningDto[];
    }>(`/continuous-screenings${QS.query(QS.explode({
        limit,
        order,
        sort_by: sortBy
    }))}`, {
        ...opts
    }));
}
/**
 * List continuous screening cases with hydrated screenings and matches for screening review
 */
export function listScreeningReviewCases({ inboxId, assigneeId, filter, name, offsetId, limit }: {
    inboxId?: string[];
    assigneeId?: string;
    filter?: "to_review" | "all" | "validated";
    name?: string;
    offsetId?: string;
    limit?: number;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningReviewCasesPageDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/continuous-screenings/review-cases${QS.query(QS.explode({
        "inbox_id[]": inboxId,
        assignee_id: assigneeId,
        filter,
        name,
        offset_id: offsetId,
        limit
    }))}`, {
        ...opts
    }));
}
/**
 * Dismiss a continuous screening
 */
export function dismissContinuousScreening(id: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ContinuousScreeningDto;
    }>(`/continuous-screenings/${encodeURIComponent(id)}/dismiss`, {
        ...opts,
        method: "PATCH"
    }));
}
/**
 * Load more matches for a continuous screening
 */
export function loadMoreContinuousScreeningMatches(id: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ContinuousScreeningDto;
    }>(`/continuous-screenings/${encodeURIComponent(id)}/load-more`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * List scenario publications
 */
export function listScenarioPublications({ scenarioId, scenarioIterationId }: {
    scenarioId?: string;
    scenarioIterationId?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioPublication[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-publications${QS.query(QS.explode({
        scenario_id: scenarioId,
        scenario_iteration_id: scenarioIterationId
    }))}`, {
        ...opts
    }));
}
/**
 * Create a scenario publication
 */
export function createScenarioPublication(createScenarioPublicationBody: CreateScenarioPublicationBody, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioPublication[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/scenario-publications", oazapfts.json({
        ...opts,
        method: "POST",
        body: createScenarioPublicationBody
    })));
}
/**
 * Get scenario publication preparation status
 */
export function getScenarioPublicationPreparationStatus(scenarioIterationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioPublicationStatusDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-publications/preparation${QS.query(QS.explode({
        scenario_iteration_id: scenarioIterationId
    }))}`, {
        ...opts
    }));
}
/**
 * Start scenario publication preparation
 */
export function startScenarioPublicationPreparation(body: {
    scenario_iteration_id: string;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 202;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/scenario-publications/preparation", oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Get a scenario publication by id
 */
export function getScenarioPublication(scenarioPublicationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioPublication;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-publications/${encodeURIComponent(scenarioPublicationId)}`, {
        ...opts
    }));
}
/**
 * Get the data model associated with the current organization (present in the JWT)
 */
export function getDataModel(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            data_model: DataModelDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/data-model", {
        ...opts
    }));
}
/**
 * Create a new table on the data model along with its initial fields and optional links
 */
export function postDataModelTable(createTableBody: CreateTableBody, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: CreateTableResponseDto;
    } | {
        status: 400;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 409;
    }>("/data-model/tables", oazapfts.json({
        ...opts,
        method: "POST",
        body: createTableBody
    })));
}
/**
 * Update data model table
 */
export function patchDataModelTable(tableId: string, updateTableBodyDto: UpdateTableBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 409;
        data: Schema2;
    }>(`/data-model/tables/${encodeURIComponent(tableId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: updateTableBodyDto
    })));
}
/**
 * Delete a data model table
 */
export function deleteDataModelTable(tableId: string, { perform }: {
    perform?: boolean;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Schema2;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 409;
        data: Schema2;
    }>(`/data-model/tables/${encodeURIComponent(tableId)}${QS.query(QS.explode({
        perform
    }))}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Create a new field on a table from the data model
 */
export function postDataModelTableField(tableId: string, createTableFieldDto: CreateTableFieldDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/data-model/tables/${encodeURIComponent(tableId)}/fields`, oazapfts.json({
        ...opts,
        method: "POST",
        body: createTableFieldDto
    })));
}
/**
 * Update data model field
 */
export function patchDataModelField(fieldId: string, updateTableFieldDto: UpdateTableFieldDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/data-model/fields/${encodeURIComponent(fieldId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: updateTableFieldDto
    })));
}
/**
 * Delete a data model field
 */
export function deleteDataModelField(fieldId: string, { perform }: {
    perform?: boolean;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Schema2;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 409;
        data: Schema2;
    }>(`/data-model/fields/${encodeURIComponent(fieldId)}${QS.query(QS.explode({
        perform
    }))}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Create a new link on a table from the data model
 */
export function postDataModelTableLink(createTableLinkBody: CreateTableLinkBody, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/data-model/links", oazapfts.json({
        ...opts,
        method: "POST",
        body: createTableLinkBody
    })));
}
/**
 * Delete a data model link
 */
export function deleteDataModelLink(linkId: string, { perform }: {
    perform?: boolean;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            performed?: boolean;
            conflicts?: {
                /** Whether a continuous screening config uses the resource */
                continuous_screening: boolean;
                /** List of links using the resource */
                links: string[];
                /** List of pivots using the resource */
                pivots: string[];
                /** Number of analytics settings referring to the resource */
                analytics_settings: number;
                /** Scenarios using the resource as a trigger object */
                scenarios: Items[];
                /** List of scenarios that would have no live or draft version after deleting the resource */
                empty_scenarios: Items[];
                /** Map of scenario iterations which components refer to the resource */
                scenario_iterations: {
                    [key: string]: {
                        name?: string;
                        scenario_id?: string;
                        draft?: boolean;
                        trigger_condition?: boolean;
                        rules?: Items[];
                        screenings?: Items[];
                    };
                };
                /** List of scenarios which workflows use the resource */
                workflows: Items[];
                /** Whether an active test run uses an iteration that would be disabled */
                test_runs: boolean;
            };
            archived_iterations?: {
                id?: string;
                label?: string;
            }[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 409;
        data: Schema2;
    }>(`/data-model/links/${encodeURIComponent(linkId)}${QS.query(QS.explode({
        perform
    }))}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Get the current version of the OpenAPI specification of the client specific API for data ingestion and decision making
 */
export function getDataModelOpenApi(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: OpenApiSpec;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/data-model/openapi", {
        ...opts
    }));
}
/**
 * Get the OpenAPI specification of the client specific API for data ingestion and decision making for a specific version
 */
export function getDataModelOpenApiOfVersion(version: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: OpenApiSpec;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/data-model/openapi/${encodeURIComponent(version)}`, {
        ...opts
    }));
}
/**
 * Get the pivots associated with the current organization (can be filtered by table_id)
 */
export function listDataModelPivots({ tableId }: {
    tableId?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            pivots: PivotDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/data-model/pivots${QS.query(QS.explode({
        table_id: tableId
    }))}`, {
        ...opts
    }));
}
/**
 * Create a pivot
 */
export function createDataModelPivot(createPivotInputDto: CreatePivotInputDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            pivot: PivotDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/data-model/pivots", oazapfts.json({
        ...opts,
        method: "POST",
        body: createPivotInputDto
    })));
}
/**
 * Delete a data model pivot
 */
export function deleteDataModelPivot(pivotId: string, { perform }: {
    perform?: boolean;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Schema2;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 409;
        data: Schema2;
    }>(`/data-model/pivots/${encodeURIComponent(pivotId)}${QS.query(QS.explode({
        perform
    }))}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Create a new navigation option (one to many link) from a table from the data model. Under the hood, this creates (concurrently) a new index on the target table, which may take some time if there is already data in the table.
 */
export function postDataModelTableNavigationOption(tableId: string, createNavigationOptionDto: CreateNavigationOptionDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/data-model/tables/${encodeURIComponent(tableId)}/navigation_options`, oazapfts.json({
        ...opts,
        method: "POST",
        body: createNavigationOptionDto
    })));
}
/**
 * Get the exported fields on a table from the data model
 */
export function getDataModelTableExportedFields(tableId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ExportedFieldsDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/data-model/tables/${encodeURIComponent(tableId)}/exported-fields`, {
        ...opts
    }));
}
/**
 * Update the exported fields on a table from the data model
 */
export function updateDataModelTableExportedFields(tableId: string, exportedFieldsDto: ExportedFieldsDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ExportedFieldsDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/data-model/tables/${encodeURIComponent(tableId)}/exported-fields`, oazapfts.json({
        ...opts,
        method: "POST",
        body: exportedFieldsDto
    })));
}
/**
 * List analytics associated with the current organization (present in the JWT)
 */
export function legacyListAnalytics(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            analytics: LegacyAnalyticsDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/analytics", {
        ...opts
    }));
}
/**
 * Retrieves the configuration of the frontend app
 */
export function getAppConfig(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: AppConfigDto;
    }>("/config", {
        ...opts
    }));
}
/**
 * Enable or disable backend usage tracking for the instance
 */
export function updateUsageTracking(body: {
    enabled: boolean;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/config/usage-tracking", oazapfts.json({
        ...opts,
        method: "PATCH",
        body
    })));
}
/**
 * Whether each feature flag is enabled for the current organization
 */
export function getOrganizationFeatureFlags(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: OrganizationFeatureFlagsDto;
    } | {
        status: 401;
        data: string;
    }>("/feature-flags/organization", {
        ...opts
    }));
}
/**
 * Export an organization's data as JSON file
 */
export function exportOrganization(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: any;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/org-export", {
        ...opts
    }));
}
/**
 * Import an organization from a JSON file
 */
export function importOrganization(body: any, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            org_id: string;
        };
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 409;
        data: string;
    }>("/org-import", oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Import an organization from a JSON file upload
 */
export function importOrganizationFromFile(body: {
    file: Blob;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            org_id: string;
        };
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 409;
        data: string;
    }>("/org-import/file", oazapfts.multipart({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * List available archetypes for org import
 */
export function listArchetypes(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            archetypes: ArchetypeDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/org-import/archetypes", {
        ...opts
    }));
}
/**
 * Apply an archetype to create or seed an organization
 */
export function applyArchetype(archetypeApplyDto: ArchetypeApplyDto, { seed }: {
    seed?: "true" | "false";
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            org_id: string;
        };
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 409;
        data: string;
    }>(`/org-import/archetypes/apply${QS.query(QS.explode({
        seed
    }))}`, oazapfts.json({
        ...opts,
        method: "POST",
        body: archetypeApplyDto
    })));
}
/**
 * Create the initial organization and user
 */
export function createInitialOrg(createInitialOrgBody: CreateInitialOrgBody, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
    } | {
        status: 409;
        data: string;
    }>("/admin/onboard", oazapfts.json({
        ...opts,
        method: "POST",
        body: createInitialOrgBody
    })));
}
/**
 * List api keys associated with the current organization (present in the JWT)
 */
export function listApiKeys(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            api_keys: ApiKeyDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/apikeys", {
        ...opts
    }));
}
/**
 * Create an api key
 */
export function createApiKey(createApiKeyBody: CreateApiKeyBody, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            api_key: CreatedApiKeyDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/apikeys", oazapfts.json({
        ...opts,
        method: "POST",
        body: createApiKeyBody
    })));
}
/**
 * Delete an api key
 */
export function deleteApiKey(apiKeyId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/apikeys/${encodeURIComponent(apiKeyId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * List all users present in the database
 */
export function listUsers({ organizationId, withTfa, withGrants, tenantAccess }: {
    organizationId?: string;
    withTfa?: boolean;
    withGrants?: boolean;
    tenantAccess?: "direct" | "missing";
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            users: UserDto[];
        } | {
            users: {
                user_id: string;
                email: string;
                /** ID of the user's home organization */
                organization_id: string;
                first_name: string;
                last_name: string;
                picture: string;
                /** Role of the user's direct grant on the requested organization, when any */
                organization_grant_role?: string;
            }[];
        };
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/users${QS.query(QS.explode({
        organization_id: organizationId,
        with_tfa: withTfa,
        with_grants: withGrants,
        tenant_access: tenantAccess
    }))}`, {
        ...opts
    }));
}
/**
 * Create a user
 */
export function createUser(createUser: CreateUser, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            user: UserDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/users", oazapfts.json({
        ...opts,
        method: "POST",
        body: createUser
    })));
}
/**
 * Get a user by id
 */
export function getUser(userId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            user: UserDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/users/${encodeURIComponent(userId)}`, {
        ...opts
    }));
}
/**
 * Delete a user by id
 */
export function deleteUser(userId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/users/${encodeURIComponent(userId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Update a user
 */
export function updateUser(userId: string, updateUser: UpdateUser, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            user: UserDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/users/${encodeURIComponent(userId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: updateUser
    })));
}
/**
 * List a user's organization grants
 */
export function listUserGrants(userId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            grants: Items2[];
        };
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/users/${encodeURIComponent(userId)}/grants`, {
        ...opts
    }));
}
/**
 * List active tenants
 */
export function listTenants(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: TenantDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/tenants", {
        ...opts
    }));
}
/**
 * Rename a tenant
 */
export function updateTenant(tenantId: string, body: {
    /** New tenant name. Must not be blank. */
    name: string;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/tenants/${encodeURIComponent(tenantId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body
    })));
}
/**
 * Merge source tenants into a target tenant
 */
export function mergeTenants(tenantId: string, body: {
    /** Tenants to merge into the target. Must not include the target or a nil id.
     */
    source_tenant_ids: string[];
    /** When set, the target tenant is renamed to this value. Must not be blank. */
    name?: string;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 409;
        data: string;
    }>(`/tenants/${encodeURIComponent(tenantId)}/merge`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Get a tenant OIDC configuration
 */
export function getTenantOidcConfiguration(tenantId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: TenantOidcConfiguration;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/tenants/${encodeURIComponent(tenantId)}/oidc-configuration`, {
        ...opts
    }));
}
/**
 * Save a tenant OIDC configuration
 */
export function putTenantOidcConfiguration(tenantId: string, body: {
    issuer: string;
    client_id: string;
    /** Required for a new configuration; omit or pass null to retain the existing secret. */
    client_secret?: string | null;
    /** Defaults to openid, profile and email when omitted or empty. */
    scopes?: string[];
    extra_params?: {
        [key: string]: string;
    } | null;
    email_claim?: string;
    sso_enabled?: boolean;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/tenants/${encodeURIComponent(tenantId)}/oidc-configuration`, oazapfts.json({
        ...opts,
        method: "PUT",
        body
    })));
}
/**
 * Delete a tenant OIDC configuration
 */
export function deleteTenantOidcConfiguration(tenantId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/tenants/${encodeURIComponent(tenantId)}/oidc-configuration`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * List a tenant's OIDC domains
 */
export function listTenantOidcDomains(tenantId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Schema3[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/tenants/${encodeURIComponent(tenantId)}/domains`, {
        ...opts
    }));
}
/**
 * Add a tenant OIDC domain
 */
export function createTenantOidcDomain(tenantId: string, body: {
    domain: string;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: {
            id: string;
            tenant_id: string;
            domain: string;
            verified_at: string;
            created_at: string;
        };
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 409;
        data: string;
    }>(`/tenants/${encodeURIComponent(tenantId)}/domains`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Delete a tenant OIDC domain
 */
export function deleteTenantOidcDomain(tenantId: string, domainId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/tenants/${encodeURIComponent(tenantId)}/domains/${encodeURIComponent(domainId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Grant a user roles on an organization of the tenant
 */
export function replaceOrganizationGrant(tenantId: string, userId: string, body: {
    roles: RoleBinding[];
}, { organizationId }: {
    organizationId?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/tenants/${encodeURIComponent(tenantId)}/users/${encodeURIComponent(userId)}/grants${QS.query(QS.explode({
        "organization-id": organizationId
    }))}`, oazapfts.json({
        ...opts,
        method: "PUT",
        body
    })));
}
/**
 * Revoke a user's grant on an organization of the tenant
 */
export function revokeOrganizationGrant(tenantId: string, userId: string, { organizationId }: {
    organizationId?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/tenants/${encodeURIComponent(tenantId)}/users/${encodeURIComponent(userId)}/grants${QS.query(QS.explode({
        "organization-id": organizationId
    }))}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * List all organizations present in the database
 */
export function listOrganizations(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            organizations: OrganizationDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/organizations", {
        ...opts
    }));
}
/**
 * Create an organization
 */
export function createOrganization(createOrganizationBodyDto: CreateOrganizationBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            organization: OrganizationDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/organizations", oazapfts.json({
        ...opts,
        method: "POST",
        body: createOrganizationBodyDto
    })));
}
/**
 * Get an organization by id
 */
export function getOrganization(organizationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            organization: OrganizationDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/organizations/${encodeURIComponent(organizationId)}`, {
        ...opts
    }));
}
/**
 * Update an organization by id
 */
export function updateOrganization(organizationId: string, updateOrganizationBodyDto: UpdateOrganizationBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            organization: OrganizationDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/organizations/${encodeURIComponent(organizationId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: updateOrganizationBodyDto
    })));
}
/**
 * Delete an organization by id
 */
export function deleteOrganization(organizationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/organizations/${encodeURIComponent(organizationId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Update organization subnets
 */
export function updateOrganizationSubnets(organizationId: string, organizationSubnetsDto: OrganizationSubnetsDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: string[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 422;
        data: object;
    }>(`/organizations/${encodeURIComponent(organizationId)}/subnets`, oazapfts.json({
        ...opts,
        method: "PUT",
        body: organizationSubnetsDto
    })));
}
/**
 * List all users of an organization
 */
export function listOrganizationUsers(organizationId: string, { withTfa }: {
    withTfa?: boolean;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            users: UserDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/organizations/${encodeURIComponent(organizationId)}/users${QS.query(QS.explode({
        with_tfa: withTfa
    }))}`, {
        ...opts
    }));
}
/**
 * List audit events
 */
export function listAuditEvents({ $from, to, userId, apiKeyId, table, entityId, limit, after }: {
    $from?: string;
    to?: string;
    userId?: string;
    apiKeyId?: string;
    table?: string;
    entityId?: string;
    limit?: number;
    after?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            has_next_page: boolean;
            events: AuditEventDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/admin/audit-events${QS.query(QS.explode({
        "from": $from,
        to,
        user_id: userId,
        api_key_id: apiKeyId,
        table,
        entity_id: entityId,
        limit,
        after
    }))}`, {
        ...opts
    }));
}
/**
 * List all inboxes
 */
export function listInboxes({ withCaseCount }: {
    withCaseCount?: boolean;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            inboxes: InboxDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/inboxes${QS.query(QS.explode({
        withCaseCount
    }))}`, {
        ...opts
    }));
}
/**
 * Create an inbox
 */
export function createInbox(createInboxBodyDto: CreateInboxBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            inbox: InboxDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/inboxes", oazapfts.json({
        ...opts,
        method: "POST",
        body: createInboxBodyDto
    })));
}
/**
 * update inboxes sla
 */
export function putInboxesSla(updateInboxesDto: UpdateInboxesDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            inboxes: {
                id?: string;
                sla?: number;
            }[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/inboxes", oazapfts.json({
        ...opts,
        method: "PATCH",
        body: updateInboxesDto
    })));
}
/**
 * Get an inbox metadata by id
 */
export function listInboxesMetadata(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: InboxMetadataDto[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/inboxes/metadata", {
        ...opts
    }));
}
/**
 * Get an inbox by id
 */
export function getInbox(inboxId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            inbox: InboxDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/inboxes/${encodeURIComponent(inboxId)}`, {
        ...opts
    }));
}
/**
 * Update an inbox
 */
export function updateInbox(inboxId: string, body: {
    name: string;
    escalation_inbox_id?: string | null;
    auto_assign_enabled?: boolean;
    case_review_manual?: boolean;
    case_review_on_case_created?: boolean;
    case_review_on_escalate?: boolean;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            inbox: InboxDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/inboxes/${encodeURIComponent(inboxId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body
    })));
}
/**
 * Delete an inbox
 */
export function deleteInbox(inboxId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/inboxes/${encodeURIComponent(inboxId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Get an inbox metadata by id
 */
export function getInboxMetadata(inboxId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: InboxMetadataDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/inboxes/${encodeURIComponent(inboxId)}/metadata`, {
        ...opts
    }));
}
/**
 * List all users of an inbox
 */
export function listInboxUsers(inboxId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            inbox_users: InboxUserDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/inboxes/${encodeURIComponent(inboxId)}/users`, {
        ...opts
    }));
}
/**
 * Add a user to an inbox
 */
export function addInboxUser(inboxId: string, addInboxUserBodyDto: AddInboxUserBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            inbox_user: InboxUserDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/inboxes/${encodeURIComponent(inboxId)}/users`, oazapfts.json({
        ...opts,
        method: "POST",
        body: addInboxUserBodyDto
    })));
}
/**
 * List all inbox users
 */
export function listAllInboxUsers(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            inbox_users: InboxUserDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/inbox_users", {
        ...opts
    }));
}
/**
 * Get an inbox user by id
 */
export function getInboxUser(inboxUserId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            inbox_user: InboxUserDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/inbox_users/${encodeURIComponent(inboxUserId)}`, {
        ...opts
    }));
}
/**
 * Update an inbox user
 */
export function updateInboxUser(inboxUserId: string, body: {
    role?: string;
    auto_assignable?: boolean;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            inbox_user: InboxUserDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/inbox_users/${encodeURIComponent(inboxUserId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body
    })));
}
/**
 * Delete an inbox user
 */
export function deleteInboxUser(inboxUserId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/inbox_users/${encodeURIComponent(inboxUserId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * List all webhooks
 */
export function listWebhooks(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            webhooks: WebhookDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/webhooks", {
        ...opts
    }));
}
/**
 * Create a webhook
 */
export function createWebhook(webhookRegisterBodyDto: WebhookRegisterBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: {
            webhook: WebhookWithSecretDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/webhooks", oazapfts.json({
        ...opts,
        method: "POST",
        body: webhookRegisterBodyDto
    })));
}
/**
 * Get a webhook by id
 */
export function getWebhook(webhookId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            webhook: WebhookWithSecretDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/webhooks/${encodeURIComponent(webhookId)}`, {
        ...opts
    }));
}
/**
 * Update a webhook
 */
export function updateWebhook(webhookId: string, webhookUpdateBodyDto: WebhookUpdateBodyDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            webhook: WebhookDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/webhooks/${encodeURIComponent(webhookId)}`, oazapfts.json({
        ...opts,
        method: "PATCH",
        body: webhookUpdateBodyDto
    })));
}
/**
 * Delete a webhook
 */
export function deleteWebhook(webhookId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/webhooks/${encodeURIComponent(webhookId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Create a webhook secret
 */
export function createWebhookSecret(webhookId: string, body: {
    expire_existing_in_days?: number;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: {
            secret: WebhookSecretDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/webhooks/${encodeURIComponent(webhookId)}/secrets`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Revoke a webhook secret
 */
export function revokeWebhookSecret(webhookId: string, secretId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/webhooks/${encodeURIComponent(webhookId)}/secrets/${encodeURIComponent(secretId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Get a rule snooze by id
 */
export function getRuleSnooze(ruleSnoozeId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            snooze: RuleSnoozeDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/rule-snoozes/${encodeURIComponent(ruleSnoozeId)}`, {
        ...opts
    }));
}
/**
 * List all test runs for a scenario
 */
export function listTestRuns(scenarioId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            scenario_test_runs: TestRunDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/scenario-testrun${QS.query(QS.explode({
        scenario_id: scenarioId
    }))}`, {
        ...opts
    }));
}
/**
 * Create a test run
 */
export function createTestRun(testRunCreateInputDto: TestRunCreateInputDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: {
            scenario_test_run: TestRunDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 422;
        data: object;
    }>("/scenario-testrun", oazapfts.json({
        ...opts,
        method: "POST",
        body: testRunCreateInputDto
    })));
}
/**
 * Get a test run by id
 */
export function getTestRun(testRunId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            scenario_test_run: TestRunDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-testruns/${encodeURIComponent(testRunId)}`, {
        ...opts
    }));
}
/**
 * Cancel a test run by id
 */
export function cancelTestRun(testRunId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            scenario_test_run: TestRunDto;
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-testruns/${encodeURIComponent(testRunId)}/cancel`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Get decisions by score and outcome
 */
export function getDecisionData(testRunId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            decisions: TestRunDecisionDataDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-testruns/${encodeURIComponent(testRunId)}/decision_data_by_score`, {
        ...opts
    }));
}
/**
 * Get rules execution distribution by status (hit, no hit, etxc)
 */
export function getRuleData(testRunId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            rules: TestRunRuleExecutionDataDto[];
        };
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scenario-testruns/${encodeURIComponent(testRunId)}/data_by_rule_execution`, {
        ...opts
    }));
}
/**
 * List workflows for a scenario
 */
export function listWorkflows(scenarioId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: (WorkflowRuleDto & {
            conditions: WorkflowConditionDto[];
            actions: WorkflowActionDto[];
        })[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/workflows/${encodeURIComponent(scenarioId)}`, {
        ...opts
    }));
}
/**
 * Reorder workflow rules for a scenario
 */
export function reorderWorkflows(scenarioId: string, body?: string[], opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/workflows/${encodeURIComponent(scenarioId)}/reorder`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Create a workflow rule
 */
export function createWorkflowRule(createWorkflowRuleDto?: CreateWorkflowRuleDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: WorkflowRuleDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/workflows/rule", oazapfts.json({
        ...opts,
        method: "POST",
        body: createWorkflowRuleDto
    })));
}
/**
 * Get a workflow rule
 */
export function getWorkflowRule(ruleId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: WorkflowRuleDetailDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/workflows/rule/${encodeURIComponent(ruleId)}`, {
        ...opts
    }));
}
/**
 * Update a workflow rule
 */
export function updateWorkflowRule(ruleId: string, body?: {
    name: string;
    fallthrough: boolean;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: WorkflowRuleDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/workflows/rule/${encodeURIComponent(ruleId)}`, oazapfts.json({
        ...opts,
        method: "PUT",
        body
    })));
}
/**
 * Delete a workflow rule
 */
export function deleteWorkflowRule(ruleId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/workflows/rule/${encodeURIComponent(ruleId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Create a workflow condition
 */
export function createWorkflowCondition(ruleId: string, workflowConditionDetailDto?: WorkflowConditionDetailDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: WorkflowConditionDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/workflows/rule/${encodeURIComponent(ruleId)}/condition`, oazapfts.json({
        ...opts,
        method: "POST",
        body: workflowConditionDetailDto
    })));
}
/**
 * Update a workflow condition
 */
export function updateWorkflowCondition(ruleId: string, conditionId: string, workflowConditionDetailDto?: WorkflowConditionDetailDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: WorkflowConditionDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/workflows/rule/${encodeURIComponent(ruleId)}/condition/${encodeURIComponent(conditionId)}`, oazapfts.json({
        ...opts,
        method: "PUT",
        body: workflowConditionDetailDto
    })));
}
/**
 * Delete a workflow condition
 */
export function deleteWorkflowCondition(ruleId: string, conditionId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/workflows/rule/${encodeURIComponent(ruleId)}/condition/${encodeURIComponent(conditionId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Create a workflow action
 */
export function createWorkflowAction(ruleId: string, workflowActionDetailDto?: WorkflowActionDetailDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: WorkflowActionDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/workflows/rule/${encodeURIComponent(ruleId)}/action`, oazapfts.json({
        ...opts,
        method: "POST",
        body: workflowActionDetailDto
    })));
}
/**
 * Update a workflow action
 */
export function updateWorkflowAction(ruleId: string, actionId: string, workflowActionDetailDto?: WorkflowActionDetailDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: WorkflowActionDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/workflows/rule/${encodeURIComponent(ruleId)}/action/${encodeURIComponent(actionId)}`, oazapfts.json({
        ...opts,
        method: "PUT",
        body: workflowActionDetailDto
    })));
}
/**
 * Delete a workflow action
 */
export function deleteWorkflowAction(ruleId: string, actionId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/workflows/rule/${encodeURIComponent(ruleId)}/action/${encodeURIComponent(actionId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Get the current unavailability
 */
export function getUnavailability(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: PersonalSettingsUnavailableDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
    }>("/settings/me/unavailable", {
        ...opts
    }));
}
/**
 * Set a user as unavailable until a date
 */
export function setUnavailability(personalSettingsUnavailableDto: PersonalSettingsUnavailableDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/settings/me/unavailable", oazapfts.json({
        ...opts,
        method: "POST",
        body: personalSettingsUnavailableDto
    })));
}
/**
 * Cancel the current or planned unavailability
 */
export function cancelUnavailability(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/settings/me/unavailable", {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Get the current AI settings
 */
export function getAiSettings(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: AiSettingsDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/settings/ai", {
        ...opts
    }));
}
/**
 * Upsert AI settings for an organization
 */
export function upsertAiSettings(upsertAiSettingsDto: UpsertAiSettingsDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: AiSettingsDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/settings/ai", oazapfts.json({
        ...opts,
        method: "PUT",
        body: upsertAiSettingsDto
    })));
}
/**
 * Get decision outcomes per day
 */
export function getDecisionOutcomesPerDay(analyticsQueryDto: AnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: DecisionOutcomesPerDayResponseDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/analytics/query/decision_outcomes_per_day", oazapfts.json({
        ...opts,
        method: "POST",
        body: analyticsQueryDto
    })));
}
/**
 * Get rule hit table
 */
export function getRuleHitTable(analyticsQueryDto: AnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: RuleHitTableResponseDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/analytics/query/rule_hit_table", oazapfts.json({
        ...opts,
        method: "POST",
        body: analyticsQueryDto
    })));
}
/**
 * Get screening hits
 */
export function getScreeningHits(analyticsQueryDto: AnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScreeningHitTableResponseDto[];
    }>("/analytics/query/screening_hits", oazapfts.json({
        ...opts,
        method: "POST",
        body: analyticsQueryDto
    })));
}
/**
 * Get decisions score distribution
 */
export function getDecisionsScoreDistribution(analyticsQueryDto: AnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: DecisionsScoreDistributionResponseDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/analytics/query/decisions_score_distribution", oazapfts.json({
        ...opts,
        method: "POST",
        body: analyticsQueryDto
    })));
}
/**
 * Get rule vs decision outcome
 */
export function getRuleVsDecisionOutcome(analyticsQueryDto: AnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: RuleVsDecisionOutcomeResponseDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/analytics/query/rule_vs_decision_outcome", oazapfts.json({
        ...opts,
        method: "POST",
        body: analyticsQueryDto
    })));
}
/**
 * Get case status by date
 */
export function getCaseStatusByDate(caseAnalyticsQueryDto: CaseAnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CaseStatusByDateResponseDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/analytics/cases/case_status_by_date", oazapfts.json({
        ...opts,
        method: "POST",
        body: caseAnalyticsQueryDto
    })));
}
/**
 * Get case status by inbox
 */
export function getCaseStatusByInbox(caseAnalyticsQueryDto: CaseAnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CaseStatusByInboxResponseDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/analytics/cases/case_status_by_inbox", oazapfts.json({
        ...opts,
        method: "POST",
        body: caseAnalyticsQueryDto
    })));
}
/**
 * Get SAR completed count
 */
export function getCasesAnalyticsSarCompleted(caseAnalyticsQueryDto: CaseAnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarCompletedResponseDto;
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/analytics/cases/sar_completed", oazapfts.json({
        ...opts,
        method: "POST",
        body: caseAnalyticsQueryDto
    })));
}
/**
 * Get SAR delay metrics by time bucket
 */
export function getCasesAnalyticsSarDelay(caseAnalyticsQueryDto: CaseAnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDelayResponseDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/analytics/cases/sar_delay", oazapfts.json({
        ...opts,
        method: "POST",
        body: caseAnalyticsQueryDto
    })));
}
/**
 * Get SAR delay distribution
 */
export function getCasesAnalyticsSarDelayDistribution(caseAnalyticsQueryDto: CaseAnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: SarDelayDistributionResponseDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/analytics/cases/sar_delay_distribution", oazapfts.json({
        ...opts,
        method: "POST",
        body: caseAnalyticsQueryDto
    })));
}
/**
 * Get cases created by time bucket
 */
export function getCasesAnalyticsCasesCreated(caseAnalyticsQueryDto: CaseAnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CasesCreatedResponseDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/analytics/cases/cases_created", oazapfts.json({
        ...opts,
        method: "POST",
        body: caseAnalyticsQueryDto
    })));
}
/**
 * Get false positive rate by time bucket
 */
export function getCasesAnalyticsFalsePositiveRate(caseAnalyticsQueryDto: CaseAnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CasesFalsePositiveRateResponseDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/analytics/cases/cases_false_positive_rate", oazapfts.json({
        ...opts,
        method: "POST",
        body: caseAnalyticsQueryDto
    })));
}
/**
 * Get case duration metrics by time bucket
 */
export function getCasesAnalyticsCasesDuration(caseAnalyticsQueryDto: CaseAnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CasesDurationResponseDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/analytics/cases/cases_duration", oazapfts.json({
        ...opts,
        method: "POST",
        body: caseAnalyticsQueryDto
    })));
}
/**
 * Get open cases by age bracket
 */
export function getCasesAnalyticsOpenCasesByAge(caseAnalyticsQueryDto: CaseAnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: OpenCasesByAgeResponseDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/analytics/cases/open_cases_by_age", oazapfts.json({
        ...opts,
        method: "POST",
        body: caseAnalyticsQueryDto
    })));
}
/**
 * Get case SLA status by date
 */
export function getCaseSlaStatusByDate(caseAnalyticsQueryDto: CaseAnalyticsQueryDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: CaseSlaStatusByDateResponseDto[];
    } | {
        status: 400;
        data: string;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/analytics/cases/case_sla_status_by_date", oazapfts.json({
        ...opts,
        method: "POST",
        body: caseAnalyticsQueryDto
    })));
}
/**
 * Get available filters
 */
export function getAvailableFilters(availableFiltersRequestDto: AvailableFiltersRequestDto, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: AvailableFiltersResponseDto;
    }>("/analytics/available-filters", oazapfts.json({
        ...opts,
        method: "POST",
        body: availableFiltersRequestDto
    })));
}
/**
 * Get scoring global settings
 */
export function getScoringSettings(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScoringSettings;
    } | {
        status: 401;
        data: string;
    } | {
        status: 404;
        data: string;
    }>("/scoring/settings", {
        ...opts
    }));
}
/**
 * Update scoring global settings
 */
export function updateScoringSettings(updateScoringSettings?: UpdateScoringSettings, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScoringSettings;
    }>("/scoring/settings", oazapfts.json({
        ...opts,
        method: "POST",
        body: updateScoringSettings
    })));
}
/**
 * List all configured rulesets
 */
export function listScoringRulesets(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScoringRuleset[];
    } | {
        status: 401;
        data: string;
    }>("/scoring/rulesets", {
        ...opts
    }));
}
/**
 * Get a ruleset definition
 */
export function getScoringRuleset(recordType: string, { version }: {
    version?: string | number;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScoringRulesetWithRules;
    } | {
        status: 401;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scoring/rulesets/${encodeURIComponent(recordType)}${QS.query(QS.explode({
        version
    }))}`, {
        ...opts
    }));
}
/**
 * Create or update a scoring ruleset draft
 */
export function updateScoringRuleset(recordType: string, recordId: string, updateScoringRuleset?: UpdateScoringRuleset, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScoringRulesetWithRules;
    }>(`/scoring/rulesets/${encodeURIComponent(recordType)}`, oazapfts.json({
        ...opts,
        method: "POST",
        body: updateScoringRuleset
    })));
}
/**
 * List a ruleset versions
 */
export function listScoringRulesetVersions(recordType: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScoringRuleset[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scoring/rulesets/${encodeURIComponent(recordType)}/versions`, {
        ...opts
    }));
}
/**
 * Get a ruleset preparation status
 */
export function getScoringRulesetPreparationStatus(recordType: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScenarioPublicationStatusDto;
    } | {
        status: 401;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scoring/rulesets/${encodeURIComponent(recordType)}/prepare`, {
        ...opts
    }));
}
/**
 * Trigger the preparation of a draft
 */
export function prepareScoringDraft(recordType: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scoring/rulesets/${encodeURIComponent(recordType)}/prepare`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Commit a prepared draft
 */
export function commitScoringRuleset(recordType: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScoringRuleset;
    } | {
        status: 401;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 422;
    }>(`/scoring/rulesets/${encodeURIComponent(recordType)}/commit`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Start a backtest of a ruleset draft
 */
export function startScoringDryRun(recordType: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 202;
        data: ScoringDryRun;
    } | {
        status: 401;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 422;
    }>(`/scoring/rulesets/${encodeURIComponent(recordType)}/dry-run`, {
        ...opts,
        method: "POST"
    }));
}
/**
 * Start a backtest of a ruleset draft
 */
export function getScoringDryRun(recordType: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScoringDryRun;
    } | {
        status: 401;
        data: string;
    } | {
        status: 404;
        data: string;
    } | {
        status: 422;
    }>(`/scoring/rulesets/${encodeURIComponent(recordType)}/dry-run`, {
        ...opts
    }));
}
/**
 * Get an entity's latest score
 */
export function getScoreLatest(recordType: string, recordId: string, { includeEvaluation }: {
    includeEvaluation?: boolean;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScoringScore;
    } | {
        status: 401;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scoring/risk-levels/${encodeURIComponent(recordType)}/${encodeURIComponent(recordId)}${QS.query(QS.explode({
        include_evaluation: includeEvaluation
    }))}`, {
        ...opts
    }));
}
/**
 * Override an entity's score
 */
export function overrideScoringScore(recordType: string, recordId: string, body?: {
    risk_level: number;
    stale_at?: string;
}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScoringScore;
    }>(`/scoring/risk-levels/${encodeURIComponent(recordType)}/${encodeURIComponent(recordId)}`, oazapfts.json({
        ...opts,
        method: "POST",
        body
    })));
}
/**
 * Get an entity's score history
 */
export function getScoreHistory(recordType: string, recordId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: ScoringScore[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scoring/risk-levels/${encodeURIComponent(recordType)}/${encodeURIComponent(recordId)}/history`, {
        ...opts
    }));
}
/**
 * Get an entity's score distribution
 */
export function getScoreDistribution(recordType: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: {
            risk_level: number;
            count: number;
        }[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 404;
        data: string;
    }>(`/scoring/distribution/${encodeURIComponent(recordType)}`, {
        ...opts
    }));
}
/**
 * List same-field relations configurations
 */
export function listGraphRelations(opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: GraphRelation[];
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/graph/relations", {
        ...opts
    }));
}
/**
 * Create a same-field relation configuration
 */
export function createGraphRelation(createGraphRelation: CreateGraphRelation, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 201;
        data: GraphRelation;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>("/graph/relations", oazapfts.json({
        ...opts,
        method: "POST",
        body: createGraphRelation
    })));
}
/**
 * Delete a same-field relation configuration
 */
export function deleteGraphRelation(relationId: string, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 204;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/graph/relations/${encodeURIComponent(relationId)}`, {
        ...opts,
        method: "DELETE"
    }));
}
/**
 * Generate the relationship graph from a starting record
 */
export function generateRelationshipGraph(recordType: string, recordId: string, { types, degrees, skipSameFieldRelations, sameFieldRelations }: {
    types?: string;
    degrees?: number;
    skipSameFieldRelations?: boolean;
    sameFieldRelations?: string;
} = {}, opts?: Oazapfts.RequestOpts) {
    return oazapfts.ok(oazapfts.fetchJson<{
        status: 200;
        data: Graph;
    } | {
        status: 401;
        data: string;
    } | {
        status: 403;
        data: string;
    }>(`/graph/${encodeURIComponent(recordType)}/${encodeURIComponent(recordId)}${QS.query(QS.explode({
        types,
        degrees,
        skip_same_field_relations: skipSameFieldRelations,
        same_field_relations: sameFieldRelations
    }))}`, {
        ...opts
    }));
}
