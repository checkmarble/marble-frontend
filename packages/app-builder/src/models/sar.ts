import { type DataModel } from '@app-builder/models/data-model';
import { exhaustiveUnionList } from '@app-builder/utils/types';
import {
  type SarAcknowledgmentDto,
  type SarCandidateDto,
  type SarCitationDto,
  type SarDeclarationActionDto,
  type SarDeclarationDto,
  type SarDeclarationStatusDto,
  type SarDeclarationSummaryDto,
  type SarDocumentDto,
  type SarErrorDto,
  type SarExportDto,
  type SarExportSnapshotDto,
  type SarFormatDto,
  type SarFormatSettingsDto,
  type SarGenerationStateDto,
  type SarIssueDto,
  type SarJobDto,
  type SarNavigateResponseDto,
  type SarQuestionDto,
  type SarReachedFromDto,
  type SarSelectedObjectDto,
  type SarStructuredContextDto,
  type SarStructuredContextProposalDto,
  type SarStructuredContextSectionDto,
  type SarStructuredContextSectionKeyDto,
  type SarSuggestionDto,
  type SarTodoDto,
  type SarValueAlternativeDto,
  type SarValueDto,
  type SarXsdCheckDto,
} from 'marble-api';
import { type DataModelObjectValue } from './data-model';
import {
  adaptSarExportArtifact,
  adaptSarExportDocument,
  type SarExportArtifact,
  type SarExportDocument,
} from './sar-documents';

export type SarObjectData = Record<string, DataModelObjectValue>;

type SarFormatStatus = SarFormatDto['status'];

export type SarFormat = {
  key: string;
  family: string;
  country: string;
  version: string;
  status: SarFormatStatus;
};

export function adaptSarFormat(dto: SarFormatDto): SarFormat {
  return { key: dto.format_key, family: dto.family, country: dto.country, version: dto.version, status: dto.status };
}

export function sarFormatFamily(formatKey: string): string {
  return formatKey.split(':')[0] ?? formatKey;
}

type SarIssueSeverity = SarIssueDto['severity'];
export const sarIssueSeverities = exhaustiveUnionList<SarIssueSeverity>()(['blocking', 'warning']);

export type SarIssue = {
  path: string;
  code: string;
  message: string;
  severity: SarIssueSeverity;
  params: Record<string, string>;
  /** A Warning the analyst ignored, kept apart from Question dismissal. Never set on a Blocking issue. */
  ignored?: boolean;
};

function adaptSarIssue(dto: SarIssueDto): SarIssue {
  return {
    path: dto.path,
    code: dto.code,
    message: dto.message,
    severity: dto.severity,
    params: dto.params ?? {},
    ignored: dto.severity === 'warning' && dto.ignored === true,
  };
}

/** What a Question, a suggestion or a chat reply relies on: an Input, an alert, a document, a rule or a note. */
export type SarCitation = {
  kind: SarCitationDto['kind'];
  label: string;
  object: SarObjectRef | null;
  reference: string | null;
};

export function adaptSarCitation(dto: SarCitationDto): SarCitation {
  return {
    kind: dto.kind,
    label: dto.label,
    object: dto.table && dto.object_id ? { table: dto.table, objectId: dto.object_id } : null,
    reference: dto.reference || null,
  };
}

export type SarFormatParameters = {
  values: Record<string, string>;
  issues: SarIssue[];
  missing: string[];
  invalid: string[];
  complete: boolean;
};

export function adaptSarFormatParameters(dto: SarFormatSettingsDto): SarFormatParameters {
  return {
    values: dto.values,
    issues: dto.issues.map(adaptSarIssue),
    missing: dto.missing,
    invalid: dto.invalid,
    complete: dto.complete,
  };
}

type SarValueOrigin = SarValueDto['origin'];
type SarConfidence = NonNullable<SarValueDto['confidence']>;

export type SarObjectRef = { table: string; objectId: string };

type SarSource = SarObjectRef & { field: string; rawValue: string };

export type SarValue = {
  value: string;
  origin: SarValueOrigin;
  sources: SarSource[];
  justification: string | null;
  confidence: SarConfidence | null;
  reviewed: boolean;
  humanValue: boolean;
  cleared: boolean;
  computation: { name: string; inputs: string[] } | null;
  /** Ranked runner-up values, best first, each with a categorical confidence. Empty unless the backend sends them. */
  alternatives?: SarValueAlternative[];
};

type SarValueAlternative = {
  value: string;
  label: string | null;
  confidence: SarValueAlternativeDto['confidence'];
};

function adaptSarValue(dto: SarValueDto): SarValue {
  return {
    value: dto.value,
    origin: dto.origin,
    sources: (dto.sources ?? []).map((s) => ({
      table: s.table,
      objectId: s.object_id,
      field: s.field,
      rawValue: s.raw_value,
    })),
    justification: dto.justification || null,
    confidence: dto.confidence ?? null,
    reviewed: dto.reviewed,
    humanValue: dto.human_value ?? (dto.origin === 'manual' || dto.reviewed),
    cleared: dto.cleared,
    computation: dto.computation ?? null,
    alternatives: (dto.alternatives ?? []).map((alternative) => ({
      value: alternative.value,
      label: alternative.label?.trim() || null,
      confidence: alternative.confidence,
    })),
  };
}

type SarTodoKind = SarTodoDto['kind'];
type SarTodoSeverity = SarTodoDto['severity'];

export type SarTodo = {
  kind: SarTodoKind;
  severity: SarTodoSeverity;
  code: string | null;
  paths: string[];
  message: string;
  params: Record<string, string>;
  questionId: string | null;
};

function adaptSarTodo(dto: SarTodoDto): SarTodo {
  return {
    kind: dto.kind,
    severity: dto.severity,
    code: dto.code || null,
    paths: dto.paths ?? [],
    message: dto.message,
    params: dto.params ?? {},
    questionId: dto.ref_id ?? null,
  };
}

/** A Case Agent Question or Re-check finding; the analyst picks an option, types an answer, or dismisses it. */
export type SarQuestion = {
  id: string;
  kind: SarQuestionDto['kind'];
  status: SarQuestionDto['status'];
  blocking: boolean;
  severity: NonNullable<SarQuestionDto['severity']> | null;
  paths: string[];
  text: string;
  options: { label: string; fills?: { path: string; value: string }[]; clear?: string[]; removeItem?: string }[];
  reason?: string | null;
  objects?: SarObjectRef[];
  sources?: SarCitation[];
};

export function adaptSarQuestion(dto: SarQuestionDto): SarQuestion {
  return {
    id: dto.id,
    kind: dto.kind,
    status: dto.status,
    blocking: dto.severity === 'blocking',
    severity: dto.severity ?? null,
    paths: dto.paths ?? [],
    text: dto.text,
    options: (dto.options ?? []).map((option) => ({
      label: option.label,
      fills: option.fills ?? [],
      clear: option.clear ?? [],
      removeItem: option.remove_item,
    })),
    reason: dto.reason?.trim() || null,
    objects: (dto.objects ?? []).map((object) => ({ table: object.table, objectId: object.object_id })),
    sources: (dto.sources ?? []).map(adaptSarCitation),
  };
}

/** The check of an export's file against the format's XSD. Null when the backend gave no result: never "passed". */
export type SarXsdCheck = {
  status: SarXsdCheckDto['status'];
  errors: { message: string; line: number | null; path: string | null }[];
};

export type SarExport = {
  id: string;
  sarId: string;
  version: number;
  createdAt: string;
  xsdCheck: SarXsdCheck | null;
  documents: SarExportDocument[];
  artifacts: SarExportArtifact[];
};

export function adaptSarExport(dto: SarExportDto): SarExport {
  return {
    id: dto.id,
    sarId: dto.declaration_id,
    version: dto.declaration_version,
    createdAt: dto.created_at,
    xsdCheck: dto.xsd_check
      ? {
          status: dto.xsd_check.status,
          errors: (dto.xsd_check.errors ?? []).map((error) => ({
            message: error.message,
            line: error.line ?? null,
            path: error.path || null,
          })),
        }
      : null,
    documents: (dto.documents ?? []).map(adaptSarExportDocument),
    artifacts: (dto.artifacts ?? []).map(adaptSarExportArtifact),
  };
}

type SarJobStatus = SarJobDto['status'];

/** Pending is current, Filed and Cancelled are history. */
export type SarStatus = SarDeclarationStatusDto;

type SarAction = SarDeclarationActionDto;
const SAR_ACTIONS = exhaustiveUnionList<SarAction>()(['file', 'cancel', 'draft_complement']);

export const SAR_ACKNOWLEDGMENT_MAX_BYTES = 20 * 1024 * 1024;

export type SarAcknowledgment = { id: string; fileName: string; size: number | null; createdAt: string };

export function adaptSarAcknowledgment(dto: SarAcknowledgmentDto): SarAcknowledgment {
  return { id: dto.id, fileName: dto.file_name, size: dto.size ?? null, createdAt: dto.created_at };
}

type SarFiling = {
  exportId: string;
  receiptReference: string;
  filedAt: string;
  acknowledgment: SarAcknowledgment | null;
  documents: SarExportDocument[];
  /** Each is set only when the backend recorded it: the frontend never assumes a timeline event, download or reminder. */
  caseEventId?: string | null;
  packageDownloadedAt?: string | null;
  reminderAt?: string | null;
};

export type SarStructuredContextSectionKey = SarStructuredContextSectionKeyDto;
export const SAR_STRUCTURED_CONTEXT_SECTIONS = exhaustiveUnionList<SarStructuredContextSectionKey>()([
  'analysis',
  'actions',
]);

export type SarStructuredContextSection = {
  text: string;
  draftText: string | null;
  origin: SarStructuredContextSectionDto['origin'];
  reviewed: boolean;
  humanValue: boolean;
  maxLength: number | null;
  updatedAt: string | null;
};

type SarStructuredContext = {
  analysis: SarStructuredContextSection;
  /** Null when the format has no Actions section. */
  actions: SarStructuredContextSection | null;
  composedMaxLength: number | null;
  composedLength: number | null;
  rewriteSupported: boolean;
};

export type SarStructuredContextProposal = {
  section: SarStructuredContextSectionKey;
  proposedText: string;
  rationale: string | null;
};

function adaptSarStructuredContextSection(dto: SarStructuredContextSectionDto): SarStructuredContextSection {
  return {
    text: dto.text,
    draftText: dto.draft_text ?? null,
    origin: dto.origin,
    reviewed: dto.reviewed,
    humanValue: dto.human_value ?? (dto.origin === 'manual' || dto.reviewed),
    maxLength: dto.max_length ?? null,
    updatedAt: dto.updated_at ?? null,
  };
}

export function adaptSarStructuredContext(dto: SarStructuredContextDto): SarStructuredContext {
  return {
    analysis: adaptSarStructuredContextSection(dto.analysis),
    actions: dto.actions ? adaptSarStructuredContextSection(dto.actions) : null,
    composedMaxLength: dto.composed_max_length ?? null,
    composedLength: dto.composed_length ?? null,
    rewriteSupported: dto.rewrite_supported ?? false,
  };
}

export function adaptSarStructuredContextProposal(dto: SarStructuredContextProposalDto): SarStructuredContextProposal {
  return {
    section: dto.section,
    proposedText: dto.proposed_text,
    rationale: dto.rationale?.trim() || null,
  };
}

export type SarGeneration = { status: SarJobStatus; jobId: string; error: string | null };

export type Sar = {
  id: string;
  caseId: string;
  formatKey: string;
  version: number;
  exportsCount: number;
  lastExportAt: string | null;
  activeJobId: string | null;
  selectionFrozen?: boolean;
  contextTruncated?: boolean;
  generation: SarGeneration | null;
  prefill: SarGeneration | null;
  analysisGeneration: SarGeneration | null;
  values: Record<string, SarValue>;
  items: Record<string, string[]>;
  itemSources: Record<string, SarObjectRef[]>;
  issues: SarIssue[];
  todos: SarTodo[];
  /** Null while the backend returns no state: the SAR then behaves as Pending. */
  status: SarStatus | null;
  allowedActions: SarAction[] | null;
  filing: SarFiling | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  structuredContext: SarStructuredContext;
  linkedDocumentsCount: number | null;
  complementOfId: string | null;
  complementOfReceiptReference: string | null;
};

type SarDocument = Pick<Sar, 'values' | 'items' | 'itemSources'>;

function adaptSarDocument(dto: SarDocumentDto): SarDocument {
  return {
    values: Object.fromEntries(Object.entries(dto.values).map(([path, v]) => [path, adaptSarValue(v)])),
    items: dto.items,
    itemSources: Object.fromEntries(
      Object.entries(dto.item_sources).map(([path, refs]) => [
        path,
        refs.map((r) => ({ table: r.table, objectId: r.object_id })),
      ]),
    ),
  };
}

/** The document saved with an export: what the regulator's file holds, whatever the Draft became since. */
export type SarExportSnapshot = SarDocument & { exportId: string; version: number; formatKey: string };

export function adaptSarExportSnapshot(dto: SarExportSnapshotDto): SarExportSnapshot {
  return {
    exportId: dto.export_id,
    version: dto.declaration_version,
    formatKey: dto.format_key,
    ...adaptSarDocument(dto.document),
  };
}

function adaptSarGeneration(dto: SarGenerationStateDto | null | undefined): SarGeneration | null {
  return dto ? { status: dto.status, jobId: dto.job_id, error: dto.error } : null;
}

export function adaptSar(dto: SarDeclarationDto): Sar {
  return {
    id: dto.id,
    caseId: dto.case_id,
    formatKey: dto.format_key,
    version: dto.version,
    exportsCount: dto.exports_count,
    lastExportAt: dto.last_export_at,
    activeJobId: dto.active_job_id,
    selectionFrozen: dto.selection_frozen,
    contextTruncated: dto.context_truncated,
    generation: adaptSarGeneration(dto.generation),
    prefill: adaptSarGeneration(dto.prefill),
    analysisGeneration: adaptSarGeneration(dto.analysis_generation),
    ...adaptSarDocument(dto.document),
    issues: (dto.issues ?? []).map(adaptSarIssue),
    todos: (dto.todo ?? []).map(adaptSarTodo),
    status: dto.status ?? null,
    allowedActions: dto.allowed_actions ? SAR_ACTIONS.filter((action) => dto.allowed_actions?.includes(action)) : null,
    filing: dto.filing
      ? {
          exportId: dto.filing.export_id,
          receiptReference: dto.filing.receipt_reference,
          filedAt: dto.filing.filed_at,
          acknowledgment: dto.filing.acknowledgment ? adaptSarAcknowledgment(dto.filing.acknowledgment) : null,
          documents: (dto.filing.documents ?? []).map(adaptSarExportDocument),
          caseEventId: dto.filing.case_event_id ?? null,
          packageDownloadedAt: dto.filing.package_downloaded_at ?? null,
          reminderAt: dto.filing.reminder_at ?? null,
        }
      : null,
    cancelledAt: dto.cancelled_at ?? null,
    cancelReason: dto.cancel_reason ?? null,
    structuredContext: adaptSarStructuredContext(dto.structured_context),
    linkedDocumentsCount: dto.linked_documents_count ?? null,
    complementOfId: dto.complement_of ?? null,
    complementOfReceiptReference: dto.complement_of_receipt_reference ?? null,
  };
}

export function isSarLocked(sar: Pick<Sar, 'status'>): boolean {
  return sar.status !== null && sar.status !== 'pending';
}

/** The backend decides who may do what: an action is offered only when `allowed_actions` lists it. */
export function isSarActionAllowed(sar: Pick<Sar, 'allowedActions'>, action: SarAction): boolean {
  return sar.allowedActions?.includes(action) ?? false;
}

/** The SAR cache only moves forward: a response older than the SAR on screen never replaces it. */
export function newestSar(cached: Sar | undefined, incoming: Sar): Sar {
  return cached && cached.id === incoming.id && cached.version > incoming.version ? cached : incoming;
}

export type SarSummary = {
  id: string;
  caseId: string;
  formatKey: string;
  version: number;
  createdAt: string;
  status: SarStatus | null;
  filedAt: string | null;
  receiptReference: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  complementOfId: string | null;
  complementOfReceiptReference: string | null;
};

export function adaptSarSummary(dto: SarDeclarationSummaryDto): SarSummary {
  return {
    id: dto.id,
    caseId: dto.case_id,
    formatKey: dto.format_key,
    version: dto.version,
    createdAt: dto.created_at,
    status: dto.status ?? null,
    filedAt: dto.filed_at ?? null,
    receiptReference: dto.receipt_reference ?? null,
    cancelledAt: dto.cancelled_at ?? null,
    cancelReason: dto.cancel_reason ?? null,
    complementOfId: dto.complement_of ?? null,
    complementOfReceiptReference: dto.complement_of_receipt_reference ?? null,
  };
}

export function sarComplementReceiptReference(
  item: Pick<SarSummary, 'complementOfId' | 'complementOfReceiptReference'>,
  summaries: readonly Pick<SarSummary, 'id' | 'receiptReference'>[],
): string | null {
  if (item.complementOfReceiptReference) return item.complementOfReceiptReference;
  if (!item.complementOfId) return null;
  return summaries.find((s) => s.id === item.complementOfId)?.receiptReference ?? null;
}

/** Not a string compare: offsets vary, and Go trims trailing zeros, so `09:00:00.5Z` sorts before `09:00:00Z`. */
export function byCreatedAtDesc(a: { createdAt: string }, b: { createdAt: string }): number {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt);
}

function newestCreated(summaries: SarSummary[]): SarSummary | null {
  return summaries.reduce<SarSummary | null>(
    (latest, s) => (latest === null || byCreatedAtDesc(s, latest) < 0 ? s : latest),
    null,
  );
}

type CaseSars = { current: SarSummary | null; history: SarSummary[] };

/** With states on, only a Pending SAR is current; without them, the newest SAR, as before states. */
export function caseSars(summaries: SarSummary[], { lifecycle }: { lifecycle: boolean }): CaseSars {
  if (!lifecycle) return { current: newestCreated(summaries), history: [] };
  const current = newestCreated(summaries.filter((s) => !isSarLocked(s)));
  const history = summaries.filter((s) => s.status === 'filed' || s.status === 'cancelled').sort(byCreatedAtDesc);
  return { current, history };
}

/** Why an export cannot be filed. An export whose XSD check is missing is not blocked, but never shown as passed. */
export type SarFilingBlocker = 'no_export' | 'outdated' | 'not_latest' | 'xsd_failed' | 'documents_outdated';

export function sarFilingBlockers({
  sar,
  selected,
  latest,
  documentsInvalidated = false,
}: {
  sar: Pick<Sar, 'version'>;
  selected: SarExport | null;
  latest: SarExport | null;
  documentsInvalidated?: boolean;
}): SarFilingBlocker[] {
  if (!selected) return ['no_export'];
  const blockers: SarFilingBlocker[] = [];
  if (selected.version !== sar.version) blockers.push('outdated');
  if (latest && selected.id !== latest.id) blockers.push('not_latest');
  if (selected.xsdCheck?.status === 'failed') blockers.push('xsd_failed');
  if (documentsInvalidated && !blockers.includes('outdated')) blockers.push('documents_outdated');
  return blockers;
}

export function isSarSelectionFrozen(sar: Sar): boolean {
  return (
    isSarLocked(sar) ||
    sar.activeJobId !== null ||
    isSarGenerating(sar) ||
    (sar.prefill !== null && isSarJobRunning(sar.prefill.status)) ||
    (sar.selectionFrozen ?? sar.generation !== null)
  );
}

export function isSarJobRunning(status: SarJobStatus): boolean {
  return status === 'pending' || status === 'running';
}

export function isSarGenerating(sar: Sar): boolean {
  return sar.generation !== null && isSarJobRunning(sar.generation.status);
}

export const SAR_SELECTION_CHANGE_MAX = 200;

export type SarReachedFrom = { table: string; objectId: string; link: string };

function adaptSarReachedFrom(dto: SarReachedFromDto | null | undefined): SarReachedFrom | null {
  return dto ? { table: dto.table, objectId: dto.object_id, link: dto.link } : null;
}

type SarLink = { name: string; kind: 'to_single' | 'to_many'; targetTable: string };

export type SarCandidateReason = SarCandidateDto['reason'];

export type SarCandidate = SarObjectRef & {
  reason: SarCandidateReason;
  data: SarObjectData;
  links: SarLink[];
  selected: boolean;
  autoAdded: boolean;
  reachedFrom: SarReachedFrom | null;
  /** Set when the pre-fill suggested the object: why, and whether the analyst included or excluded it. */
  suggestion?: SarSuggestion | null;
};

export type SarSuggestion = { state: SarSuggestionDto['state']; reason: string; sources: SarCitation[] };

export function adaptSarCandidate(dto: SarCandidateDto): SarCandidate {
  return {
    table: dto.table,
    objectId: dto.object_id,
    reason: dto.reason,
    data: dto.data ?? {},
    links: (dto.links ?? []).map((l) => ({ name: l.name, kind: l.kind, targetTable: l.target_table })),
    selected: dto.selected,
    autoAdded: dto.auto_added,
    reachedFrom: adaptSarReachedFrom(dto.reached_from),
    suggestion: dto.suggestion
      ? {
          state: dto.suggestion.state,
          reason: dto.suggestion.reason,
          sources: (dto.suggestion.sources ?? []).map(adaptSarCitation),
        }
      : null,
  };
}

export type SarNavigatePage = { objects: SarCandidate[]; nextCursor: string | null };

export function adaptSarNavigatePage(dto: SarNavigateResponseDto): SarNavigatePage {
  return { objects: (dto.objects ?? []).map(adaptSarCandidate), nextCursor: dto.next_cursor };
}

export type SarSelectedObject = SarObjectRef & {
  snapshot: SarObjectData;
  origin: SarSelectedObjectDto['origin'];
  reachedFrom: SarReachedFrom | null;
  autoAdded: boolean;
};

export function adaptSarSelectedObject(dto: SarSelectedObjectDto): SarSelectedObject {
  return {
    table: dto.table,
    objectId: dto.object_id,
    snapshot: dto.snapshot ?? {},
    origin: dto.origin,
    reachedFrom: adaptSarReachedFrom(dto.reached_from),
    autoAdded: dto.auto_added,
  };
}

export function sarObjectKey({ table, objectId }: SarObjectRef): string {
  return `${table}/${objectId}`;
}

/** The Draft & edit sub-tabs: the facts, and the Structured context. */
export const SAR_DRAFT_TABS = ['facts', 'context'] as const;
export type SarDraftTab = (typeof SAR_DRAFT_TABS)[number];

export type SarLinkSource = { from: SarObjectRef; link: string; kind: SarLink['kind'] };

export type SarLinkedObject = SarObjectRef & { data: SarObjectData; sources: SarLinkSource[] };

/** One entry per object, with every source object that leads to it. Two links from one source count once. */
export function groupSarLinkedObjects(
  results: readonly { source: SarLinkSource; objects: readonly SarCandidate[] }[],
): SarLinkedObject[] {
  const linked = new Map<string, SarLinkedObject>();
  for (const { source, objects } of results) {
    for (const { table, objectId, data } of objects) {
      const key = sarObjectKey({ table, objectId });
      const entry = linked.get(key) ?? { table, objectId, data, sources: [] };
      if (!entry.sources.some(({ from }) => sarObjectKey(from) === sarObjectKey(source.from))) {
        entry.sources.push(source);
      }
      linked.set(key, entry);
    }
  }
  return [...linked.values()];
}

/** The links that reach `table` from a candidate, so "Add" can follow them through navigate. */
export function sarLinksTo(candidates: SarCandidate[], table: string): SarLinkSource[] {
  return candidates.flatMap((candidate) =>
    candidate.links
      .filter((link) => link.targetTable === table)
      .map((link) => ({
        from: { table: candidate.table, objectId: candidate.objectId },
        link: link.name,
        kind: link.kind,
      })),
  );
}

/** The backend refuses to add an object that is not a candidate without the link that leads to it. */
export function findSarReachedFrom(
  target: SarObjectRef,
  targetData: SarObjectData | undefined,
  sources: readonly (SarObjectRef & { data: SarObjectData })[],
  dataModel: DataModel,
): SarReachedFrom | undefined {
  const linksByTable = new Map(
    dataModel.map((table) => [table.name, table.linksToSingle.filter((link) => link.parentTableName === target.table)]),
  );
  for (const { table, objectId, data } of sources) {
    const link = linksByTable.get(table)?.find(({ childFieldName, parentFieldName }) => {
      const value = data[childFieldName];
      const targetValue = parentFieldName === 'object_id' ? target.objectId : targetData?.[parentFieldName];
      return value != null && value !== '' && targetValue != null && String(value) === String(targetValue);
    });
    if (link) return { table, objectId, link: link.name };
  }
  return undefined;
}

type SarTask = { kind: string; targetPath: string; status: SarJobStatus; error: string | null };

export type SarJob = {
  id: string;
  kind: SarJobDto['kind'];
  status: SarJobStatus;
  done: number;
  total: number;
  lastError: string | null;
  attempt: number;
  maxAttempts: number;
  tasks: SarTask[];
  updatedAt: string;
  lastActivityAt: string;
};

export function adaptSarJob(dto: SarJobDto): SarJob {
  const tasks = dto.tasks ?? [];
  const activity = [dto.updated_at, ...tasks.flatMap((t) => [t.started_at, t.finished_at])].filter(
    (d): d is string => !!d,
  );
  return {
    id: dto.id,
    kind: dto.kind,
    status: dto.status,
    done: dto.done,
    total: dto.total,
    lastError: dto.last_error || null,
    attempt: dto.attempt,
    maxAttempts: dto.max_attempts,
    tasks: tasks.map((t) => ({ kind: t.kind, targetPath: t.target_path, status: t.status, error: t.error || null })),
    updatedAt: dto.updated_at,
    lastActivityAt: activity.reduce((latest, d) => (Date.parse(d) > Date.parse(latest) ? d : latest)),
  };
}

export const SAR_JOB_STUCK_AFTER_MS = 5 * 60 * 1000;

export function isSarJobStuck(job: SarJob, now: number): boolean {
  return isSarJobRunning(job.status) && now - Date.parse(job.lastActivityAt) > SAR_JOB_STUCK_AFTER_MS;
}

/** The refusals the SAR tab explains; any other API error is unexpected. */
const SAR_REFUSAL_CODES = [
  'sar_version_conflict',
  'sar_already_generated',
  'sar_selection_frozen',
  'sar_forbidden',
  'sar_generation_preconditions',
  'sar_generation_in_progress',
  'sar_invalid_settings',
  'sar_invalid_field',
  'sar_invalid_request',
  'sar_export_blocked',
  'sar_question_not_dismissable',
  'sar_ai_unavailable',
  'sar_ai_not_configured',
  'sar_transition_not_allowed',
  'sar_locked',
  'sar_export_outdated',
  'sar_export_invalid',
  'sar_current_exists',
  'sar_documents_invalid',
  'sar_analysis_human_written',
  'sar_analysis_overwrite_unconfirmed',
] as const;
export type SarRefusalCode = (typeof SAR_REFUSAL_CODES)[number];

export type SarRefusal = { error: SarRefusalCode; message?: string; issues: SarIssue[] };

export function adaptSarRefusal(dto: SarErrorDto): SarRefusal | null {
  const code = SAR_REFUSAL_CODES.find((c) => c === dto.error_code);
  if (!code) return null;
  const message = dto.message?.trim() || undefined;
  return { error: code, ...(message ? { message } : {}), issues: (dto.details?.issues ?? []).map(adaptSarIssue) };
}

export function sarAnalysisText(sar: Sar): string {
  return sar.structuredContext.analysis.text;
}

/** Who wrote the Analysis: the Case Agent replaces its own text once confirmed, never the analyst's. */
type SarAnalysisAuthor = 'none' | 'case_agent' | 'analyst';

export function sarAnalysisAuthor(sar: Sar): SarAnalysisAuthor {
  if (!sarAnalysisText(sar).trim()) return 'none';
  return sar.structuredContext.analysis.origin === 'manual' ? 'analyst' : 'case_agent';
}

export type GenerateDraftBlocker =
  | { reason: 'ai_unavailable' }
  | { reason: 'nothing_selected' }
  | { reason: 'analysis_empty' }
  | { reason: 'format_parameters_incomplete' }
  | { reason: 'blocking_questions'; count: number };

/**
 * Format parameters that could not be read do not block: the backend checks them again on generate. Blocking Questions
 * raised by the pre-fill block; optional checks can stay open. Without the Case Agent nothing can be generated, so that
 * reason stands alone.
 */
export function generateDraftBlockers({
  selectionCount,
  formatParameters,
  blockingQuestions = 0,
  analysisEmpty = false,
  aiAvailable = true,
}: {
  selectionCount: number;
  formatParameters: SarFormatParameters | null;
  blockingQuestions?: number;
  analysisEmpty?: boolean;
  aiAvailable?: boolean;
}): GenerateDraftBlocker[] {
  if (!aiAvailable) return [{ reason: 'ai_unavailable' }];
  const blockers: GenerateDraftBlocker[] = [];
  if (selectionCount === 0) blockers.push({ reason: 'nothing_selected' });
  if (analysisEmpty) blockers.push({ reason: 'analysis_empty' });
  if (formatParameters && !formatParameters.complete) blockers.push({ reason: 'format_parameters_incomplete' });
  if (blockingQuestions > 0) blockers.push({ reason: 'blocking_questions', count: blockingQuestions });
  return blockers;
}

export type SarSelectionChange = {
  add: (SarObjectRef & { reachedFrom?: SarReachedFrom })[];
  remove: SarObjectRef[];
};

export const SAR_STEPS = ['inputs', 'draft', 'review'] as const;
export type SarStep = (typeof SAR_STEPS)[number];

export function isSarStepReachable(sar: Sar, step: SarStep): boolean {
  if (step === 'draft') return sar.generation !== null;
  if (step === 'review') return sar.exportsCount > 0;
  return true;
}

export function sarFormatLabel({ family, country, version }: Pick<SarFormat, 'family' | 'country' | 'version'>) {
  return `${family.toUpperCase()} · ${country} · ${version}`;
}
