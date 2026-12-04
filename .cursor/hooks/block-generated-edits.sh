#!/bin/bash
# preToolUse hook: runs the shared .claude/hooks/block-generated-edits.sh and turns its block into a Cursor deny.
set -euo pipefail

INPUT=$(cat)
CWD=$(printf '%s' "$INPUT" | jq -r '.cwd // empty')
PROJECT_DIR=$(git -C "${CWD:-${CURSOR_PROJECT_DIR:-.}}" rev-parse --show-toplevel)

if MESSAGE=$(printf '%s' "$INPUT" | "$PROJECT_DIR/.claude/hooks/block-generated-edits.sh" 2>&1); then
  echo '{"permission":"allow"}'
else
  jq -n --arg message "$MESSAGE" '{permission: "deny", user_message: $message, agent_message: $message}'
fi
