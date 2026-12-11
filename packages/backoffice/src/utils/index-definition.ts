import { format } from 'sql-formatter';

// pg_get_indexdef returns one canonical line, so the PostgreSQL dialect is enough to pretty-print it.
export const formatIndexDefinition = (definition: string): string =>
  format(definition, { language: 'postgresql', keywordCase: 'upper', tabWidth: 2, expressionWidth: 80 });

// Maps Prism token types to design-system text colours. Tokens without a mapping keep the default colour.
export const INDEX_TOKEN_CLASSES: Partial<Record<string, string>> = {
  keyword: 'text-purple-primary',
  string: 'text-green-primary',
  number: 'text-orange-primary',
  function: 'text-blue-primary',
  comment: 'text-grey-secondary italic',
  operator: 'text-grey-secondary',
  punctuation: 'text-grey-secondary',
  builtin: 'text-blue-primary',
  boolean: 'text-orange-primary',
};
