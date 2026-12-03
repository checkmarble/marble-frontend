# Common Patterns

Cross-cutting conventions in `packages/app-builder/src`.

## Query state in JSX

Use ts-pattern: `match(query).with({ isPending: true }, …).with({ isError: true }, …).with({ isSuccess: true }, ({ data }) => …).exhaustive()`. See `components/CustomerKpis/CustomerKpis.tsx`.

## Permissions, entitlements and feature flags

Three kinds of gate, kept apart:

- **Permissions** (what the user's role allows): `can<Action>(user)` predicates in `services/permissions.ts`, e.g. `canEditList(user)`.
- **Entitlements** (what the organization's licence allows): `has<Feature>Entitlement(entitlements)` predicates in `services/entitlements.ts`, e.g. `hasWorkflowsEntitlement(entitlements)`.
- **Feature flags** (whether a feature in rollout is switched on for the organization): see [Feature flags](#feature-flags).

Add new gates to the matching file, not inline, and never write a `can…` or `has…Entitlement` predicate that checks both. A page gated by both gets one `canOpen<Page>(user, entitlements)` in `services/navigation-access.ts`, used by its navigation entry and its loader redirect (`canOpenAnalytics`); `services/settings-access.ts` composes the settings pages the same way. Call the predicates in the loader and return the results under the predicate's name (`canEditList: canEditList(user)`), flat or grouped under `permissions` / `entitlements`, never one object holding both. The `_builder` layout returns the organization's `entitlements` as is: read it with `useBuilderLayoutData()` and a `has…Entitlement` predicate.

Entitlement levels are `FeatureAccessLevelDto` (`'allowed' | 'test' | 'restricted' | 'missing_configuration'`, from `marble-api/generated/feature-access-api`), and `isEntitled(level)` means `allowed` or `test`. Pass a level around as `<feature>Entitlement` (or `entitlement`). When the level is not `allowed`, show `<Nudge kind={entitlement} content={t(…)} />` (`components/Settings/Users/CreateUser.tsx`).

### Feature flags

Organization flags come from the backend (`GET /feature-flags/organization`) as `FeatureFlags`, a `Record<FeatureFlag, boolean>` (`models/feature-flags.ts`). The backend enforces each flag on its own endpoints, so the frontend gates what it shows: the loader redirect, the navigation or settings entry, and the component. Server fns carry no flag check.

- In a loader: `getOrganizationFeatureFlags(context.api)` (`server/feature-flags.ts`) inside the loader's `Promise.all`; each call is one request, and a failed one returns every flag off. A page behind a flag redirects when it is off ([routing-guide.md](routing-guide.md#loaders-repo-specifics)).
- In a component under `_builder`: `useFeatureFlag('ROLE_BINDING_CAVEATS')` (`services/feature-flags.tsx`); the layout already loaded the flags (`components/Settings/Users/UserRoleSelector.tsx`).
- In an access composer: take `featureFlags: FeatureFlags` as an argument and read `featureFlags.X` beside the permission and entitlement checks (`getSettingsAccess` in `services/settings-access.ts`). Flags stay out of `can…` and `has…Entitlement` predicates.
- Adding a flag: put its backend name in `featureFlagNames`, `noFeatureFlags` and `adaptFeatureFlags` (`models/feature-flags.ts`). Removing one: delete it there and let type-check list the call sites.

Env-var flags cover a frontend-only toggle that an operator sets per deployment: the variable holds `all` or a comma-separated list of organization ids, read with `useIsFlagActive('X')` (`utils/hooks/use-feature-flag.ts`) or `isFlagActive(getServerEnv('X'), orgId)` (`utils/environment.ts`). Declare a new one in `utils/environment.ts` (zod schema, `ServerEnvVars`, `ClientEnvVars` and `getClientEnvVars`) and in `.env.example`. Reference: `AI_RULE_CATALOG_ENABLED` in `components/Scenario/Rules/AiRuleCatalogSelect.tsx`.

## Utilities

- `tryCatch` (`@app-builder/utils/tryCatch`) returns `{ ok: true, value } | { ok: false, error: Error }`, or a `Promise` of that when given an async function or a promise. Never use radash `tryit`.
- Transform data with remeda (`import * as R from 'remeda'`). For multi-select state, use radash's `toggle(list, item)`.

## i18n

- `t()` keys are strictly type-checked against `locales/en/` via `services/i18n/i18next.d.ts`. Pass namespaces as an array (`useTranslation(['cases', 'common'])`) when using namespace-prefixed keys (`'cases:...'`). For dynamic keys over a finite union, use a typed lookup map (`as const` or `ParseKeys<[...]>`), and pass `{ defaultValue }` only for open runtime keys from external/backend payloads.
- Namespace ids are the camelCase keys in `services/i18n/resources/en.ts`, so `continuousScreening` maps to `continuous-screening.json`. Adding keys or namespaces: `.claude/rules/i18n.md`.
- On the server (server fn handler or function middleware): `const t = await getFixedT(getRequest(), ['common', 'cases'])`, with `getFixedT` from `@app-builder/services/i18n/i18next.server` and `getRequest` from `@tanstack/react-start/server` (`addRuleSnoozeFn` in `server-fns/cases.ts`).

## Icons

Render with `<Icon icon="delete" className="size-5" />` from `ui-icons` and type icon props as `IconName`. To add an icon, put a mono SVG in `packages/ui-icons/svgs/icons` and run `bun run -F ui-icons generate-icons`. Multicolour marks go in `svgs/logos` and render with `<Logo logo=… />`. For RTL, see [styling-guide.md](styling-guide.md#rtl).

## Toasts

The calling component toasts with `toast` from `react-hot-toast`:

```tsx
await mutation.mutateAsync(value)
  .then((res) => {
    if (res && 'error' in res) return toast.error(t('common:errors.list.duplicate_list_name'));
    onSuccess();
  })
  .catch(() => toast.error(t('common:errors.unknown')));
```

- Expected failures are **returned** (`{ error: '<code>' }`), not thrown. `res` is `undefined` after any server-side redirect: the success redirect, but also `authMiddleware`'s sign-in redirect when the session expired ([data-fetching.md](data-fetching.md)). Keep the code after it redirect-safe (no navigation); a mutation that doesn't redirect on success returns an explicit value to check.
- Exception: data-model table mutations throw `getTableMutationError(error, t)`. The hook's `onError` checks `isTableMutationError` and toasts `formatTableMutationError(error)`. See `editSemanticTableFn` (`server-fns/data.ts`) and `queries/data/edit-semantic-table.ts`.
- Toast before a server redirect: `await setToast({ type: 'error', message: t(…) })` (`@app-builder/services/toast.server`), then `throw redirect(…)`. Server-only: call it in a `createServerFn` handler (a loader's included), a function middleware or `*.server.ts`, never in the isomorphic `loader:` itself. In a loader, also set `preload: false` on the route, or a link hover stores the toast early ([data-fetching.md](data-fetching.md)). Always pass a pre-translated `message`.

## Dates and numbers

Helpers are in `@app-builder/utils/format`.

- Locale: `useFormatLanguage()`, set by the root loader so SSR and hydration agree; never `i18n.language`, `navigator.language` or `toLocale*()` in render (old code does). It is a plain string: don't switch exhaustively on it.
- In components, `useFormatDateTime()` applies the user's locale **and timezone**. `formatDateTimeWithoutPresets(ts, { language, … })` ignores the timezone unless you pass `timeZone: useFormatTimezone()`.
- `formatNumber`, `formatPercentage`, `formatDuration` and `formatDateRelative` take the `language`. For date-fns, pass `locale: getDateFnsLocale(language)` (`services/i18n/i18n-config`).
