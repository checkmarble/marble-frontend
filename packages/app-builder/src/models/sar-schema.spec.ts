import { type SarFactSchemaDto } from 'marble-api';
import { describe, expect, it } from 'vitest';
import { factSchemaDto, specDto } from './sar-fixtures';
import {
  adaptSarFactSchema,
  adaptSarSchema,
  type SarSchema,
  type SarSchemaField,
  type SarSchemaGroup,
  type SarSchemaNode,
} from './sar-schema';

const schema = adaptSarSchema(specDto);

function nodeAt(template: string): SarSchemaNode {
  const found = schema.nodes[template];
  if (!found) throw new Error(`no node ${template}`);
  return found;
}

function groupAt(template: string): SarSchemaGroup {
  const node = nodeAt(template);
  if (node.kind !== 'group') throw new Error(`${template} is a field`);
  return node;
}

function fieldAt(template: string): SarSchemaField {
  const node = nodeAt(template);
  if (node.kind !== 'field') throw new Error(`${template} is a group`);
  return node;
}

describe('adaptSarSchema on the TRACFIN 1.4.0 spec', () => {
  it('describes the sections, repeatable groups and fields, and leaves identifier nodes out', () => {
    expect(schema.formatKey).toBe('tracfin:FR:1.4.0');
    expect(schema.sections.map((s) => [s.template, s.label])).toEqual([
      ['organisme', 'Organisme déclarant'],
      ['declarant', 'Déclarant'],
      ['contact', 'Contact'],
      ['context', 'Contexte et périmètre de la déclaration'],
      ['analyse', 'Analyse des faits'],
      ['personnes', 'Personnes'],
      ['operations', 'Opérations'],
      ['work', 'Travail (non exporté)'],
    ]);
    expect(groupAt('work').exported).toBe(false);
    expect(fieldAt('personnes.pp[].etatCivil.dateNaissance').label).toBe('Date de naissance');

    const persons = groupAt('personnes.pp[]');
    expect(persons).toMatchObject({ repeatable: true, maxItems: 30, itemsEditable: true, label: 'Personne physique' });
    expect(persons.children.map((c) => c.template)).not.toContain('personnes.pp[].id');

    const directors = groupAt('personnes.pm[].dirigeant[]');
    expect(directors.repeatable).toBe(true);
    expect(directors.itemsEditable).toBe(true);
    expect(fieldAt('personnes.pm[].dirigeant[].idPersonne')).toMatchObject({
      type: 'ref',
      refTargets: ['personnes.pp[]', 'personnes.pm[]', 'personnes.pnc[]'],
    });

    expect(groupAt('operations.operation[]').itemsEditable).toBe(false);
    expect(groupAt('personnes').repeatable).toBe(false);

    expect(fieldAt('personnes.pp[].etatCivil.prenom[]')).toMatchObject({ repeatable: true, maxItems: 5 });
    expect(fieldAt('context.natureSoupcon.cadreLegal[]')).toMatchObject({ repeatable: true, required: true });

    expect(fieldAt('analyse').editable).toBe(false);
    expect(fieldAt('operations.montantTotal').editable).toBe(true);
    expect(fieldAt('operations.operation[].montantTotal').editable).toBe(false);
    expect(fieldAt('declarant.coordonnees.nom').editable).toBe(true);
  });

  it('separates the unknown code of a code list and ties its other codes to their precision field', () => {
    const sex = fieldAt('personnes.pp[].etatCivil.sexe').codeList;
    expect(sex?.unknown).toEqual({ code: 'SEX3', label: 'Inconnu' });
    expect(sex?.codes).toEqual([
      { code: 'SEX1', label: 'H' },
      { code: 'SEX2', label: 'F' },
    ]);
    expect(fieldAt('personnes.pp[].implication').codeList?.unknown).toBeNull();

    const subCategory = fieldAt('personnes.pp[].lienAutrePp[].typeRelation[].sousCategorieRelation');
    expect(subCategory.codeList?.otherCodes).toContain('TLP56');
    expect(subCategory.otherPrecision).toBe('personnes.pp[].lienAutrePp[].typeRelation[].sousCategorieRelationAutre');
    expect(fieldAt('personnes.pp[].lienAutrePp[].typeRelation[].sousCategorieRelationAutre').precisionOf).toBe(
      subCategory.template,
    );
    expect(fieldAt('personnes.pp[].etatCivil.sexe').otherPrecision).toBeNull();
  });
});

describe('adaptSarFactSchema', () => {
  const dto: SarFactSchemaDto = {
    format_key: 'tracfin:FR:1.4.0',
    code_lists: {
      sex: {
        name: 'sex',
        unknown_code: 'SEX3',
        codes: [
          { code: 'SEX1', label: 'H' },
          { code: 'SEX2', label: 'F' },
          { code: 'SEX3', label: 'Inconnu' },
        ],
      },
      rel_sub: {
        name: 'rel_sub',
        other_codes: ['TLP56'],
        codes: [
          { code: 'TLP54', label: 'Family' },
          { code: 'TLP56', label: 'Other' },
        ],
      },
    },
    sections: [
      {
        kind: 'group',
        key: 'reporting_institution',
        field_name: 'organisme',
        template: 'organisme',
        label: 'Reporting institution',
        min: 1,
        max: 1,
        children: [
          {
            kind: 'fact',
            key: 'institution_code',
            field_name: 'code',
            template: 'organisme.code',
            label: 'Code',
            min: 1,
            max: 1,
            source: 'format_parameter',
            editable: false,
            pattern: '^[0-9]+$',
          },
        ],
      },
      {
        kind: 'group',
        key: 'persons',
        template: 'personnes',
        min: 1,
        max: 1,
        children: [
          {
            kind: 'group',
            key: 'natural_person',
            field_name: 'pp',
            template: 'personnes.pp[]',
            label: 'Natural person',
            min: 0,
            max: 30,
            items_editable: true,
            children: [
              {
                kind: 'fact',
                key: 'sex',
                field_name: 'sexe',
                template: 'personnes.pp[].sexe',
                label: 'Sex',
                min: 0,
                max: 1,
                required: true,
                source: 'copied',
                editable: true,
                code_list: 'sex',
              },
              {
                kind: 'fact',
                key: 'relation_sub',
                template: 'personnes.pp[].sousCategorie',
                min: 0,
                max: 1,
                source: 'judgment',
                editable: true,
                code_list: 'rel_sub',
                other_precision_template: 'personnes.pp[].sousCategorieAutre',
              },
              {
                kind: 'fact',
                key: 'relation_sub_other',
                field_name: 'sousCategorieAutre',
                template: 'personnes.pp[].sousCategorieAutre',
                label: 'Other precision',
                min: 0,
                max: 1,
                editable: true,
                min_length: 2,
                max_length: 200,
              },
              {
                kind: 'fact',
                key: 'linked_person',
                field_name: 'idPersonne',
                template: 'personnes.pp[].idPersonne',
                label: 'Linked person',
                type: 'reference',
                min: 0,
                max: null,
                ref_targets: ['personnes.pp[]'],
                ref_or_text: true,
              },
            ],
          },
        ],
      },
      {
        kind: 'group',
        key: 'work',
        field_name: 'work',
        template: 'work',
        label: 'Work',
        min: 0,
        max: 1,
        exported: false,
        children: [
          {
            kind: 'fact',
            key: 'total',
            field_name: 'montant',
            template: 'work.montant',
            label: 'Total',
            type: 'decimal',
            min: 0,
            max: 1,
            source: 'computed',
            fraction_digits: 2,
          },
          {
            kind: 'fact',
            key: 'analysis',
            field_name: 'analyse',
            template: 'work.analyse',
            label: 'Analysis',
            min: 0,
            max: 1,
            source: 'narrative',
            editable: false,
          },
        ],
      },
    ],
  };

  const facts = adaptSarFactSchema(dto);

  it('maps groups, facts, sources, constraints, code lists and precision links', () => {
    expect(facts.formatKey).toBe('tracfin:FR:1.4.0');
    expect(facts.sections.map((s) => [s.name, s.label, s.exported])).toEqual([
      ['organisme', 'Reporting institution', true],
      ['personnes', 'personnes', true],
      ['work', 'Work', false],
    ]);

    expect(facts.nodes['personnes.pp[]']).toMatchObject({
      kind: 'group',
      fact: 'natural_person',
      repeatable: true,
      maxItems: 30,
      itemsEditable: true,
    });
    expect(fieldOf(facts, 'organisme.code')).toMatchObject({ nature: 'setting', pattern: '^[0-9]+$', required: true });
    expect(fieldOf(facts, 'work.montant')).toMatchObject({ nature: 'computed', type: 'decimal', fractionDigits: 2 });
    expect(fieldOf(facts, 'work.analyse')).toMatchObject({ nature: 'analyst', editable: false });
    expect(fieldOf(facts, 'personnes.pp[].idPersonne')).toMatchObject({
      type: 'ref',
      repeatable: true,
      maxItems: null,
      refTargets: ['personnes.pp[]'],
      refOrText: true,
    });

    const sex = fieldOf(facts, 'personnes.pp[].sexe');
    expect(sex).toMatchObject({ required: true, nature: 'copied', editable: true });
    expect(sex.codeList).toEqual({
      name: 'sex',
      unknown: { code: 'SEX3', label: 'Inconnu' },
      codes: [
        { code: 'SEX1', label: 'H' },
        { code: 'SEX2', label: 'F' },
      ],
      otherCodes: [],
    });

    const rel = fieldOf(facts, 'personnes.pp[].sousCategorie');
    expect(rel).toMatchObject({
      name: 'sousCategorie',
      label: 'personnes.pp[].sousCategorie',
      nature: 'judgment',
      otherPrecision: 'personnes.pp[].sousCategorieAutre',
    });
    expect(rel.codeList?.otherCodes).toEqual(['TLP56']);
    expect(fieldOf(facts, 'personnes.pp[].sousCategorieAutre')).toMatchObject({
      precisionOf: 'personnes.pp[].sousCategorie',
      minLength: 2,
      maxLength: 200,
    });
  });
});

describe('Fact schema parity with the format spec', () => {
  // `fact-schema.tracfin.json` is `json.Marshal(core.BuildSchema(spec))` from marble-backend for TRACFIN 1.4.0, the
  // body of `GET /sar-formats/{format_key}/fact-schema`. Regenerate it whenever the backend schema changes.
  const facts = adaptSarFactSchema(factSchemaDto);
  // The Fact schema gives a relation category only the category codes; the format spec lists every TLP code there.
  const categoryOnly = (template: string) => template.endsWith('.typeRelation[].categorieRelation');

  const shape = (field: SarSchemaField, withCodes: boolean) => ({
    template: field.template,
    type: field.type,
    repeatable: field.repeatable,
    required: field.required,
    maxItems: field.maxItems,
    maxLength: field.maxLength,
    refTargets: field.refTargets,
    otherPrecision: field.otherPrecision,
    precisionOf: field.precisionOf,
    unknown: field.codeList?.unknown?.code ?? null,
    codes: withCodes ? (field.codeList?.codes.map((c) => c.code) ?? null) : undefined,
    otherCodes: withCodes ? (field.codeList?.otherCodes ?? null) : undefined,
  });

  it('keeps the sections, their order and every field of the format', () => {
    expect(facts.formatKey).toBe(schema.formatKey);
    expect(facts.sections.map((s) => s.template)).toEqual(schema.sections.map((s) => s.template));
    expect(facts.fields.map((f) => f.template)).toEqual(schema.fields.map((f) => f.template));
  });

  it('keeps repeats, types, references, constraints, Code lists and the Unknown and Other precision rules', () => {
    const fromFacts = facts.fields.map((f) => shape(f, !categoryOnly(f.template)));
    const fromSpec = schema.fields.map((f) => shape(f, !categoryOnly(f.template)));
    expect(fromFacts).toEqual(fromSpec);
  });

  it('narrows a relation category to the category codes', () => {
    const relationCategories = facts.fields.filter((f) => categoryOnly(f.template));
    expect(relationCategories).toHaveLength(9);
    for (const field of relationCategories) {
      expect(field.codeList?.codes.map((c) => c.code)).toEqual(['TLP54', 'TLP53', 'TLP57', 'TLP52', 'TLP55', 'TLP56']);
    }
  });
});

function fieldOf(target: SarSchema, template: string): SarSchemaField {
  const node = target.nodes[template];
  if (node?.kind !== 'field') throw new Error(`no field ${template}`);
  return node;
}
