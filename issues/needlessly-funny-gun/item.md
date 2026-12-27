---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: integration lab case reproduced on main
source_ref: taskfleet:01mavjscj6zpd6gthjstjjbe9f/explain-settings-cards
originating_run: 01mavjscj6zpd6gthjstjjbe9f
originating_run_kind: spinoff
---

# Explain has no card for Usage and several site-rule links

## Description

In Explain mode at desktop width, point at the Usage link in Settings. On a phone, open Site rules and inspect the links in the rule rows. The coverage survey finds no card for Usage at 1440 px and four links on the rules page at 390 px, so people using Explain get no help with those controls. Both `lab-explain-coverage.spec.ts` settings-section cases fail on main at 806e9d9db. Map the controls to cards that explain their actions, or give the survey an explicit reason for an intentionally generic link.
