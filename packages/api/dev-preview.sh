#!/bin/sh
# A second, throwaway copy of kovar for looking at screens without signing in: no sign-in
# (KOVAR_INSECURE_DEV, localhost only), its own database (data/auth/kovar-preview.db, never the real
# one), api on 3101 and the web app on 5174. Your normal `pnpm dev` keeps running beside it.
# Usage: pnpm dev:preview
set -e
cd "$(dirname "$0")/../.."  # the repo root
export KOVAR_INSECURE_DEV=1 PORT=3101 KOVAR_INTERNAL_PORT=3102 KOVAR_DEV_DB="$PWD/data/auth/kovar-preview.db"
export KOVAR_API_PORT=3101 KOVAR_WEB_PORT=5174
(cd packages/api && npx tsx watch src/index.ts) &
api=$!
trap 'kill $api 2>/dev/null' EXIT INT TERM
cd packages/web && npx vite --port 5174 --strictPort
