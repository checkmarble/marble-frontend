import { type ScreeningQuery } from '@app-builder/models/screening';
import { describe, expect, it } from 'vitest';
import { getRefineSearchDefaultValues, hasSearchCriteria } from './refine-search-form';

describe('getRefineSearchDefaultValues', () => {
  it.each<{ title: string; query?: ScreeningQuery; entityType: string; fields: Record<string, string> }>([
    {
      title: 'starts from the searched type and fields',
      query: { schema: 'Person', properties: { name: ['Vladimir Putin'], birthDate: ['1952-10-07'] } },
      entityType: 'Person',
      fields: { name: 'Vladimir Putin', birthDate: '1952-10-07', nationality: '', passportNumber: '', address: '' },
    },
    {
      title: 'leaves the name empty when the search had none',
      query: { schema: 'Organization', properties: { registrationNumber: ['123'] } },
      entityType: 'Organization',
      fields: { name: '', country: '', registrationNumber: '123', address: '' },
    },
    {
      title: 'keeps the registration number of a vehicle, stored as an airplane',
      query: { schema: 'Airplane', properties: { name: ['Eclipse'], registrationNumber: ['1'] } },
      entityType: 'Vehicle',
      fields: { name: 'Eclipse', registrationNumber: '1' },
    },
    { title: 'is empty without a request', entityType: 'Thing', fields: { name: '' } },
  ])('$title', ({ query, entityType, fields }) => {
    const request = query ? { threshold: 70, limit: 10, queries: { q: query } } : null;

    expect(getRefineSearchDefaultValues({ id: 'screening', request })).toEqual({
      screeningId: 'screening',
      entityType,
      fields,
    });
  });
});

describe('hasSearchCriteria', () => {
  it.each([
    [{ name: '', registrationNumber: '123' }, true],
    [{ name: '  ', registrationNumber: '' }, false],
  ])('%o: %s', (fields, expected) => {
    expect(hasSearchCriteria(fields)).toBe(expected);
  });
});
