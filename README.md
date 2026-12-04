# Marble Frontend

Internal frontend monorepo for Marble. These notes target macOS; other systems are not officially supported. For product documentation, see the [main Marble repository](https://github.com/checkmarble/marble/blob/main/README.md).

## Setup

1. Install Bun, either through [mise](https://mise.jdx.dev/getting-started.html) or directly:

   ```bash
   curl -fsSL https://bun.sh/install | bash
   ```

   Node and Bun versions are pinned in `.tool-versions`.

2. Run `bun install` at the repo root.
3. Before the first launch, create the app-builder env file (see [packages/app-builder/README.md](packages/app-builder/README.md)).

## VS Code

- Recommended extensions are listed in `.vscode/extensions.json`.
- Required settings are in `.vscode/settings.json`. Optional ones are in `.vscode/.user-settings.sample.json`: copy the ones you want into your user settings.
- Launch configurations for package scripts are in `.vscode/launch.json`.
