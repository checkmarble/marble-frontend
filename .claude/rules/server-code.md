---
paths:
  - "packages/app-builder/src/server-fns/**"
  - "packages/app-builder/src/server/**"
  - "packages/app-builder/src/routes/**"
  - "packages/app-builder/src/queries/**"
  - "packages/app-builder/src/middlewares/**"
---

# Server code

- In a `try/catch` around API calls, re-throw redirects first: `if (isRedirect(error)) throw error;` (`@tanstack/react-router`). A 401 that can't be refreshed throws one from inside the API call.
- `useServerFn` catches a thrown redirect, navigates, and resolves with `undefined`, so `mutateAsync().then((res) => …)` must accept `undefined`. A bare call outside React Query only rejects.
- `**/*.server.*`, `src/server/**` and `@tanstack/react-start/server` are server-only (`importProtection` in `vite.config.ts`). Import their values only in code the build strips from the client: a `createServerFn` `.handler()`, a middleware `.server()`, a route's `server: { handlers, middleware }`, or `createIsomorphicFn().server()`. Elsewhere, import types only. `dev` only mocks a violating import; `build` fails on it.
- Organization feature flags gate only what the UI shows: the loader redirect (`getOrganizationFeatureFlags(context.api)`), the navigation or settings entry, and the component (`useFeatureFlag`). The backend enforces each flag, so server fns carry no flag check, and flags stay out of `can…` and `has…Entitlement` predicates.
- `setResponseStatus`, `setCookie` and `setResponseHeader` apply to the request that ran the server fn: the SSR document when a loader calls it on a document load (cookies always, other headers only on a 2xx), otherwise the RPC response. Headers every document needs go in a request middleware (`middlewares/security-headers.ts`).
