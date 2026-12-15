import { type Sar, type SarExportSnapshot } from './sar';
import { type SarValueStatus, sarItemLabel, sarPathFromTemplate, sarTemplateOf, sarValueStatus } from './sar-draft';
import { type SarSchema, type SarSchemaField, type SarSchemaNode } from './sar-schema';

/** Read from the document saved with the export, never from the Draft, which may have changed since. */

export type SarRecapField = {
  path: string;
  field: SarSchemaField;
  display: string | null;
  provenance: SarValueStatus;
  missing: boolean;
  unknown: boolean;
};

export type SarRecapSection = {
  path: string;
  label: string;
  fields: SarRecapField[];
  missing: number;
  unknown: number;
};

const PERSON_FACTS = ['natural_person', 'legal_person', 'unidentified_person'] as const;
type SarRecapPersonKind = (typeof PERSON_FACTS)[number];

type SarRecapPerson = {
  path: string;
  kind: SarRecapPersonKind;
  name: string;
  role: string | null;
  born: string | null;
  missing: number;
  unknown: number;
};

type SarRecap = { version: number; sections: SarRecapSection[]; persons: SarRecapPerson[] };

/** The SAR as it was when exported: the snapshot's document, without the Draft's later issues and todos. */
function snapshotSar(sar: Sar, snapshot: SarExportSnapshot): Sar {
  return {
    ...sar,
    version: snapshot.version,
    values: snapshot.values,
    items: snapshot.items,
    itemSources: snapshot.itemSources,
    issues: [],
    todos: [],
  };
}

function displayOf(schema: SarSchema, sar: Sar, field: SarSchemaField, path: string): string | null {
  const value = sar.values[path]?.value ?? '';
  if (value === '') return null;
  const { codeList, type } = field;
  if (codeList) {
    if (codeList.unknown?.code === value) return codeList.unknown.label;
    return codeList.codes.find((c) => c.code === value)?.label ?? value;
  }
  if (type === 'ref') return sarItemLabel(schema, sar, value) ?? value;
  return value;
}

function recapField(schema: SarSchema, sar: Sar, field: SarSchemaField, path: string): SarRecapField {
  const value = sar.values[path]?.value ?? '';
  return {
    path,
    field,
    display: displayOf(schema, sar, field, path),
    provenance: sarValueStatus(sar.values[path] ?? null),
    missing: field.required && value === '',
    unknown: value !== '' && field.codeList?.unknown?.code === value,
  };
}

function isUnder(path: string, parent: string): boolean {
  return path === parent || path.startsWith(`${parent}.`) || path.startsWith(`${parent}[`);
}

function count(fields: SarRecapField[]) {
  return { missing: fields.filter((f) => f.missing).length, unknown: fields.filter((f) => f.unknown).length };
}

export function buildSarRecap(schema: SarSchema, sar: Sar, snapshot: SarExportSnapshot): SarRecap {
  const exported = snapshotSar(sar, snapshot);
  // Optional groups impose requirements only when a value or a group item exists below them.
  const present = new Set<string>();
  function markParents(path: string) {
    for (let dot = path.lastIndexOf('.'); dot > 0; dot = path.lastIndexOf('.', dot - 1)) {
      const parent = path.slice(0, dot);
      if (present.has(parent)) break;
      present.add(parent);
    }
  }
  for (const [path, value] of Object.entries(snapshot.values)) {
    if (value.value) markParents(path);
  }
  for (const [path, keys] of Object.entries(snapshot.items)) {
    if (keys.length && schema.nodes[`${sarTemplateOf(path)}[]`]?.kind === 'group') markParents(path);
  }

  // The Draft editor folds precisions into codes and hides Analysis. The recap includes both.
  function visit(node: SarSchemaNode, path: string, rows: SarRecapField[]) {
    if (!node.exported) return;
    if (node.kind === 'group' && !node.repeatable && !node.required && !present.has(path)) return;
    const paths = node.repeatable ? (snapshot.items[path] ?? []).map((key) => `${path}[${key}]`) : [path];
    for (const concrete of paths) {
      if (node.kind === 'group') {
        for (const child of node.children) visit(child, `${concrete}.${child.name}`, rows);
      } else if (snapshot.values[concrete]?.value || (node.required && !node.repeatable)) {
        rows.push(recapField(schema, exported, node, concrete));
      }
    }
  }

  const sections: SarRecapSection[] = [];
  for (const section of schema.sections) {
    const rows: SarRecapField[] = [];
    visit(section, section.name, rows);
    if (rows.length) sections.push({ path: section.name, label: section.label, fields: rows, ...count(rows) });
  }
  const fields = sections.flatMap((section) => section.fields);

  const persons: SarRecapPerson[] = [];
  for (const [container, keys] of Object.entries(exported.items)) {
    const group = schema.nodes[`${sarTemplateOf(container)}[]`];
    const kind = PERSON_FACTS.find((fact) => group?.fact === fact);
    if (!group || !kind) continue;
    for (const key of keys) {
      const item = `${container}[${key}]`;
      // A person's own facts, not those of the directors or relatives nested in it.
      const own = (fact: string) => {
        const field = schema.fields.find(
          (f) =>
            f.fact === fact &&
            f.template.startsWith(`${group.template}.`) &&
            !f.template.slice(group.template.length).includes('[]'),
        );
        if (!field) return null;
        const path = sarPathFromTemplate(field.template, item);
        return fields.find((f) => f.path === path)?.display ?? null;
      };
      const personFields = fields.filter((f) => isUnder(f.path, item));
      persons.push({
        path: item,
        kind,
        name: sarItemLabel(schema, exported, item) ?? item,
        role: own('involvement'),
        born: own('birth_date'),
        ...count(personFields),
      });
    }
  }
  return { version: snapshot.version, sections, persons };
}
