#!/usr/bin/env bash
# Builds invitation site at / and Tracker at /manage/ into ./site
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
rm -rf "$ROOT/site"; mkdir -p "$ROOT/site"
( cd "$ROOT/wedding-invite" && npx tsc -b && npx vite build --outDir "$ROOT/site" --emptyOutDir )
( cd "$ROOT/wedding-tracker" && npx tsc -b && npx vite build --base=/manage/ --outDir "$ROOT/site/manage" --emptyOutDir )
echo "OK -> $ROOT/site"
