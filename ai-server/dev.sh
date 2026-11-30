#!/bin/sh
# Run the opencode server locally exactly like the Docker image: one config file, seeded once from
# ai-server/opencode.json, with kovar's MCP server + skills merged in. Your personal
# ~/.config/opencode is not read or touched (XDG_CONFIG_HOME points inside data/).
# Usage: pnpm dev:opencode   (after `pnpm build` so packages/jobs/dist exists)
# KOVAR_OPENCODE_DIR moves that folder (default data/opencode/config): pnpm dev:preview runs a second
# server with its own copy, see packages/api/dev-preview.sh.
set -e
cd "$(dirname "$0")/.."  # the repo root

# Provider keys and other values used as {env:…} in the config. What the caller already set wins over
# .env, so pnpm dev:preview can point its own server at its own api and port.
if [ -f .env ]; then
  given="$(export -p)"
  set -a
  . ./.env
  set +a
  eval "$given"
fi
: "${WORKSPACES_ROOT:=$PWD/data/workspaces}"
export WORKSPACES_ROOT

# opencode v2 always asks for a password (HTTP Basic, user "opencode"); without one it makes up a new
# one each start and the app and scheduler are refused. They read the same value from .env.
if [ -z "${OPENCODE_PASSWORD:-}" ]; then
  echo "OPENCODE_PASSWORD is not set: add OPENCODE_PASSWORD=\$(openssl rand -hex 32) to .env" >&2
  exit 1
fi
export OPENCODE_PASSWORD

export XDG_CONFIG_HOME="${KOVAR_OPENCODE_DIR:-$PWD/data/opencode/config}"
# The server runs inside this repo (data/workspaces): without this it would walk up and load the
# repo's own coding rules (AGENTS.md, CLAUDE.md, .opencode/) into the product's AI. Docker has no
# such parent folder.
export OPENCODE_DISABLE_PROJECT_CONFIG=1
config="$XDG_CONFIG_HOME/opencode/opencode.json"
mkdir -p "$WORKSPACES_ROOT" "$(dirname "$config")"
# First run only: afterwards the file belongs to you (Settings → AI server in the app).
[ -f "$config" ] || cp ai-server/opencode.json "$config"

run="$PWD/ai-server/run.sh"
cd "$WORKSPACES_ROOT"
# Supervised so Settings → Restart AI server can restart it (see run.sh, beside this file).
# Listens where OPENCODE_URL points (the api and scheduler read the same), default port 4096.
port=$(printf %s "${OPENCODE_URL:-http://127.0.0.1:4096}" | sed -E 's#^[a-z]+://[^:/]+:?([0-9]*).*#\1#')
exec "$run" "$config" --hostname 127.0.0.1 --port "${port:-4096}"
