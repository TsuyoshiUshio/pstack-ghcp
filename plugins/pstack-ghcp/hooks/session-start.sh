#!/bin/sh
set -eu

# copilot-hooks.json passes the runtime name. Copilot is the only runtime.
if [ "${1:-}" != copilot ]; then
  echo "session-start.sh: unknown runtime '${1:-}' (expected copilot)" >&2
  exit 2
fi

if [ "${PSTACK_SESSION_HOOK:-}" = off ]; then
  exit 0
fi

# GitHub Copilot parses stdout as one JSON object. The hooks directory goes
# through the environment, since awk expands backslash escapes in a -v value.
PSTACK_HOOKS="${COPILOT_PLUGIN_ROOT}/hooks" LC_ALL=C awk \
  -f "${COPILOT_PLUGIN_ROOT}/hooks/json.awk" \
  -f "${COPILOT_PLUGIN_ROOT}/hooks/copilot-context.awk" </dev/null
