# Marble Frontend

Bun monorepo (`packages/*`) on TanStack Start (SSR React 19). The checks are the spec: on stop, a hook runs Biome, type-check and the locale check on what you changed, and CI adds unit tests, builds, Fallow dead-code (`bunx fallow dead-code`) and generated-file diffs. Fix what they report; don't work around them.

- In `app-builder/src`, `server-fns/` holds the `createServerFn` handlers React Query calls, `server/` the server-only Marble API helpers taking `api`, and `routes/ressources/` the download and file endpoints.
- The React Compiler is off on purpose.
- Work on a feature branch. A hook blocks Edit/Write on `main` but cannot see shell writes, so don't write files from Bash there either.
- The e2e suite (`bun run -F tests test`) needs Docker.
- Stale build output: `rm -rf packages/app-builder/.output && bun run -F app-builder build`.
- What no check catches lives in path-scoped `.claude/rules/*.md`, which Claude and Cursor load automatically. Other agents read the matching file before editing.

## Agent skills

### Issue tracker

Linear team `MAR`. Before tracker operations, read `docs/agents/issue-tracker.md`.

### Triage labels

Before applying labels, read `docs/agents/triage-labels.md`.

### Domain docs

Before domain exploration, read `docs/agents/domain.md`.
