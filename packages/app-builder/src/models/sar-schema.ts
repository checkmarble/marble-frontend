import { type SarCodeListDto, type SarSpecDto, type SarSpecNodeDto } from 'marble-api';

export type SarFieldType = NonNullable<SarSpecNodeDto['type']>;
export type SarFieldNature = NonNullable<SarSpecNodeDto['nature']>;

export type SarCode = { code: string; label: string };

export type SarCodeList = {
  name: string;
  /** Every code but the unknown one, in the format's order. */
  codes: SarCode[];
  unknown: SarCode | null;
  otherCodes: string[];
};

export type SarSchemaField = {
  kind: 'field';
  name: string;
  template: string;
  label: string;
  description: string | null;
  type: SarFieldType;
  nature: SarFieldNature;
  required: boolean;
  repeatable: boolean;
  minLength: number | null;
  maxLength: number | null;
  codeList: SarCodeList | null;
  codeOrText: boolean;
  refOrText: boolean;
  refTargets: string[];
};

export type SarSchemaGroup = {
  kind: 'group';
  name: string;
  template: string;
  label: string;
  required: boolean;
  repeatable: boolean;
  maxItems: number | null;
  children: SarSchemaNode[];
};

export type SarSchemaNode = SarSchemaField | SarSchemaGroup;

export type SarSchema = {
  formatKey: string;
  sections: SarSchemaNode[];
  fields: SarSchemaField[];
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

/** The format spec as the generic schema the SAR components render; identifier nodes are left out. */
export function adaptSarSchema(dto: SarSpecDto): SarSchema {
  const codeLists = new Map(Object.entries(dto.code_lists).map(([name, list]) => [name, adaptCodeList(list)]));
  const fields: SarSchemaField[] = [];

  function adaptNode(node: SarSpecNodeDto): SarSchemaNode | null {
    if (node.export_id) return null;
    const base = {
      name: node.name,
      template: node.template,
      label: node.label || node.name,
      required: node.min > 0,
      repeatable: isRepeatable(node),
    };
    if (node.kind === 'field') {
      const field: SarSchemaField = {
        ...base,
        kind: 'field',
        description: node.description || null,
        type: node.type ?? 'string',
        nature: node.nature ?? 'copied',
        minLength: node.min_length || null,
        maxLength: node.max_length || null,
        codeList: (node.code_list && codeLists.get(node.code_list)) || null,
        codeOrText: node.code_or_text ?? false,
        refOrText: node.ref_or_text ?? false,
        refTargets: node.ref_targets ?? [],
      };
      fields.push(field);
      return field;
    }
    return {
      ...base,
      kind: 'group',
      maxItems: node.max < 0 ? null : node.max,
      children: adaptChildren(node.children),
    };
  }

  function adaptChildren(children: SarSpecNodeDto[] | undefined): SarSchemaNode[] {
    return (children ?? []).map(adaptNode).filter((n): n is SarSchemaNode => n !== null);
  }

  const sections = adaptChildren(dto.root.children);
  return { formatKey: dto.format_key, sections, fields };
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

export const SAR_RADIO_CODE_LIST_MAX = 10;
