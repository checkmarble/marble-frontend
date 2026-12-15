import { type SarFactSchemaDto, type SarSpecDto } from 'marble-api';
import { describe, expect, it } from 'vitest';
import factSchemaDto from './sar-fixtures/schema.tracfin.json';
import specDto from './sar-fixtures/spec.tracfin.json';
import {
  adaptSarFactSchema,
  adaptSarSchema,
  type SarSchema,
  type SarSchemaField,
  type SarSchemaGroup,
  type SarSchemaNode,
} from './sar-schema';

const schema = adaptSarSchema(specDto as SarSpecDto);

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

const SCOPED_CODES: Record<string, string[]> = {
  relationship_category: ['TLP54', 'TLP53', 'TLP57', 'TLP52', 'TLP55', 'TLP56'],
};

describe('adaptSarFactSchema on the TRACFIN 1.4.0 Fact schema', () => {
  // Both fixtures come from marble-backend 0cd8013e (draft PR #2192): `dto.AdaptSarSpecDto` and `core.BuildSchema`.
  const facts = adaptSarFactSchema(factSchemaDto as SarFactSchemaDto);

  function shape(node: SarSchemaNode): unknown {
    const common = {
      name: node.name,
      template: node.template,
      required: node.required,
      repeatable: node.repeatable,
      maxItems: node.maxItems,
      exported: node.exported,
    };
    if (node.kind === 'group') {
      return { ...common, kind: node.kind, itemsEditable: node.itemsEditable, children: node.children.map(shape) };
    }
    return {
      ...common,
      kind: node.kind,
      type: node.type,
      nature: node.nature,
      editable: node.editable,
      minLength: node.minLength,
      maxLength: node.maxLength,
      pattern: node.pattern,
      fractionDigits: node.fractionDigits,
      codeOrText: node.codeOrText,
      refOrText: node.refOrText,
      refTargets: node.refTargets,
      otherPrecision: node.otherPrecision,
      precisionOf: node.precisionOf,
      hasCodeList: node.codeList !== null,
    };
  }

  it('preserves Format structure, paths, constraints and code lists including scoped lists', () => {
    expect(facts.formatKey).toBe(schema.formatKey);
    expect(facts.sections.map(shape)).toEqual(schema.sections.map(shape));
    expect(Object.keys(facts.nodes)).toEqual(Object.keys(schema.nodes));
    expect(fieldOf(facts, 'personnes.pp[].etatCivil.dateNaissance')).toMatchObject({
      fact: 'birth_date',
      name: 'dateNaissance',
    });
    expect(facts.sections[0]).toMatchObject({ label: 'Reporting institution', name: 'organisme' });
    checkCodeLists();
  });

  function checkCodeLists() {
    const scoped: string[] = [];
    for (const field of schema.fields) {
      const fromFacts = facts.nodes[field.template];
      if (fromFacts?.kind !== 'field' || !field.codeList || !fromFacts.codeList) continue;
      expect(fromFacts.codeList.unknown, field.template).toEqual(field.codeList.unknown);
      if (fromFacts.codeList.name === field.codeList.name) {
        expect(fromFacts.codeList.codes, field.template).toEqual(field.codeList.codes);
        expect(fromFacts.codeList.otherCodes, field.template).toEqual(field.codeList.otherCodes);
      } else {
        // A scoped list keeps only the codes, and "other" codes, of the full list that the fact allows.
        scoped.push(field.template);
        const allowed = field.codeList.codes.map((c) => c.code);
        const scopedCodes = fromFacts.codeList.codes.map((c) => c.code);
        expect(
          scopedCodes.every((code) => allowed.includes(code)),
          field.template,
        ).toBe(true);
        expect(scopedCodes, field.template).toEqual(SCOPED_CODES[fromFacts.codeList.name]);
        expect(
          fromFacts.codeList.otherCodes.every(
            (code) => field.codeList?.otherCodes.includes(code) && scopedCodes.includes(code),
          ),
          field.template,
        ).toBe(true);
      }
    }
    expect(fieldOf(facts, 'personnes.pp[].etatCivil.sexe').codeList?.unknown).toEqual({
      code: 'SEX3',
      label: 'Inconnu',
    });
    expect(fieldOf(facts, 'personnes.pp[].lienAutrePp[].typeRelation[].sousCategorieRelation').otherPrecision).toBe(
      'personnes.pp[].lienAutrePp[].typeRelation[].sousCategorieRelationAutre',
    );
    expect(scoped).toContain('personnes.pp[].lienAutrePersonneDejaDeclaree[].typeRelation[].categorieRelation');
  }
});

function fieldOf(target: SarSchema, template: string): SarSchemaField {
  const node = target.nodes[template];
  if (node?.kind !== 'field') throw new Error(`no field ${template}`);
  return node;
}
