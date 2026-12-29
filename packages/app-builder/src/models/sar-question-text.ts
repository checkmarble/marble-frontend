import { type CaseClient } from './cases';
import { type Sar, type SarObjectRef, type SarQuestion } from './sar';
import { sarItemLabel, sarParentItemsLabel, sarTemplateOf } from './sar-draft';
import { type SarSchema } from './sar-schema';

// The Case Agent writes objects as `table/<id>` or a bare id, and an item with several sources as `a/<id>+b/<id>`.
export type SarQuestionTextPart =
  | { kind: 'text'; text: string }
  | { kind: 'object'; text: string; rawText: string; ref: SarObjectRef; itemPath: string | null };

type SplitPart = { kind: 'text'; text: string } | { kind: 'object'; text: string; ref: SarObjectRef };

function shortenUuids(text: string): string {
  return text.replace(/\b([0-9a-f]{4})[0-9a-f]{4}(?:-[0-9a-f]{4}){3}-[0-9a-f]{8}([0-9a-f]{4})\b/gi, '$1…$2');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sarObjectRefs(sar: Sar): SarObjectRef[] {
  return [...Object.values(sar.itemSources).flat(), ...Object.values(sar.values).flatMap((value) => value.sources)];
}

export function collectKnownObjects(
  sar: Sar,
  selection?: readonly SarObjectRef[],
  caseClients?: readonly CaseClient[],
): ReadonlyMap<string, SarObjectRef> {
  const candidates = new Map<string, SarObjectRef | null>();
  const register = (ref: SarObjectRef) => {
    // Skip very short ids or plain numbers so counts, years and amounts in prose never turn into object links.
    if (ref.objectId.length < 3 || /^\d+$/.test(ref.objectId)) return;
    const existing = candidates.get(ref.objectId);
    if (existing === undefined) candidates.set(ref.objectId, ref);
    else if (existing !== null && existing.table !== ref.table) candidates.set(ref.objectId, null);
  };
  for (const ref of sarObjectRefs(sar)) register(ref);
  for (const selected of selection ?? []) register({ table: selected.table, objectId: selected.objectId });
  for (const client of caseClients ?? []) {
    if (client.objectId) register({ table: client.tableName, objectId: client.objectId });
  }
  const map = new Map<string, SarObjectRef>();
  for (const [id, ref] of candidates) {
    if (ref) map.set(id, ref);
  }
  return map;
}

function splitObjectRefs(
  text: string,
  tableNames: readonly string[],
  knownObjects: ReadonlyMap<string, SarObjectRef>,
): SplitPart[] {
  const branches: string[] = [];
  if (tableNames.length > 0) {
    const tables = [...tableNames].sort((a, b) => b.length - a.length).map(escapeRegExp);
    branches.push(`(${tables.join('|')})/([A-Za-z0-9._:-]+)`);
  }
  if (knownObjects.size > 0) {
    const ids = [...knownObjects.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp);
    branches.push(`(${ids.join('|')})`);
  }
  if (branches.length === 0) return [{ kind: 'text', text }];

  const pattern = new RegExp(`(?<![\\w/-])(?:${branches.join('|')})(?![\\w/-])`, 'g');
  const parts: SplitPart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index;
    if (start === undefined) continue;
    const table = tableNames.length > 0 ? match[1] : undefined;
    const rawId = tableNames.length > 0 ? match[2] : undefined;
    const bareId = tableNames.length > 0 ? match[3] : match[1];

    let ref: SarObjectRef | undefined;
    let matchedText = '';
    if (table && rawId) {
      const objectId = rawId.replace(/[.,;:]+$/, '');
      if (!objectId) continue;
      ref = { table, objectId };
      matchedText = `${table}/${objectId}`;
    } else if (bareId) {
      ref = knownObjects.get(bareId);
      matchedText = bareId;
    }
    if (!ref || !matchedText) continue;

    if (start > cursor) parts.push({ kind: 'text', text: text.slice(cursor, start) });
    parts.push({ kind: 'object', text: matchedText, ref });
    cursor = start + matchedText.length;
  }
  if (cursor < text.length) parts.push({ kind: 'text', text: text.slice(cursor) });
  return parts;
}

function isLiveSarItem(sar: Sar, itemPath: string): boolean {
  const match = /^(.+)\[([^\]]+)\]$/.exec(itemPath);
  if (!match) return false;
  const [, container, key] = match;
  return Boolean(container && key && sar.items[container]?.includes(key));
}

function itemPathsForObjects(sar: Sar, refs: readonly SarObjectRef[]): string[] {
  const same = (a: SarObjectRef | undefined, b: SarObjectRef) => a?.table === b.table && a.objectId === b.objectId;
  const depthOf = (path: string) => path.split('[').length;
  const matches = Object.entries(sar.itemSources)
    .filter(
      ([itemPath, sources]) =>
        refs.some((ref) => same(sources[0], ref)) &&
        refs.every((ref) => sources.some((source) => same(source, ref))) &&
        isLiveSarItem(sar, itemPath),
    )
    .map(([itemPath]) => itemPath);
  const depth = Math.min(...matches.map(depthOf));
  return matches.filter((path) => depthOf(path) === depth);
}

function itemLabelInText(schema: SarSchema, sar: Sar, itemPath: string): string | null {
  const label = sarItemLabel(schema, sar, itemPath);
  const template = sarTemplateOf(itemPath);
  const lists = Object.keys(sar.items).filter((container) => `${sarTemplateOf(container)}[]` === template);
  const parents = label && lists.length > 1 ? sarParentItemsLabel(schema, sar, itemPath) : null;
  return parents ? `${parents} › ${label}` : label;
}

export function sarQuestionTextParts({
  text,
  sar,
  schema,
  tableNames,
  knownObjects,
}: {
  text: string;
  sar: Sar;
  schema: SarSchema | undefined;
  tableNames: readonly string[];
  knownObjects: ReadonlyMap<string, SarObjectRef>;
}): SarQuestionTextPart[] {
  // Several items may come from one object, e.g. a transaction seen from two accounts: a number would then be a guess.
  const itemOf = (refs: SarObjectRef[]) => {
    const itemPaths = itemPathsForObjects(sar, refs);
    const [itemPath] = itemPaths;
    if (!itemPath) return { itemPath: null, label: null };
    return { itemPath, label: schema && itemPaths.length === 1 ? itemLabelInText(schema, sar, itemPath) : null };
  };

  const split = splitObjectRefs(text, tableNames, knownObjects);
  const parts: SarQuestionTextPart[] = [];
  for (let index = 0; index < split.length; index += 1) {
    const part = split[index];
    if (!part) continue;
    if (part.kind === 'text') {
      parts.push({ kind: 'text', text: shortenUuids(part.text) });
      continue;
    }
    const refs = [part.ref];
    let rawText = part.text;
    let last = index;
    for (let next = split[last + 2]; split[last + 1]?.text === '+' && next?.kind === 'object'; next = split[last + 2]) {
      refs.push(next.ref);
      rawText += `+${next.text}`;
      last += 2;
    }
    const group = refs.length > 1 ? itemOf(refs) : null;
    if (group?.label) {
      parts.push({ kind: 'object', text: group.label, rawText, ref: part.ref, itemPath: group.itemPath });
      index = last;
      continue;
    }
    const { itemPath, label } = itemOf([part.ref]);
    parts.push({
      kind: 'object',
      text: label ?? shortenUuids(part.text),
      rawText: part.text,
      ref: part.ref,
      itemPath,
    });
  }
  return parts;
}

export function sarPlainText(parts: readonly SarQuestionTextPart[]): string {
  return parts.map((part) => part.text).join('');
}

export function sarQuestionPlainText(
  schema: SarSchema | undefined,
  sar: Sar,
  text: SarQuestion['text'],
  context?: { tableNames: readonly string[]; knownObjects: ReadonlyMap<string, SarObjectRef> },
): string {
  const knownObjects = context?.knownObjects ?? collectKnownObjects(sar);
  const tableNames = context?.tableNames ?? [...new Set(sarObjectRefs(sar).map((ref) => ref.table))];
  return sarPlainText(sarQuestionTextParts({ text, sar, schema, tableNames, knownObjects }));
}
