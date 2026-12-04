#!/bin/bash
# stop hook: runs the shared .claude/hooks/stop-check.sh and turns its block into a Cursor follow-up message.
set -euo pipefail

INPUT=$(cat)
PROJECT_DIR=${CURSOR_PROJECT_DIR:-${CLAUDE_PROJECT_DIR:-$(pwd)}}

if [ "$(printf '%s' "$INPUT" | jq -r '.loop_count // 0')" -ge 3 ]; then
  echo '{}'
  exit 0
fi

RESULT=$(echo '{}' | CLAUDE_PROJECT_DIR="$PROJECT_DIR" "$PROJECT_DIR/.claude/hooks/stop-check.sh")
REASON=$(printf '%s' "$RESULT" | jq -r '.reason // empty' 2>/dev/null || true)

if [ -n "$REASON" ]; then
  jq -n --arg message "$REASON" '{followup_message: $message}'
else
  echo '{}'
fi
