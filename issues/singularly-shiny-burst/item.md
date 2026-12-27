---
created: 2026-12-27
updated: 2026-12-27
type: task
status: untriaged
priority: normal
provenance: other
provenance_detail: integration browser case reproduced on main
source_ref: taskfleet:01mavjscj6zpd6gthjstjjbe9f/usage-english-deep-link-check
originating_run: 01mavjscj6zpd6gthjstjjbe9f
originating_run_kind: spinoff
---

# Include Usage in the English settings navigation journey

## Description

The Settings navigation now includes Usage (`/settings/usage`) after Speech. On main at 806e9d9db, `lab-english-url-paths.spec.ts` fails its exact list of English slugs before it exercises navigation and history. Include the graduated route in that journey so its OAuth, path and browser-history checks run again.
