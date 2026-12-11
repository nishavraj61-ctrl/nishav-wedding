#!/usr/bin/env bash
# One command: install, build, and serve the demo for your iPhone (same Wi-Fi).
set -e
cd "$(dirname "$0")"
(cd wedding-invite && npm install --silent)
(cd wedding-tracker && npm install --silent)
./build-all.sh
node serve.mjs
