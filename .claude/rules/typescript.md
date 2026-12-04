---
paths:
  - "packages/**/*.ts"
  - "packages/**/*.tsx"
---

# TypeScript

- Biome blocks `any`, casts through `unknown` and direct `process.env` reads. The files `biome.json` exempts are debt, not precedent. A plain `as` hides type errors too: narrow the value, fix its type, or use `satisfies`.
- Generated `marble-api` enums are type-only unions. Declare a runtime list with `exhaustiveUnionList<U>()([...])` (`utils/types.ts`) so a missing member fails type-check.
- `assertNever` logs and returns; it doesn't throw. Keep the fallback after it, even where the editor greys it out.
- Callouts and banners: `Callout` with `color`/`variant`/`icon`. `CalloutV2` is only for the neutral purple tip aside.
