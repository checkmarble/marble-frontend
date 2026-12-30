---
paths:
  - "packages/**/*.spec.ts"
  - "packages/**/*.spec.tsx"
  - "packages/**/*.test.ts"
  - "packages/**/*.test.tsx"
---

# Tests

- A test guards data treatment or a utility function. Restyling, rewording or moving an element must never break one, so don't assert on markup, displayed text, layout, focus or scrolling. If a test only checks what is displayed, delete it.
- Prefer a `.spec.ts` on a pure function. Render a component only for what a function can't show: what is sent to the server, or a user's edit surviving a failure, a conflict or an undo.
- Find an element by a fixed `data-test` value, never by label, role and name, visible text, placeholder, translation key, class or position. Add the attribute to the component when it is missing: `data-test="sar-analysis-replace"`.
- For repeated elements, keep the `data-test` value fixed and put the record's id in a second attribute (`data-test="sar-object-select" data-sar-object={id}`), or search `within` a parent that has one.
- In Vitest, call `configure({ testIdAttribute: 'data-test' })` from `@testing-library/react` at the top of the spec, then use `getByTestId`. In Playwright, use `page.locator('[data-test="…"]')`.
- `data-testid` and label lookups in older tests are debt, not precedent.
