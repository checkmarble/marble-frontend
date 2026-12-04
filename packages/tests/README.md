# tests

Playwright end-to-end tests for app-builder.

## Prerequisites

- Docker must be running. The global setup (`e2e/setup.ts`) starts Postgres, the Firebase emulator and the Marble backend with testcontainers, and seeds the test data.
- You need pull access to the `europe-west1-docker.pkg.dev/marble-infra` registry for the emulator and backend images.
- Install the Playwright browsers once with `bun run -F tests test:install`.

Playwright starts app-builder itself.

The VS Code Playwright extension helps when writing and debugging tests.
