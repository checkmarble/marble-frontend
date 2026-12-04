# Backoffice

Internal operator console for Marble. Checkmarble staff use it to provision and administer customer organizations on a Marble backend.

It is never exposed to customers. Access requires a Marble user with the `MARBLE_ADMIN` role.

For the product brief (users, positioning, principles, planned surfaces), see [PRODUCT.md](./PRODUCT.md).

## Local setup

You need:

- a running Marble backend, reachable at `API_BASE_URL`;
- a user on that backend with the `MARBLE_ADMIN` role;
- a Motiva instance at `MOTIVA_BASE_URL`, only for screening lookups.

Create your env file:

```bash
cp packages/backoffice/.env.example packages/backoffice/.env
```

Set `SESSION_SECRET` to any long string. It seals the `auth-session` cookie.

There is no Firebase configuration to set locally. The app fetches it from the backend's `/config` endpoint on every request that needs it, with no cache: `getAppConfigFn` (`src/server-fns/core.ts`) runs in the `_app` loader and in `appConfigMiddleware`, which the auth middleware chains.

## Authentication

Firebase Google sign-in is exchanged for a Marble token, kept in a sealed server-side session cookie. Server functions reach the backend through `context.authFetch` from the `needAuth` middleware. Only sign-in, token refresh and `getAppConfigFn` call the backend without it.

## Conventions

- Only `src/server-fns/` calls the Marble API.
- Mutations don't call `invalidateQueries`. They declare `meta: { invalidates: (variables) => [[...queryKey]] }`, and the shared `MutationCache` in `src/integrations/tanstack-query/root-provider.tsx` invalidates matching queries on success.
- Validate every server function input with Zod. Shapes shared with forms live in `src/schemas/`.
- Import from `src/` with the `@bo/*` alias, e.g. `import { env } from '@bo/env'`.
- UI comes from `ui-design-system` and `ui-icons`. Use `cn` from `ui-design-system` for class merging, and the shared Tailwind tokens from `tailwind-preset`.
