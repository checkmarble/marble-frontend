# app-builder

## Local setup

Copy `.env.example` to `.env`. The default values work for local development.

In VS Code, the "Launch app-builder" configuration starts the dev server with the debugger attached to both the SSR and the client code.

## Where a new component goes

- A component used by a single route usually lives in that route's file.
- A component that belongs to the Marble design system goes in `packages/ui-design-system`. Anything else stays in app-builder.
