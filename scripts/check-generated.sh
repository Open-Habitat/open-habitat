#!/usr/bin/env bash
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
cd "$repo"
go run ./cmd/contractgen --root . --check
# Further interface languages: report (never fail on) messages that are
# untranslated or were translated from English that has changed since.
for dir in web/src/text/locales/*/; do
  [[ -d $dir && -x web/node_modules/.bin/vite ]] || continue
  tag=$(basename "$dir")
  report=$(node web/scripts/catalog-translate.mjs --stale "$tag" 2>/dev/null) || continue
  node -e 'const r = JSON.parse(require("node:fs").readFileSync(0, "utf8")); console.error(`interface language ${r.language}: ${r.untranslated.length} untranslated, ${r.changed.length} changed in English since translation (node web/scripts/catalog-translate.mjs --stale ${r.language})`)' <<< "$report"
done
