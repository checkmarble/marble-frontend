---
name: frontend-dev-guidelines
description: Use when writing or changing components, pages, loaders, server functions, React Query hooks, forms, tables, selects, menus, modals or panels in packages/app-builder or packages/ui-design-system. For AstBuilder/rule-builder work use ast-builder-developer.
---

# Frontend guidelines

Judgment calls the linters and type-check cannot make. Copy the nearest existing feature for structure; existing casts and legacy patterns are debt, not precedent.

## Data and caches

- Loaders stay read-only and cheap; `beforeLoad` is not cached and runs on hover preload.
- Two caches: React Query and loaders. `invalidateQueries` never re-runs a loader: after a mutation that changes loader data, `await router.invalidate()` when the next step needs it.
- Under `_builder`, org data comes from the `services/organization/` hooks and `useBuilderLayoutData()`; read them instead of refetching. Child loaders get parent data from the parent's `beforeLoad`; components wrap `useLoaderData({ from })` in `hooks/routes-layout-data.ts`.
- API logic used twice or reshaping data: `server/{domain}.ts` as `fn(api, args)` + a `models/` adapter; a one-off call may stay inline. Top-level code in `server-fns/*.ts` reaches the client bundle; keep server-only calls inside `.handler()`.
- Payload schema shared with a form: `schemas/{domain}.ts`; server-only: inline `.validator(z.object(...))`.
- Failures the UI explains: return `{ error: '<code>' as const }`; anything else throws. The calling component narrows and toasts (`react-hot-toast`, a translated message); the hook toasts only when every caller shows the same message.
- Query keys: inline arrays, domain first; export a key only when sibling hooks invalidate it.
- Permissions: compute `can…(user)` / `has…Entitlement(entitlements)` in the loader and return each flag under the predicate's name. A page gated by both gets one `canOpen<Page>(user, entitlements)` in `services/navigation-access.ts`, shared by nav and loader. A level that is not `allowed` renders `<Nudge>`.

## Routing

- A string URL: `useRouter().buildLocation({ to, params }).href`. Link to `/cases/s/$caseId` or `/m/$caseId` when the case type is known; client details use `params={clientDetailLinkParams(type, id)}`.
- Resource-route clients: `Response.json({ url })` or zip → `useDownloadFile`; an attachment body → `<Link reloadDocument>`.

## Components

- Compound components are namespace objects: `export const X = { Part: XPart }`.
- Custom children of a Radix `asChild` trigger accept `ref` and spread `...props` onto the DOM node, or the menu never opens and the tooltip has no anchor. `Button` has no `asChild`: style a `Link` with `CtaV2ClassName`.
- Tooltips: `Tooltip.Default`; `TooltipV2` only for raw Radix parts. Callouts: `Callout` with `color`/`variant`/`icon`; `CalloutV2` only for the neutral tip aside.
- Providers that may hold a falsy value: `useOptionalValue`, or wrap primitives in an object.
- JS-only controls: `disabled={!useHydrated()}`; browser-only widgets: `<ClientOnly fallback>`. Locale-dependent design-system output takes the value or locale as a prop.
- `memo()` only for measured hot spots. Branch on query state and unions with ts-pattern `match(...).exhaustive()`.

## Forms, modals, panels

- Split outer/inner: the inner component under `Modal.Content` / `Panel.Container` owns `useForm`, so each open resets it. Render it only after its query succeeds, `key`ed per entity.
- Validate with the server fn's payload schema (`.pick()` for subsets). Type `defaultValues` as the payload; keep `z.coerce` / `.optional()` / `.default()` out of form schemas instead of casting.
- `onSubmit` runs only after validation; make it async and await + catch inside. Read `form.state` only in handlers.
- `Button` defaults to `type="button"`: submit needs `type="submit"`, plus `form={id}` outside the form. `Panel.Footer` is a direct child of `Panel.Content`.
- `NumberInput` `onChange` gets a number, integers unless `decimalPrecision`, and clearing does not fire it.

## Tables, selects, menus

- Design-system `Table`/`useTable` for rows (striping, dark mode). `useVirtualTable` needs a `max-h-*` on `Table.Container`. With `rowLink`, interactive cells `onClick={(e) => e.stopPropagation()}`.
- `MenuCommand` closes on select only when controlled (`open` + `onOpenChange`); `persistOnSelect` / `onOpenChange` are captured at mount.
- cmdk filters on an Item's `value`: give each a unique searchable `value` and read the selection from the closure. Virtualized lists: `shouldFilter={false}`.

## Styling and text

- Surfaces: page `surface-page`; cards, modals, popovers, menus, panels `surface-card`; tooltips `surface-elevated`.
- Pixel spacing scale; `text-s` body, `text-l` titles. Hover on buttons and links: `enabled:hover:`. Directional icons: `rtl:rotate-180`. Animations: `--animate-*` + `@keyframes` in the tailwind preset.
- All UI text through `t()`. Dynamic keys: a typed lookup map; `defaultValue` only for backend-provided keys.

## Types

- Infer by default; annotate where a contract fixes the type. `adaptXxx(dto): Xxx` reads the API, `adaptXxxDto` / `adaptXxxBody` writes it.
- A runtime list of an API union: `exhaustiveUnionList<U>()([...])`; TS 7 sorts unions, so never derive tuples from them. Front-end-owned unions: `as const` array + `(typeof xs)[number]`.
