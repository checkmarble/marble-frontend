# Agent configuration

Before adding agent-facing text, make it a check: a Biome rule (`biome.json`), a type, a test, a hook (`.claude/hooks/`) or a CI step (`.github/workflows/check.yaml`). Prose is for judgment calls no check can make, and stays short.

- Root `CLAUDE.md`: always loaded; only what every task needs. `AGENTS.md` symlinks to it for Codex.
- `.claude/rules/*.md`: injected when a matching path is read. Each needs a thin `.cursor/rules/*.mdc` wrapper with the same globs that points at it. Codex ignores glob-scoped rules.
- `.claude/skills/*/SKILL.md`: loaded on demand by description; Codex finds them through `.agents/skills`. Manual workflows set `disable-model-invocation: true`; a `.claude/commands/` file of the same name would hide the skill.
- A personal skill (`~/.claude/skills/<name>`) shadows a project skill of the same name: don't reuse project skill names.
- Hooks: Claude reads `.claude/settings.json`, Codex `.codex/hooks.json` (same scripts, exit `2` to block a tool, `{"decision":"block"}` to block a stop), Cursor `.cursor/hooks.json` with its own adapters in `.cursor/hooks/`. Change all three together.
