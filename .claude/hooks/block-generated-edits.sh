#!/bin/bash
# PreToolUse hook: block hand edits to generated files and name the command that regenerates them
set -euo pipefail

FILE=$(jq -r '.tool_input.file_path // .tool_input.path // empty')

case "$FILE" in
  */routeTree.gen.ts)
    REGEN="the TanStack Router plugin, during \`bun run -F app-builder dev\` or \`build\` (backoffice likewise)" ;;
  *packages/marble-api/src/generated/*)
    REGEN="\`bun run -F marble-api generate-api\` from packages/marble-api/openapis/*.yaml (the core spec is split across openapis/marblecore-api/)" ;;
  *packages/ui-icons/src/generated/*)
    REGEN="\`bun run -F ui-icons generate-icons\` from packages/ui-icons/svgs/" ;;
  *) exit 0 ;;
esac

echo "Blocked: $FILE is generated. Edit its source and regenerate with $REGEN." >&2
exit 2
