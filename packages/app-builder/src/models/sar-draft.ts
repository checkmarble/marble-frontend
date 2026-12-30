import {
  isSarGenerating,
  isSarLocked,
  type Sar,
  type SarIssue,
  type SarObjectRef,
  type SarQuestion,
  type SarTodo,
  type SarValue,
} from './sar';
import {
  type SarSchema,
  type SarSchemaField,
  type SarSchemaGroup,
  type SarSchemaNode,
  sarInputTextField,
} from './sar-schema';

/**
 * The Draft as Draft & edit shows it: the schema walked over the SAR's items, every node at its
 * concrete path (`personnes.pp[pp-1].etatCivil.sexe`), with its value, issues and To-review state.
 */

/** A path with every `[key]` emptied to `[]`: the template of its schema node. */
export function sarTemplateOf(path: string): string {
  return path.replace(/\[[^\]]*\]/g, '[]');
}

/** A template at the concrete path of a node sharing its items: each `[]` takes the next key of `path`. */
export function sarPathFromTemplate(template: string, path: string): string {
  const keys = [...path.matchAll(/\[([^\]]*)\]/g)].map((match) => match[1] ?? '');
  let index = 0;
  return template.replace(/\[\]/g, () => `[${keys[index++] ?? ''}]`);
}

function joinPath(parent: string, name: string): string {
  return parent ? `${parent}.${name}` : name;
}

export type SarValueStatus = 'case_agent' | 'accepted' | 'human' | 'from_settings' | 'computed' | 'cleared' | 'empty';

export function sarValueStatus(value: SarValue | null): SarValueStatus {
  if (!value) return 'empty';
  if (value.cleared && value.value === '') return 'cleared';
  if (value.value === '') return 'empty';
  if (value.origin === 'manual') return 'human';
  if (value.reviewed) return 'accepted';
  if (value.origin === 'org_setting') return 'from_settings';
  if (value.origin === 'computed') return 'computed';
  return 'case_agent';
}

/** A value the Case Agent wrote that no one has accepted, edited or rejected yet. */
export function isSarValueUnreviewed(value: SarValue | null): boolean {
  return sarValueStatus(value) === 'case_agent';
}

export type SarDraftRow = {
  kind: 'row';
  field: SarSchemaField;
  path: string;
  item: string | null;
  value: SarValue | null;
  /** The path of the free-text precision of an "other" code, and its value. */
  precision: { field: SarSchemaField; path: string; value: SarValue | null } | null;
  issues: SarIssue[];
  todos: SarTodo[];
  toReview: boolean;
};

export type SarDraftField = {
  kind: 'field';
  field: SarSchemaField;
  /** The container path of a repeatable field, the value path otherwise. */
  path: string;
  rows: SarDraftRow[];
  /** Issues and todos on the container of a repeatable field (too few values, a question…). */
  issues: SarIssue[];
  todos: SarTodo[];
};

type SarDraftGroup = {
  kind: 'group';
  group: SarSchemaGroup;
  path: string;
  children: SarDraftNode[];
  issues: SarIssue[];
  todos: SarTodo[];
};

export type SarDraftItem = {
  path: string;
  index: number;
  sources: SarObjectRef[];
  /** The items the computed values of this item come from, e.g. the transactions of an operation line. */
  computedFrom: string[];
  children: SarDraftNode[];
  issues: SarIssue[];
  todos: SarTodo[];
};

export type SarDraftList = {
  kind: 'list';
  group: SarSchemaGroup;
  path: string;
  items: SarDraftItem[];
  issues: SarIssue[];
  todos: SarTodo[];
};

export type SarDraftNode = SarDraftField | SarDraftGroup | SarDraftList;

export type SarDraftSection = {
  node: SarDraftNode;
  label: string;
  toReview: number;
  blocking: number;
  warnings: number;
};

export type SarDraft = {
  sections: SarDraftSection[];
  rows: SarDraftRow[];
  /** Issues on a path no node of the Draft shows. */
  otherIssues: SarIssue[];
  toReview: number;
  blocking: number;
  warnings: number;
};

export function buildSarDraft(schema: SarSchema, sar: Sar): SarDraft {
  const issuesByPath = groupByPath(sar.issues.map((issue) => [issue.path, issue]));
  // Issue todos repeat the issues, which the Draft shows already.
  const todosByPath = groupByPath(
    sar.todos.filter((todo) => todo.kind !== 'issue').flatMap((todo) => todo.paths.map((p) => [p, todo] as const)),
  );
  const shownPaths = new Set<string>();
  const rows: SarDraftRow[] = [];

  const todosAt = (path: string) => todosByPath.get(path) ?? [];
  const issuesAt = (path: string) => {
    shownPaths.add(path);
    return issuesByPath.get(path) ?? [];
  };

  // The precision may sit higher than its code field (`…numeroIdentification.type` → `…nomAutreTypeRegistre`).
  const precisionOf = (field: SarSchemaField, fieldPath: string) => {
    const precisionField = field.otherPrecision ? schema.nodes[field.otherPrecision] : undefined;
    return precisionField?.kind === 'field'
      ? { field: precisionField, path: sarPathFromTemplate(precisionField.template, fieldPath) }
      : null;
  };

  // A repeatable code field shares one precision between its values: its issues go on the field, once.
  function row(field: SarSchemaField, path: string, item: string | null): SarDraftRow {
    const value = sar.values[path] ?? null;
    const precision = precisionOf(field, path);
    const ownsPrecision = precision !== null && !field.repeatable;
    const issues = [...issuesAt(path), ...(ownsPrecision ? issuesAt(precision.path) : [])];
    const todos = [...todosAt(path), ...(ownsPrecision ? todosAt(precision.path) : [])];
    const draftRow: SarDraftRow = {
      kind: 'row',
      field,
      path,
      item,
      value,
      precision: precision ? { ...precision, value: sar.values[precision.path] ?? null } : null,
      issues,
      todos,
      toReview:
        issues.length > 0 ||
        todos.length > 0 ||
        [value, precision ? (sar.values[precision.path] ?? null) : null].some(isSarValueUnreviewed),
    };
    rows.push(draftRow);
    return draftRow;
  }

  function walk(node: SarSchemaNode, parentPath: string): SarDraftNode | null {
    if (node.kind === 'field' && node.precisionOf) return null;
    const path = joinPath(parentPath, node.name);
    // The narrative and its validation messages live on the Structured context tab.
    if (node.kind === 'field' && node.nature === 'analyst') {
      shownPaths.add(path);
      return null;
    }
    if (node.kind === 'field') {
      const fieldRows = node.repeatable
        ? (sar.items[path] ?? []).map((key) => row(node, `${path}[${key}]`, `${path}[${key}]`))
        : [row(node, path, null)];
      const precisionPath = node.repeatable ? precisionOf(node, path)?.path : undefined;
      return {
        kind: 'field',
        field: node,
        path,
        rows: fieldRows,
        issues: node.repeatable ? [...issuesAt(path), ...(precisionPath ? issuesAt(precisionPath) : [])] : [],
        todos: node.repeatable ? [...todosAt(path), ...(precisionPath ? todosAt(precisionPath) : [])] : [],
      };
    }
    if (node.repeatable) {
      const items = (sar.items[path] ?? []).map((key, index) => {
        const itemPath = `${path}[${key}]`;
        return {
          path: itemPath,
          index,
          sources: sar.itemSources[itemPath] ?? [],
          computedFrom: computedFromOf(sar, itemPath),
          issues: issuesAt(itemPath),
          todos: todosAt(itemPath),
          children: walkChildren(node, itemPath),
        };
      });
      return { kind: 'list', group: node, path, items, issues: issuesAt(path), todos: todosAt(path) };
    }
    return {
      kind: 'group',
      group: node,
      path,
      issues: issuesAt(path),
      todos: todosAt(path),
      children: walkChildren(node, path),
    };
  }

  function walkChildren(group: SarSchemaGroup, path: string): SarDraftNode[] {
    return group.children.map((child) => walk(child, path)).filter((n): n is SarDraftNode => n !== null);
  }

  const sections = schema.sections
    .map((section) => walk(section, ''))
    .filter((n): n is SarDraftNode => n !== null)
    .map((node) => {
      const nodeRows = rowsOf(node);
      const nodeIssues = issuesOf(node);
      return {
        node,
        label: node.kind === 'field' ? node.field.label : node.group.label,
        toReview: nodeRows.filter((r) => r.toReview).length + containerFlagCount(node),
        blocking: nodeIssues.filter((i) => i.severity === 'blocking').length,
        warnings: nodeIssues.filter((i) => i.severity === 'warning').length,
      };
    });

  return {
    sections,
    rows,
    otherIssues: sar.issues.filter((issue) => !shownPaths.has(issue.path)),
    toReview: sections.reduce((sum, s) => sum + s.toReview, 0),
    blocking: sar.issues.filter((i) => i.severity === 'blocking').length,
    warnings: sar.issues.filter((i) => i.severity === 'warning').length,
  };
}

function computedFromOf(sar: Sar, itemPath: string): string[] {
  const inputs = Object.entries(sar.values)
    .filter(([path]) => path.startsWith(`${itemPath}.`))
    .flatMap(([, value]) => value.computation?.inputs ?? []);
  return [...new Set(inputs.map(enclosingItemOf).filter((item) => item !== null))];
}

function enclosingItemOf(path: string): string | null {
  const end = path.lastIndexOf(']');
  return end < 0 ? null : path.slice(0, end + 1);
}

// The backend stores no value, so no inputs, for an empty computed field: fall back on its item's sources.
export function sarComputedSourcesOf(sar: Sar, row: SarDraftRow): string[] {
  const inputs = row.value?.computation?.inputs ?? [];
  if (inputs.length > 0) return [...new Set(inputs.map((input) => enclosingItemOf(input) ?? input))];
  const item = enclosingItemOf(row.path);
  return item !== null && item !== row.path ? computedFromOf(sar, item) : [];
}

export function sarPathLabel(schema: SarSchema, sar: Sar, path: string): string {
  return sarItemLabel(schema, sar, path) ?? schema.nodes[sarTemplateOf(path)]?.label ?? path;
}

export function sarParentItemsLabel(schema: SarSchema, sar: Sar, path: string): string | null {
  const labels = [...path.matchAll(/\]\./g)].map((match) => sarItemLabel(schema, sar, path.slice(0, match.index + 1)));
  return labels.filter((label) => label !== null).join(' › ') || null;
}

export function sarFieldAtPath(schema: SarSchema | undefined, path: string): SarSchemaField | null {
  const node = schema?.nodes[sarTemplateOf(path)];
  return node?.kind === 'field' ? node : null;
}

/**
 * Unreviewed Case Agent paths bucketed by confidence, plus count of human-edited values.
 * With a schema, only editable fields: the backend refuses the whole bulk accept otherwise.
 */
export function sarConfidenceSummary(
  sar: Sar,
  schema?: SarSchema,
): {
  low: string[];
  medium: string[];
  high: string[];
  humanCount: number;
} {
  const low: string[] = [];
  const medium: string[] = [];
  const high: string[] = [];
  let humanCount = 0;
  for (const [path, value] of Object.entries(sar.values)) {
    if (value.humanValue && !value.cleared && value.value !== '') humanCount += 1;
    if (!isSarValueUnreviewed(value)) continue;
    if (schema && !sarFieldAtPath(schema, path)?.editable) continue;
    if (value.confidence === 'low') low.push(path);
    else if (value.confidence === 'high') high.push(path);
    else if (value.confidence === 'medium') medium.push(path);
  }
  return { low, medium, high, humanCount };
}

/** Paths of a Question that target a concrete, editable field and can therefore take a free-text answer. */
export function sarQuestionAnswerablePaths(schema: SarSchema | undefined, paths: string[]): string[] {
  if (paths.length === 0) return [];
  if (!schema) return paths;
  return paths.filter((path) => {
    const field = sarFieldAtPath(schema, path);
    return field !== null && field.editable && !field.repeatable;
  });
}

/** The backend keeps every path of a partly answered Question: a Human value tells the answered ones. */
export function sarQuestionPendingPaths(schema: SarSchema | undefined, sar: Sar, paths: string[]): string[] {
  return sarQuestionAnswerablePaths(schema, paths).filter(
    (path) => sarValueStatus(sar.values[path] ?? null) !== 'human',
  );
}

function groupByPath<T>(entries: (readonly [string, T])[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const [path, entry] of entries) map.set(path, [...(map.get(path) ?? []), entry]);
  return map;
}

function rowsOf(node: SarDraftNode): SarDraftRow[] {
  if (node.kind === 'field') return node.rows;
  if (node.kind === 'group') return node.children.flatMap(rowsOf);
  return node.items.flatMap((item) => item.children.flatMap(rowsOf));
}

function issuesOf(node: SarDraftNode): SarIssue[] {
  if (node.kind === 'field') return [...node.issues, ...node.rows.flatMap((r) => r.issues)];
  if (node.kind === 'group') return [...node.issues, ...node.children.flatMap(issuesOf)];
  return [...node.issues, ...node.items.flatMap((item) => [...item.issues, ...item.children.flatMap(issuesOf)])];
}

/** Issues and todos on a group, a list, an item or a repeatable field (too few items…), not on one of its values. */
function containerFlagCount(node: SarDraftNode): number {
  if (node.kind === 'field') return node.issues.length + node.todos.length;
  if (node.kind === 'group') {
    return (
      node.issues.length + node.todos.length + node.children.reduce((sum, child) => sum + containerFlagCount(child), 0)
    );
  }
  return (
    node.issues.length +
    node.todos.length +
    node.items.reduce(
      (sum, item) =>
        sum +
        item.issues.length +
        item.todos.length +
        item.children.reduce((s, child) => s + containerFlagCount(child), 0),
      0,
    )
  );
}

function hasSarDraftToReview(node: SarDraftNode): boolean {
  return rowsOf(node).some((r) => r.toReview) || containerFlagCount(node) > 0;
}

function sarItemHasToReview(item: SarDraftItem): boolean {
  return item.issues.length > 0 || item.todos.length > 0 || item.children.some(hasSarDraftToReview);
}

export function sarDraftToReviewPaths(draft: SarDraft): Set<string> {
  const paths = new Set<string>();
  const visit = (node: SarDraftNode) => {
    if (!hasSarDraftToReview(node)) return;
    paths.add(node.path);
    if (node.kind === 'field') {
      for (const row of node.rows) if (row.toReview) paths.add(row.path);
    } else if (node.kind === 'group') {
      node.children.forEach(visit);
    } else {
      for (const item of node.items) {
        if (!sarItemHasToReview(item)) continue;
        paths.add(item.path);
        item.children.forEach(visit);
      }
    }
  };
  for (const section of draft.sections) visit(section.node);
  return paths;
}

/** While a generation or re-check job runs, Draft & edit is read-only. */
export function isSarDraftReadOnly(sar: Sar): boolean {
  return isSarLocked(sar) || sar.activeJobId !== null || isSarGenerating(sar);
}

export function sarRefSelectOptions(
  schema: SarSchema,
  sar: Sar,
  targets: string[],
): { value: string; label: string }[] {
  return Object.entries(sar.items)
    .flatMap(([container, keys]) =>
      targets.includes(`${sarTemplateOf(container)}[]`) ? keys.map((key) => `${container}[${key}]`) : [],
    )
    .map((item) => ({ value: item, label: sarItemLabel(schema, sar, item) ?? item }));
}

/** Keep the group and rank to distinguish namesakes, including people without a declared name. */
export function sarItemLabel(schema: SarSchema, sar: Sar, itemPath: string): string | null {
  const match = /^(.*)\[([^\]]*)\]$/.exec(itemPath);
  if (!match) return null;
  const [, container = '', key = ''] = match;
  const group = schema.nodes[`${sarTemplateOf(container)}[]`];
  const index = (sar.items[container] ?? []).indexOf(key);
  if (!group || index < 0) return null;
  const label = `${group.label} ${index + 1}`;
  if (group.fact !== 'natural_person' && group.fact !== 'legal_person') return label;
  const template = sarTemplateOf(itemPath);
  function factValue(fact: string) {
    const field = schema.fields.find((field) => {
      if (field.fact !== fact || !field.template.startsWith(`${template}.`)) return false;
      // Exclude the identities of nested directors, shareholders and other linked people.
      return !field.template.slice(template.length, field.repeatable ? -2 : undefined).includes('[]');
    });
    if (!field) return '';
    const path = sarPathFromTemplate(field.template, itemPath);
    if (!field.repeatable) return sar.values[path]?.value.trim() ?? '';
    const list = path.slice(0, -2);
    return (sar.items[list] ?? [])
      .map((id) => sar.values[`${list}[${id}]`]?.value.trim())
      .filter(Boolean)
      .join(' ');
  }
  const name =
    group.fact === 'legal_person'
      ? factValue('company_name') || factValue('trade_name')
      : [factValue('first_name'), factValue('birth_name') || factValue('used_name')].filter(Boolean).join(' ');
  return name ? `${name} · ${label}` : label;
}

export function findSarDraftRows(rows: SarDraftRow[], query: string): SarDraftRow[] {
  const q = query.trim().toLowerCase();
  if (q === '') return [];
  return rows.filter(
    (r) =>
      r.field.label.toLowerCase().includes(q) ||
      r.field.name.toLowerCase().includes(q) ||
      r.path.toLowerCase().includes(q),
  );
}

/** A field as Draft & edit shows it: one value, or all values of a repeatable code field's multi-select. */
export type SarDraftReviewField = {
  path: string;
  section: number;
  editable: boolean;
  multiSelect: boolean;
  toReview: boolean;
  rows: SarDraftRow[];
};

export function sarDraftReviewFields(draft: SarDraft): SarDraftReviewField[] {
  const fields: SarDraftReviewField[] = [];
  const visit = (node: SarDraftNode, section: number) => {
    if (node.kind === 'group') {
      for (const child of node.children) visit(child, section);
    } else if (node.kind === 'list') {
      for (const item of node.items) for (const child of item.children) visit(child, section);
    } else if (node.field.repeatable && node.field.codeList) {
      fields.push({
        path: node.path,
        section,
        editable: node.field.editable,
        multiSelect: true,
        toReview: hasSarDraftToReview(node),
        rows: node.rows,
      });
    } else {
      for (const row of node.rows) {
        fields.push({
          path: row.path,
          section,
          editable: node.field.editable,
          multiSelect: false,
          toReview: node.field.repeatable ? row.toReview : hasSarDraftToReview(node),
          rows: [row],
        });
      }
    }
  };
  draft.sections.forEach((section, index) => visit(section.node, index));
  return fields;
}

export function sarDraftFieldPosition(fields: readonly SarDraftReviewField[], path: string): number {
  return fields.findIndex(
    (field) =>
      sarPathContains(field.path, path) ||
      sarPathContains(path, field.path) ||
      field.rows.some((row) => row.precision?.path === path),
  );
}

/** Whether `path` is `ancestor` itself or a field, group or item below it. */
export function sarPathContains(ancestor: string, path: string): boolean {
  return path === ancestor || path.startsWith(`${ancestor}.`) || path.startsWith(`${ancestor}[`);
}

function sarDraftSectionOf(draft: SarDraft, path: string): number {
  return draft.sections.findIndex((section) => sarPathContains(section.node.path, path));
}

export type SarExportBlocker =
  | { kind: 'issue'; key: string; path: string; label: string; message: string }
  | { kind: 'question'; key: string; questionId: string; message: string };

export type SarExportBlockerGroup = {
  key: string;
  label: string | null;
  blockers: SarExportBlocker[];
};

const SAR_QUESTION_OPEN_CODE = 'question_open';

/**
 * Groups the SAR's blocking issues and open blocking Questions by draft section for the
 * "Generation stopped" card. Issues on the analyst narrative field group under `context`;
 * items without a matching section fall into a trailing `other` group (`label: null`).
 */
export function groupSarExportBlockers({
  draft,
  schema,
  sar,
  refusalIssues,
  questions,
}: {
  draft: SarDraft;
  schema: SarSchema;
  sar: Sar;
  refusalIssues: SarIssue[];
  questions: SarQuestion[];
}): SarExportBlockerGroup[] {
  const narrative = sarInputTextField(schema);
  const groups = new Map<string, SarExportBlockerGroup>();
  const ensure = (key: string, label: string | null): SarExportBlockerGroup => {
    const existing = groups.get(key);
    if (existing) return existing;
    const created: SarExportBlockerGroup = { key, label, blockers: [] };
    groups.set(key, created);
    return created;
  };
  const sectionFor = (path: string | undefined): { key: string; label: string | null } => {
    if (!path) return { key: '__other__', label: null };
    if (narrative && path === narrative.template) return { key: '__context__', label: narrative.label };
    const sectionIndex = sarDraftSectionOf(draft, path);
    const section = sectionIndex >= 0 ? draft.sections[sectionIndex] : undefined;
    return section ? { key: section.node.path, label: section.label } : { key: '__other__', label: null };
  };

  // The export refusal repeats each open blocking Question as a `question_open` issue, stale once it is closed.
  const listedQuestionTexts = new Set([
    ...questions.filter((q) => q.status !== 'open' || q.blocking).map((q) => q.text),
    ...sar.todos.filter((todo) => todo.questionId !== null && todo.severity === 'blocking').map((todo) => todo.message),
  ]);
  const seenIssues = new Set<string>();
  const blockingIssues = [...sar.issues, ...refusalIssues].filter(
    (issue) =>
      issue.severity === 'blocking' &&
      !(issue.code === SAR_QUESTION_OPEN_CODE && listedQuestionTexts.has(issue.message)),
  );
  for (const issue of blockingIssues) {
    const dedupeKey = `${issue.path}/${issue.code}/${issue.message}`;
    if (seenIssues.has(dedupeKey)) continue;
    seenIssues.add(dedupeKey);
    const target = sectionFor(issue.path);
    ensure(target.key, target.label).blockers.push({
      kind: 'issue',
      key: `issue:${dedupeKey}`,
      path: issue.path,
      label: sarPathLabel(schema, sar, issue.path),
      message: issue.message,
    });
  }

  const seenQuestions = new Set<string>();
  for (const question of questions) {
    if (question.status !== 'open' || !question.blocking) continue;
    seenQuestions.add(question.id);
    const target = sectionFor(question.paths[0]);
    ensure(target.key, target.label).blockers.push({
      kind: 'question',
      key: `question:${question.id}`,
      questionId: question.id,
      message: question.text,
    });
  }

  for (const todo of sar.todos) {
    if (todo.questionId === null || todo.severity !== 'blocking' || seenQuestions.has(todo.questionId)) continue;
    seenQuestions.add(todo.questionId);
    const target = sectionFor(todo.paths[0]);
    ensure(target.key, target.label).blockers.push({
      kind: 'question',
      key: `question:${todo.questionId}`,
      questionId: todo.questionId,
      message: todo.message,
    });
  }

  // Order groups to match the draft's section order, followed by context and other.
  const orderedKeys = [...draft.sections.map((s) => s.node.path), '__context__', '__other__'];
  return orderedKeys.flatMap((key) => {
    const group = groups.get(key);
    return group && group.blockers.length > 0 ? [group] : [];
  });
}
