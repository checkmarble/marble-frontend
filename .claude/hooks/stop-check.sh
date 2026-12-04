#!/bin/bash
# Stop hook: format modified files with Biome, run type-check, lint and the locale check, then check the comment and test
# budget. Blocks the agent from stopping, once, on a failed check or an exceeded budget.

set -euo pipefail

INPUT=$(cat)

if [ -n "${CLAUDE_PROJECT_DIR:-}" ]; then
  PROJECT_DIR="$CLAUDE_PROJECT_DIR"
else
  CWD=$(printf '%s' "$INPUT" | jq -r '.cwd // empty')
  PROJECT_DIR=$(git -C "${CWD:-.}" rev-parse --show-toplevel 2>/dev/null || true)
  if [ -z "$PROJECT_DIR" ]; then
    PROJECT_DIR="${CWD:-$(pwd)}"
  fi
fi

cd "$PROJECT_DIR"

# Prevent infinite loop: if we already blocked once, let the agent stop
if [ "$(printf '%s' "$INPUT" | jq -r '.stop_hook_active // .stopHookActive')" = "true" ]; then
  exit 0
fi

# Changed files (staged + unstaged + new untracked)
CHANGED=$({ git diff --name-only; git diff --cached --name-only; git ls-files --others --exclude-standard; } 2>/dev/null | sort -u | grep -v '^$' || true)

# Format and apply assist (including named-import sort) so the result matches `biome check`.
TS_FILES=$(echo "$CHANGED" | grep -E '\.(ts|tsx)$' || true)
for file in $TS_FILES; do
  if [ -f "$file" ]; then
    "$PROJECT_DIR"/node_modules/.bin/biome check --write --linter-enabled=false "$file" >/dev/null 2>&1 || true
  fi
done

ERRORS=""

# Desktop hook environments may omit Bun's install directory from PATH.
BUN_COMMAND=$(command -v bun || true)
if [ -z "$BUN_COMMAND" ]; then
  BUN_COMMAND="${BUN_INSTALL:-$HOME/.bun}/bin/bun"
fi

# Type-check every changed package that defines a type-check script. Any changed file counts
# (locale JSON, tsconfig.json and package.json changes can break type-check too).
PACKAGES=$(echo "$CHANGED" | sed -n 's#^packages/\([^/]*\)/.*#\1#p' | sort -u)
for pkg in $PACKAGES; do
  PKG_DIR="$PROJECT_DIR/packages/$pkg"
  jq -e '.scripts["type-check"]' "$PKG_DIR/package.json" >/dev/null 2>&1 || continue
  RESULT=$(cd "$PKG_DIR" && "$BUN_COMMAND" run type-check 2>&1) || {
    ERRORS="$ERRORS\n\n## $pkg type-check errors:\n$(echo "$RESULT" | head -50)"
  }
done

LINT_FILES=$(echo "$CHANGED" | grep -E '\.(ts|tsx|json)$' | while read -r f; do [ -f "$f" ] && echo "$f"; done || true)
if [ -n "$LINT_FILES" ]; then
  # shellcheck disable=SC2086
  RESULT=$("$PROJECT_DIR"/node_modules/.bin/biome lint --diagnostic-level=error --colors=off --no-errors-on-unmatched $LINT_FILES 2>&1) || {
    ERRORS="$ERRORS\n\n## biome lint errors:\n$(echo "$RESULT" | head -50)"
  }
fi

if echo "$CHANGED" | grep -q '^packages/app-builder/src/locales/'; then
  RESULT=$(cd "$PROJECT_DIR/packages/app-builder" && "$BUN_COMMAND" x vitest run src/services/i18n/locales.spec.ts 2>&1) || {
    ERRORS="$ERRORS\n\n## locale check failed:\n$(echo "$RESULT" | grep -E 'FAIL|Error|^\s+[+-] ' | head -30)"
  }
fi

if [ -n "$ERRORS" ]; then
  REASON=$(echo -e "Checks failed. Fix these errors before finishing:$ERRORS" | jq -Rs .)
  printf '{"decision":"block","reason":%s}' "$REASON"
  exit 0
fi

# Runs on committed work too, so it is not behind the CHANGED check.
BUDGET=$("$PROJECT_DIR"/.claude/hooks/tests-comments-budget.sh 2>/dev/null || true)
if [ -n "$BUDGET" ]; then
  printf '{"decision":"block","reason":%s}' "$(printf '%s' "$BUDGET" | jq -Rs .)"
  exit 0
fi

exit 0
