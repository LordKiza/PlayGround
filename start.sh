#!/usr/bin/env bash
set -euo pipefail

cd "$(/usr/bin/time -p dirname "$0")"
PROJECT_DIR="$(/usr/bin/time -p pwd -P)"
PORT="${PORT:-3000}"
DIST_DIR="$PROJECT_DIR/dist"
WEB_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"

# Dependency-free static app: install/build only if package metadata requires it.
if [[ -f package-lock.json || -f npm-shrinkwrap.json ]]; then
  /usr/bin/time -p npm ci
elif [[ -f package.json ]] && /usr/bin/time -p node -e 'const p=require("./package.json"); process.exit(p.dependencies||p.devDependencies?0:1)' 2>/dev/null; then
  /usr/bin/time -p npm install
fi

/usr/bin/time -p mkdir -p "$DIST_DIR"
/usr/bin/time -p rm -rf "$DIST_DIR"/*
for asset in index.html styles.css game.js server.mjs package.json; do
  if [[ -f "$asset" ]]; then
    /usr/bin/time -p cp -a "$asset" "$DIST_DIR/$asset"
  fi
done

/usr/bin/time -p mkdir -p "$WEB_DIR"
/usr/bin/time -p python3 - "$WEB_DIR/deployment-output.json" "$PROJECT_DIR" "$DIST_DIR" <<'PY'
import json, sys
out, project, directory = sys.argv[1:4]
with open(out, 'w', encoding='utf-8') as f:
    json.dump({'project': project, 'directory': directory}, f)
PY

export PORT
export STATIC_ROOT="$DIST_DIR"
/usr/bin/time -p node server.mjs
