#!/usr/bin/env sh
set -eu

STATE="${1:-}"
DETAIL="${2:-}"
TITLE="${STATECUE_TITLE:-Claude Code}"
SESSION_ID="${STATECUE_SESSION_ID:-claude-code}"
PROJECT_PATH="${STATECUE_PROJECT_PATH:-${CLAUDE_PROJECT_DIR:-$(pwd)}}"
SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
STATECUE_ROOT="${STATECUE_ROOT:-$(CDPATH= cd -- "$SCRIPT_DIR/../../.." && pwd)}"

if [ -z "$STATE" ]; then
  echo "Usage: statecue-claude-hook.sh <running|waiting|completed|failed|cancelled|idle> [detail]" >&2
  exit 2
fi

cd "$STATECUE_ROOT"
CLI_PATH="$STATECUE_ROOT/apps/cli/bin/statecue.mjs"

if [ -n "$DETAIL" ]; then
  node "$CLI_PATH" emit \
    --id "$SESSION_ID" \
    --source claude-code \
    --state "$STATE" \
    --title "$TITLE" \
    --detail "$DETAIL" \
    --project-path "$PROJECT_PATH"
else
  node "$CLI_PATH" emit \
    --id "$SESSION_ID" \
    --source claude-code \
    --state "$STATE" \
    --title "$TITLE" \
    --project-path "$PROJECT_PATH"
fi
