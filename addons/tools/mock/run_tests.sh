#!/usr/bin/env bash
# Runs the ability smoke tests. Creates a throwaway node_modules shim so the pack's own
# `import ... from "@minecraft/server"` statements resolve to tools/mock/server.mjs.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p node_modules/@minecraft/server
cat > node_modules/@minecraft/server/package.json <<'JSON'
{ "name": "@minecraft/server", "version": "2.0.0", "type": "module", "main": "index.mjs" }
JSON
cp tools/mock/server.mjs node_modules/@minecraft/server/index.mjs
exec node tools/mock/run_tests.mjs
