# marble-api

The Marble backend is a single API, but its client is generated from several OpenAPI specs in `openapis/` (core, feature access, backoffice). The split keeps concerns separate and prepares for a possible split into multiple services. The core spec is itself split into files under `openapis/marblecore-api/`.

## Updating the client

1. Edit the spec. The [OpenAPI (Swagger) Editor](https://marketplace.visualstudio.com/items?itemName=42Crunch.vscode-openapi) VS Code extension helps.
2. Run `bun run -F marble-api generate-api`, which writes `src/generated/`.
3. Commit the generated code with the spec. CI fails if they drift apart.
