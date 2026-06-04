#!/usr/bin/env sh
set -eu

STATE="${1:-}"
DETAIL="${2:-}"
TITLE="${AGENTCHIME_TITLE:-Claude Code}"
SESSION_ID="${AGENTCHIME_SESSION_ID:-claude-code}"
PROJECT_PATH="${AGENTCHIME_PROJECT_PATH:-${CLAUDE_PROJECT_DIR:-$(pwd)}}"
SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
AGENTCHIME_ROOT="${AGENTCHIME_ROOT:-$(CDPATH= cd -- "$SCRIPT_DIR/../../.." && pwd)}"


cd "$AGENTCHIME_ROOT"
CLI_PATH="$AGENTCHIME_ROOT/apps/cli/bin/agentchime.mjs"

set -- claude-hook --title "$TITLE" --project-path "$PROJECT_PATH"

if [ "$SESSION_ID" != "claude-code" ]; then
  set -- "$@" --id "$SESSION_ID"
fi

if [ -n "$STATE" ]; then
  set -- "$@" --fallback-state "$STATE"
fi

if [ -n "$DETAIL" ]; then
  set -- "$@" --fallback-detail "$DETAIL"
fi

node "$CLI_PATH" "$@"
