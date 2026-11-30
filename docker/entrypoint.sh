#!/bin/sh
set -e

# Mounted folders can be root-owned (Docker creates a missing host folder as root), and then the app
# can't create workspaces ("EACCES: permission denied, mkdir '/workspace/…'"). Started as root, hand
# them to `node` — only entries that aren't already its own, so restarts stay fast — then re-run this
# script as `node`.
if [ "$(id -u)" = 0 ]; then
  for dir in "${WORKSPACES_ROOT:-/workspace}" /opencode-config /kovar-data /home/node/.config/opencode /home/node/.local/share/opencode; do
    if [ -d "$dir" ]; then
      find "$dir" -xdev \! -user node -exec chown node:node {} + 2>/dev/null || true
    fi
  done
  # The AI server gets the whole environment (docker-compose.yml), so any provider's key reaches it.
  # kovar's own settings are none of its business: they go here, while still root, so no process
  # `node` can read (the AI's shell runs as `node`) ever holds them.
  if [ "${1:-api}" = opencode ]; then
    for name in $(env | sed -n 's/^\([A-Za-z_][A-Za-z0-9_]*\)=.*/\1/p'); do
      case "$name" in
        KOVAR_INTERNAL_TOKEN | KOVAR_API_INTERNAL_URL) ;;
        KOVAR_* | CF_* | CLOUDFLARE_* | COMPOSE_* | GEMINI_API_KEY | WORKSPACES_HOST_DIR | APP_NAME | DOCKER_CONFIG)
          unset "$name"
          ;;
      esac
    done
  fi
  exec gosu node "$0" "$@"
fi

role="${1:-api}"

# The AI's two roles need its password: it's what turns the AI on (see .env.example).
case "$role" in
  opencode | scheduler)
    if [ -z "${OPENCODE_PASSWORD:-}" ]; then
      echo "[$role] OPENCODE_PASSWORD is not set: set it to turn the AI on (openssl rand -hex 32), or leave out the \"ai\" profile" >&2
      exit 1
    fi
    ;;
esac

case "$role" in
  api)
    # Sign-in is always on (passkeys, plus Cloudflare Access when configured): see packages/api/src/auth.
    exec node /app/packages/api/dist/index.js
    ;;
  scheduler)
    exec node /app/packages/jobs/dist/scheduler.js
    ;;
  opencode)
    config="$HOME/.config/opencode/opencode.json"
    # First start of a fresh opencode-config volume: seed it from the repo's ai-server/opencode.json.
    # Afterwards the volume copy is the source of truth (edited from Settings → AI server).
    if [ ! -f "$config" ]; then
      mkdir -p "$(dirname "$config")"
      cp /app/ai-server/opencode.json "$config"
    fi
    export KOVAR_MCP_PATH=/app/packages/jobs/dist/mcp.js KOVAR_SKILLS_DIR=/app/ai-server/skills
    cd "${WORKSPACES_ROOT:-/workspace}"
    # Supervised so Settings → Restart AI server can restart it (see ai-server/run.sh).
    # opencode v2 takes lowercase levels only (info, debug…).
    exec /app/ai-server/run.sh "$config" --hostname 0.0.0.0 --port 4096 --print-logs \
      --log-level "$(printf %s "${OPENCODE_LOG_LEVEL:-info}" | tr '[:upper:]' '[:lower:]')"
    ;;
  *)
    exec "$@"
    ;;
esac
