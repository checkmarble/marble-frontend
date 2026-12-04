---
paths:
  - "packages/app-builder/src/routes/ressources/**"
  - "packages/app-builder/src/server-fns/**"
---

# Server endpoints

- Pick by what it returns: anything React Query calls is a `createServerFn` in `server-fns/{domain}.ts` (`GET` for simple reads, `POST` for mutations and for reads with large or structured input); downloads, streams and file responses are resource file routes under `routes/ressources/`, authenticated with `server: { middleware: [authMiddleware], handlers }`.
- Clients call through `useServerFn`, which follows a thrown redirect and resolves `undefined`; a bare call only rejects.
- `setResponseStatus` / `setCookie` / `setResponseHeader` apply to the request that ran the server fn: the SSR document when a loader runs it on a document load (cookies always, other headers only on a 2xx), otherwise the RPC response. Headers every document needs belong in a request middleware (`middlewares/security-headers.ts`).
- Redirect with a typed `throw redirect({ to, params })`; `{ href }` only when no typed route fits (external URL, forwarded `Location`, URL built from request data).
- Translate server-side with `getFixedT(request, ns)` from `services/i18n/i18next.server`.
