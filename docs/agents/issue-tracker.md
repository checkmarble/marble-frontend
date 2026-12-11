# Issue tracker: Linear

Issues and specs live in Linear team `MAR`, through the Linear MCP server (`claude mcp add --transport http linear https://mcp.linear.app/mcp`, then `/mcp`; Codex: `codex mcp add linear --url https://mcp.linear.app/mcp`) OR the `linear` CLI tool. If these tools are both missing, stop and ask the user for help.

- Create with `save_issue` (`team: "MAR"`, no `id`), assigned to `"me"` unless the user names someone. Check `list_issues` for a duplicate first.
- Labels: `addLabels` / `removeLabels`, so other labels stay; roles map through `docs/agents/triage-labels.md`.
- Close by moving to `Done`, or `Canceled` for wontfix.
- Refer to issues by identifier (`MAR-123`).

Adapt when using the `linear` CLI tool.
