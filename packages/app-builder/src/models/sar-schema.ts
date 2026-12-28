import {
  type SarCodeListDto,
  type SarFactCodeListDto,
  type SarFactNodeDto,
  type SarFactSchemaDto,
  type SarSpecDto,
  type SarSpecNodeDto,
} from 'marble-api';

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
  fact?: string;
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
  pattern: string | null;
  fractionDigits: number | null;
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

// Older TRACFIN specs omit many labels. Keep supplied labels in the regulator's
// language and never change the names or paths used for writes.
const tracfinLabels: Record<string, string> = {
  cadreLegal: 'Cadre légal',
  natureSoupconPenale: 'Nature du soupçon pénal',
  autreNatureSoupconPenale: 'Autre nature du soupçon pénal',
  natureFraudeFiscale: 'Nature de la fraude fiscale',
  autreNatureFraudeFiscale: 'Autre nature de la fraude fiscale',
  nomNaissance: 'Nom de naissance',
  nomDusage: 'Nom d’usage',
  nomUsage: 'Nom d’usage',
  prenom: 'Prénom',
  dateNaissance: 'Date de naissance',
  dateNaissanceEstimation: 'Date de naissance estimée',
  lieuNaissance: 'Lieu de naissance',
  paysNaissance: 'Pays de naissance',
  nationalite: 'Nationalité',
  denominationSociale: 'Dénomination sociale',
  nomAutreTypeRegistre: 'Nom de l’autre registre',
  lienAutrePp: 'Lien avec une autre personne physique',
  lienAutrePm: 'Lien avec une autre personne morale',
  typeRelation: 'Type de relation',
  typeOperation: 'Type d’opération',
  refInterne: 'Référence interne',
  numIdPro: 'Identifiant professionnel',
  typeVoie: 'Type de voie',
  nomVoie: 'Nom de la voie',
  complementNumero: 'Complément de numéro',
  numero: 'Numéro',
  libelle: 'Libellé',
  iban: 'IBAN',
  bic: 'BIC',
  _text: 'Texte',
};

function nodeLabel(node: SarSpecNodeDto, formatKey: string): string {
  if (node.label?.trim()) return node.label;
  const fallback = formatKey.startsWith('tracfin:') ? tracfinLabels[node.name] : undefined;
  if (fallback) return fallback;
  const words = node.name
    .replaceAll('_', ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
  return words.replace(/^./, (first) => first.toUpperCase());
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
      fact: node.fact,
      label: nodeLabel(node, dto.format_key),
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
        pattern: node.pattern || null,
        fractionDigits: node.fraction_digits ?? null,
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

function adaptFactCodeList(dto: SarFactCodeListDto): SarCodeList {
  const unknownCode = dto.unknown_code || null;
  const codes = dto.codes.map((c) => ({ code: c.code, label: c.label }));
  return {
    name: dto.name,
    codes: codes.filter((c) => c.code !== unknownCode),
    unknown: codes.find((c) => c.code === unknownCode) ?? null,
    otherCodes: dto.other_codes ?? [],
  };
}

const factSourceNature = {
  copied: 'copied',
  judgment: 'judgment',
  format_parameter: 'setting',
  computed: 'computed',
  narrative: 'analyst',
} as const satisfies Record<NonNullable<SarFactNodeDto['source']>, SarFieldNature>;

/**
 * The Fact schema as the generic schema the SAR components render. Facts carry a generic key and label, but a node's
 * `name` stays the Format slot (`field_name`) so every read and write keeps its concrete Format path.
 */
export function adaptSarFactSchema(dto: SarFactSchemaDto): SarSchema {
  const codeLists = new Map(
    Object.entries(dto.code_lists ?? {}).map(([name, list]) => [name, adaptFactCodeList(list)]),
  );
  const fields: SarSchemaField[] = [];
  const nodes: Record<string, SarSchemaNode> = {};

  function adaptNode(node: SarFactNodeDto): SarSchemaNode {
    const max = node.max ?? null;
    const base: SarSchemaNodeBase = {
      name: node.field_name || node.template.split('.').at(-1)?.replace('[]', '') || node.template,
      template: node.template,
      fact: node.key || undefined,
      label: node.label || node.field_name || node.template,
      required: node.kind === 'fact' ? (node.required ?? node.min > 0) : node.min > 0,
      repeatable: node.repeatable ?? (max === null || max > 1),
      maxItems: max,
      exported: node.exported ?? true,
    };
    if (node.kind === 'fact') {
      const field: SarSchemaField = {
        ...base,
        kind: 'field',
        description: node.description || null,
        type: node.type === 'reference' ? 'ref' : (node.type ?? 'string'),
        nature: node.source ? factSourceNature[node.source] : 'copied',
        editable: node.editable ?? false,
        minLength: node.min_length || null,
        maxLength: node.max_length || null,
        pattern: node.pattern || null,
        fractionDigits: node.fraction_digits ?? null,
        codeList: (node.code_list && codeLists.get(node.code_list)) || null,
        codeOrText: node.code_or_text ?? false,
        refOrText: node.ref_or_text ?? false,
        refTargets: node.ref_targets ?? [],
        otherPrecision: node.other_precision_template || null,
        precisionOf: null,
      };
      fields.push(field);
      nodes[field.template] = field;
      return field;
    }
    const group: SarSchemaGroup = {
      ...base,
      kind: 'group',
      itemsEditable: node.items_editable ?? false,
      children: (node.children ?? []).map(adaptNode),
    };
    nodes[group.template] = group;
    return group;
  }

  const sections = dto.sections.map(adaptNode);
  for (const field of fields) {
    const precision = field.otherPrecision ? nodes[field.otherPrecision] : undefined;
    if (precision?.kind === 'field') precision.precisionOf = field.template;
  }
  return { formatKey: dto.format_key ?? '', sections, fields, nodes };
}

export function sarInputTextField(schema: SarSchema): SarSchemaField | null {
  return schema.fields.find((f) => f.nature === 'analyst') ?? null;
}

/** In an optional group, only the server knows which settings are missing. */
export function sarAlwaysRequiredSettings(nodes: SarSchemaNode[]): SarSchemaField[] {
  return nodes
    .filter((node) => node.required)
    .flatMap((node) =>
      node.kind === 'group' ? sarAlwaysRequiredSettings(node.children) : node.nature === 'setting' ? [node] : [],
    );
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
