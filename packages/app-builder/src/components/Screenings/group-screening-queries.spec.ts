import { adaptScreening, type ScreeningQuery } from '@app-builder/models/screening';
import { type ScreeningDto, type ScreeningQueryDto } from 'marble-api';
import { describe, expect, it } from 'vitest';
import { groupScreeningQueries } from './group-screening-queries';

function groupDtoQueries(...queries: ScreeningQueryDto[]) {
  const dto: ScreeningDto = {
    id: 'screening',
    decision_id: 'decision',
    config: { name: 'Screening' },
    status: 'in_review',
    request: {
      threshold: 65,
      limit: 30,
      search_input: { queries: Object.fromEntries(queries.map((query, i) => [`q${i}`, query])) },
    },
    partial: false,
    is_manual: true,
    matches: [],
  };
  return groupScreeningQueries(adaptScreening(dto).request?.queries ?? {});
}

function lexisQuery(topics: string[][]): ScreeningQueryDto {
  return {
    schema: 'Person',
    properties: { name: ['voldemor'] },
    filters: { topics },
    params: { include_datasets: ['lexisnexis'] },
  };
}

describe('groupScreeningQueries', () => {
  it('merges the queries LexisNexis runs for each category, in the usual category order', () => {
    expect(
      groupDtoQueries(
        lexisQuery([['other']]),
        lexisQuery([['adverse_media']]),
        lexisQuery([['pep'], ['filter.alive'], ['pep.kind.primary']]),
        lexisQuery([['sanctions']]),
        {
          schema: 'Person',
          properties: { name: ['voldemor'] },
          filters: null,
          params: { include_datasets: ['custom_list'] },
        },
      ),
    ).toEqual([
      {
        schema: 'Person',
        properties: { name: ['voldemor'] },
        categories: ['sanctions', 'peps', 'adverse-media', 'third-parties', 'custom'],
      },
    ]);
  });

  it('keeps one entry per searched name, without categories when the query carries none, as with OpenSanctions', () => {
    const openSanctionsQuery: ScreeningQueryDto = {
      schema: 'Person',
      properties: { name: ['tom riddle'] },
      filters: null,
      params: null,
    };

    expect(
      groupDtoQueries(lexisQuery([['sanctions']]), openSanctionsQuery).map(({ properties, categories }) => [
        properties['name'],
        categories,
      ]),
    ).toEqual([
      [['voldemor'], ['sanctions']],
      [['tom riddle'], []],
    ]);
  });

  it('merges airplane and vessel queries into one vehicle, whatever the order of their properties', () => {
    const queries: Record<string, ScreeningQuery> = {
      airplane: { schema: 'Airplane', properties: { name: ['Eclipse'], registrationNumber: ['1'] } },
      vessel: { schema: 'Vessel', properties: { registrationNumber: ['1'], name: ['Eclipse'] } },
    };

    expect(groupScreeningQueries(queries)).toEqual([
      { schema: 'Vehicle', properties: { name: ['Eclipse'], registrationNumber: ['1'] }, categories: [] },
    ]);
  });
});
