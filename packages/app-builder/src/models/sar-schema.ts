import { type SarCodeListDto, type SarSpecDto, type SarSpecNodeDto } from 'marble-api';

type SarFieldType = NonNullable<SarSpecNodeDto['type']>;
type SarFieldNature = NonNullable<SarSpecNodeDto['nature']>;

type SarCode = { code: string; label: string };

export type SarCodeList = {
  name: string;
  /** Every code but the unknown one, in the format's order. */
  codes: SarCode[];
  unknown: SarCode | null;
  otherCodes: string[];
};

type SarSchemaNodeBase = {
  name: string;
  template: string;
  label: string;
  required: boolean;
  repeatable: boolean;
  maxItems: number | null;
  /** False for working data the regulator's file never holds. */
  exported: boolean;
};

export type SarSchemaField = SarSchemaNodeBase & {
  kind: 'field';
  description: string | null;
  type: SarFieldType;
  nature: SarFieldNature;
  /** A person may write the value: not the narrative, nor a computed line of a list item. */
  editable: boolean;
  minLength: number | null;
  maxLength: number | null;
  codeList: SarCodeList | null;
  codeOrText: boolean;
  refOrText: boolean;
  refTargets: string[];
  /** The template of the field that takes the free-text precision of an "other" code. */
  otherPrecision: string | null;
  /** On a precision field, the template of the code field it details. */
  precisionOf: string | null;
};

export type SarSchemaGroup = SarSchemaNodeBase & {
  kind: 'group';
  /** The analyst may add and remove items: a repeatable group the backend does not compute. */
  itemsEditable: boolean;
  children: SarSchemaNode[];
};

export type SarSchemaNode = SarSchemaField | SarSchemaGroup;

export type SarSchema = {
  formatKey: string;
  sections: SarSchemaNode[];
  fields: SarSchemaField[];
  nodes: Record<string, SarSchemaNode>;
};

function adaptCodeList(dto: SarCodeListDto): SarCodeList {
  const codes = (dto.codes ?? []).map((c) => ({ code: c.value, label: c.label }));
  const unknownCode = dto.unknown_code || null;
  return {
    name: dto.name,
    codes: codes.filter((c) => c.code !== unknownCode),
    unknown: codes.find((c) => c.code === unknownCode) ?? null,
    otherCodes: dto.other_codes ?? [],
  };
}

function isRepeatable(node: SarSpecNodeDto): boolean {
  return node.max < 0 || node.max > 1;
}

function natureOf(node: SarSpecNodeDto): SarFieldNature {
  return node.nature ?? 'copied';
}

/** A group whose every field is computed: the backend builds its items. */
function isOnlyComputed(node: SarSpecNodeDto): boolean {
  let found = false;
  const walk = (n: SarSpecNodeDto): boolean => {
    if (n.kind === 'field') {
      if (n.export_id) return true;
      found = true;
      return natureOf(n) === 'computed';
    }
    return (n.children ?? []).every(walk);
  };
  return walk(node) && found;
}

function acceptsManualValue(node: SarSpecNodeDto): boolean {
  const nature = natureOf(node);
  if (nature === 'analyst') return false;
  if (nature === 'computed') return !node.template.includes('[]');
  return true;
}

/** The format spec as the generic schema the SAR components render; identifier nodes are left out. */
export function adaptSarSchema(dto: SarSpecDto): SarSchema {
  const codeLists = new Map(Object.entries(dto.code_lists).map(([name, list]) => [name, adaptCodeList(list)]));
  const fields: SarSchemaField[] = [];
  const nodes: Record<string, SarSchemaNode> = {};

  function adaptNode(node: SarSpecNodeDto): SarSchemaNode | null {
    if (node.export_id) return null;
    const base: SarSchemaNodeBase = {
      name: node.name,
      template: node.template,
      label: node.label || node.name,
      required: node.min > 0,
      repeatable: isRepeatable(node),
      maxItems: node.max < 0 ? null : node.max,
      exported: node.export,
    };
    if (node.kind === 'field') {
      const field: SarSchemaField = {
        ...base,
        kind: 'field',
        description: node.description || null,
        type: node.type ?? 'string',
        nature: natureOf(node),
        editable: acceptsManualValue(node),
        minLength: node.min_length || null,
        maxLength: node.max_length || null,
        codeList: (node.code_list && codeLists.get(node.code_list)) || null,
        codeOrText: node.code_or_text ?? false,
        refOrText: node.ref_or_text ?? false,
        refTargets: node.ref_targets ?? [],
        otherPrecision: node.other_precision || null,
        precisionOf: null,
      };
      fields.push(field);
      nodes[field.template] = field;
      return field;
    }
    const group: SarSchemaGroup = {
      ...base,
      kind: 'group',
      itemsEditable: base.repeatable && !isOnlyComputed(node),
      children: adaptChildren(node.children),
    };
    nodes[group.template] = group;
    return group;
  }

  function adaptChildren(children: SarSpecNodeDto[] | undefined): SarSchemaNode[] {
    return (children ?? []).map(adaptNode).filter((n): n is SarSchemaNode => n !== null);
  }

  const sections = adaptChildren(dto.root.children);
  for (const field of fields) {
    const precision = field.otherPrecision ? nodes[field.otherPrecision] : undefined;
    if (precision?.kind === 'field') precision.precisionOf = field.template;
  }
  return { formatKey: dto.format_key, sections, fields, nodes };
}

export function sarInputTextField(schema: SarSchema): SarSchemaField | null {
  return schema.fields.find((f) => f.nature === 'analyst') ?? null;
}

export function sarFormatParameterSections(schema: SarSchema): { section: SarSchemaNode; fields: SarSchemaField[] }[] {
  return schema.sections
    .map((section) => ({ section, fields: settingFieldsOf(section) }))
    .filter(({ fields }) => fields.length > 0);
}

function settingFieldsOf(node: SarSchemaNode): SarSchemaField[] {
  if (node.kind === 'field') return node.nature === 'setting' ? [node] : [];
  return node.children.flatMap(settingFieldsOf);
}

/** From this many codes on, a code select gets a search box. */
export const SAR_SEARCHABLE_CODE_LIST_MIN = 10;
