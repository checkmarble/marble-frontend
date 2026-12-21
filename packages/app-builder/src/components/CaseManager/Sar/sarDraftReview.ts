import { type SarIssue } from '@app-builder/models/sar';
import {
  isSarValueReviewable,
  isSarValueUnreviewed,
  type SarDraft,
  type SarDraftReviewField,
  type SarDraftSection,
  sarPathFromTemplate,
  sarTemplateOf,
} from '@app-builder/models/sar-draft';
import { type SarSchema } from '@app-builder/models/sar-schema';
import { type SarDraftIssueFilter } from './SarDraftContext';

export type SarDraftViewState = {
  collapsed: ReadonlySet<string>;
  activeField: string | null;
};

export type SarDraftFindItem = {
  path: string;
  label: string;
  name: string;
  sectionLabel: string;
  searchText: string;
};

export const SAR_DRAFT_WRITE_CHUNK_SIZE = 500;
export const viewKey = (sarId: string) => ['sar', 'draft-view', sarId] as const;

export function defaultCollapsedSections(draft: SarDraft): ReadonlySet<string> {
  const first =
    draft.sections.find((s) => s.blocking > 0) ?? draft.sections.find((s) => s.toReview > 0) ?? draft.sections[0];
  return new Set(draft.sections.filter((section) => section !== first).map((section) => section.node.path));
}

export function chunked<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function isReviewableRow(row: SarDraft['rows'][number]): boolean {
  return isSarValueReviewable(row.value);
}

export function reviewablePrecisionOf(row: SarDraft['rows'][number]): string[] {
  return row.precision?.field.editable && isSarValueReviewable(row.precision.value) ? [row.precision.path] : [];
}

export function isHighConfidenceSuggestion(value: SarDraft['rows'][number]['value']): boolean {
  return isSarValueUnreviewed(value) && value?.confidence === 'high';
}

export function collectFieldIssues(draft: SarDraft): Map<string, SarIssue[]> {
  const map = new Map<string, SarIssue[]>();
  const visit = (node: SarDraftSection['node']) => {
    if (node.kind === 'group') {
      for (const child of node.children) visit(child);
    } else if (node.kind === 'list') {
      for (const item of node.items) for (const child of item.children) visit(child);
    } else if (node.field.repeatable && node.field.codeList) {
      map.set(node.path, [...node.issues, ...node.rows.flatMap((row) => row.issues)]);
    } else {
      for (const row of node.rows) {
        map.set(row.path, row.issues);
      }
    }
  };
  for (const section of draft.sections) visit(section.node);
  return map;
}

export function buildDraftFindItems(draft: SarDraft, schema: SarSchema): SarDraftFindItem[] {
  const items: SarDraftFindItem[] = [];
  const seen = new Set<string>();
  const addItem = (item: Omit<SarDraftFindItem, 'searchText'> & { extra?: string }) => {
    if (seen.has(item.path)) return;
    seen.add(item.path);
    items.push({
      path: item.path,
      label: item.label,
      name: item.name,
      sectionLabel: item.sectionLabel,
      searchText: normalizeSearch([item.label, item.name, item.path, item.sectionLabel, item.extra ?? ''].join(' ')),
    });
  };

  const addPrecision = (
    otherPrecision: string | null,
    contextPath: string,
    sectionLabel: string,
    parentLabel: string,
  ) => {
    if (!otherPrecision) return;
    const precisionNode = schema.nodes[otherPrecision];
    if (precisionNode?.kind !== 'field') return;
    const precisionPath = sarPathFromTemplate(precisionNode.template, contextPath);
    addItem({
      path: precisionPath,
      label: precisionNode.label,
      name: precisionNode.name,
      sectionLabel,
      extra: parentLabel,
    });
  };

  const visit = (node: SarDraftSection['node'], sectionLabel: string) => {
    if (node.kind === 'group') {
      for (const child of node.children) visit(child, sectionLabel);
    } else if (node.kind === 'list') {
      for (const item of node.items) for (const child of item.children) visit(child, sectionLabel);
    } else if (node.field.repeatable && node.field.codeList) {
      addItem({
        path: node.path,
        label: node.field.label,
        name: node.field.name,
        sectionLabel,
        extra: node.rows.map((r) => r.path).join(' '),
      });
      addPrecision(node.field.otherPrecision, node.path, sectionLabel, node.field.label);
    } else if (node.rows.length === 0) {
      addItem({
        path: node.path,
        label: node.field.label,
        name: node.field.name,
        sectionLabel,
      });
    } else {
      for (const row of node.rows) {
        addItem({
          path: row.path,
          label: row.field.label,
          name: row.field.name,
          sectionLabel,
        });
        addPrecision(row.field.otherPrecision, row.path, sectionLabel, row.field.label);
      }
    }
  };

  for (const section of draft.sections) visit(section.node, section.label);
  return items;
}

type ResolvedDraftJump = {
  fieldPath: string;
  controlId?: string;
  field?: SarDraftReviewField;
};

export function resolveDraftJumpTarget(
  allFields: readonly SarDraftReviewField[],
  schema: SarSchema,
  path: string,
): ResolvedDraftJump {
  const exact = allFields.find((field) => field.path === path);
  if (exact) {
    return {
      fieldPath: exact.path,
      controlId: exact.multiSelect ? `sar-draft-input-${exact.path}` : undefined,
      field: exact,
    };
  }

  // Concrete item path of a repeatable multi-select (e.g. context.natureSoupcon.natureSoupconPenale[id-1]).
  const multiMatch = allFields.find((field) => field.multiSelect && field.rows.some((row) => row.path === path));
  if (multiMatch) {
    return {
      fieldPath: multiMatch.path,
      controlId: `sar-draft-input-${multiMatch.path}`,
      field: multiMatch,
    };
  }
  const containerOfIndexed = path.replace(/\[[^\]]*\]$/, '');
  if (containerOfIndexed !== path) {
    const multiContainer = allFields.find((field) => field.multiSelect && field.path === containerOfIndexed);
    if (multiContainer) {
      return {
        fieldPath: multiContainer.path,
        controlId: `sar-draft-input-${multiContainer.path}`,
        field: multiContainer,
      };
    }
  }

  const singlePrecisionOwner = allFields.find(
    (field) => !field.multiSelect && field.rows.some((row) => row.precision?.path === path),
  );
  if (singlePrecisionOwner) {
    return {
      fieldPath: singlePrecisionOwner.path,
      controlId: `sar-draft-precision-${path}`,
      field: singlePrecisionOwner,
    };
  }

  // Schema-linked precision path (covers repeatable multi-select precisions even when 0 items exist).
  const schemaNode = schema.nodes[sarTemplateOf(path)];
  if (schemaNode?.kind === 'field' && schemaNode.precisionOf) {
    const ownerTemplate = schemaNode.precisionOf.endsWith('[]')
      ? schemaNode.precisionOf.slice(0, -2)
      : schemaNode.precisionOf;
    const ownerPath = sarPathFromTemplate(ownerTemplate, path);
    const ownerField = allFields.find((field) => field.path === ownerPath);
    return {
      fieldPath: ownerField?.path ?? ownerPath,
      controlId: `sar-draft-precision-${path}`,
      field: ownerField,
    };
  }

  return { fieldPath: path };
}

export function matchesFieldIssueFilter(issues: readonly SarIssue[], filter: SarDraftIssueFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'blocking') return issues.some((issue) => issue.severity === 'blocking');
  return issues.some((issue) => issue.severity === 'warning');
}
