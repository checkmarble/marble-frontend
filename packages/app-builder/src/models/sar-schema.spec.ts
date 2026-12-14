import { type SarSpecDto } from 'marble-api';
import { describe, expect, it } from 'vitest';
import specDto from './sar-fixtures/spec.tracfin.json';
import { adaptSarSchema, type SarSchemaField, type SarSchemaGroup, type SarSchemaNode } from './sar-schema';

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
