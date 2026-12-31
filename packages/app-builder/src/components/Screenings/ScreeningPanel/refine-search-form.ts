import { SEARCH_ENTITIES, type SearchableSchema } from '@app-builder/constants/screening-entity';
import { isKnownEntitySchema, type Screening, type ScreeningQuery } from '@app-builder/models/screening';
import { type RefineSearchInput, refineSearchSchema } from '@app-builder/server-fns/screenings';
import * as R from 'remeda';
import { mergeVehicleSchemas } from '../group-screening-queries';
import { setAdditionalFields } from '../set-additional-fields';

type RefineSearchFormValues = {
  screeningId: string;
  entityType: SearchableSchema;
  fields: Record<string, string>;
};

function getSearchableSchema(schema: ScreeningQuery['schema'] | undefined): SearchableSchema {
  const searchedSchema = schema && mergeVehicleSchemas(schema);
  return searchedSchema && isKnownEntitySchema(searchedSchema, R.keys(SEARCH_ENTITIES)) ? searchedSchema : 'Thing';
}

export function getRefineSearchDefaultValues(screening: Pick<Screening, 'id' | 'request'>): RefineSearchFormValues {
  const queries = Object.values(screening.request?.queries ?? {});
  const query = queries.find((q) => q.properties['name']?.[0]) ?? queries[0];
  const entityType = getSearchableSchema(query?.schema);

  return {
    screeningId: screening.id,
    entityType,
    fields: setAdditionalFields(
      SEARCH_ENTITIES[entityType].fields,
      R.mapValues(query?.properties ?? {}, (values) => values[0]),
    ),
  };
}

export function hasSearchCriteria(fields: RefineSearchFormValues['fields']): boolean {
  return Object.values(fields).some((value) => value.trim() !== '');
}

export function buildRefineSearchInput({ fields, ...values }: RefineSearchFormValues): RefineSearchInput {
  return refineSearchSchema.parse({ ...values, fields: R.mapValues(fields, (value) => value.trim()) });
}
