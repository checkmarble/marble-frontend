import { type ScreeningCategory, type ScreeningQuery } from '@app-builder/models/screening';
import { orderScreeningCategories } from '@app-builder/models/screening-review';
import * as R from 'remeda';

export type ScreeningQueryGroup = Pick<ScreeningQuery, 'schema' | 'properties'> & { categories: ScreeningCategory[] };

/** The backend runs a vehicle search as one airplane query and one vessel query. */
export function mergeVehicleSchemas(schema: ScreeningQuery['schema']): ScreeningQuery['schema'] {
  return schema === 'Airplane' || schema === 'Vessel' ? 'Vehicle' : schema;
}

/** One entry per search the user made: the backend can split it into several queries with the same type and values. */
export function groupScreeningQueries(queries: Record<string, ScreeningQuery>): ScreeningQueryGroup[] {
  return R.pipe(
    R.values(queries),
    R.map((query) => ({ ...query, schema: mergeVehicleSchemas(query.schema) })),
    R.groupBy(({ schema, properties }) =>
      JSON.stringify([schema, R.sortBy(R.entries(properties), ([property]) => property)]),
    ),
    R.values(),
    R.map((group) => ({
      schema: group[0].schema,
      properties: group[0].properties,
      categories: orderScreeningCategories(group.flatMap(({ category }) => category ?? [])),
    })),
  );
}
