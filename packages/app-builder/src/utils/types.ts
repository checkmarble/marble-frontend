/**
 * Builds a list that must contain every member of union `U`. Use it for the runtime list of a generated
 * `marble-api` enum (a type-only union): a typed array or `as const satisfies` doesn't check completeness.
 * Order is caller-defined: TypeScript 7 sorts unions, so a positional tuple type is not stable.
 */
export function exhaustiveUnionList<U>() {
  return <const T extends readonly U[]>(values: [U] extends [T[number]] ? T : never): T => values;
}
