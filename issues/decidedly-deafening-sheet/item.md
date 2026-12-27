---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: integration browser case reproduced on main
source_ref: taskfleet:01mavjscj6zpd6gthjstjjbe9f/offer-corner-tooltip-wrap
originating_run: 01mavjscj6zpd6gthjstjjbe9f
originating_run_kind: spinoff
---

# Corner help for a conversation offer wraps unnecessarily

## Description

Open a conversation containing a view or file offer and hover a corner action. At both 390px and 1440px the lab journey measures 34px high where the short label and padding should fit in 22.575px. Reproduced at the same assertion in `lab-offer-tooltips.spec.ts` on main at 806e9d9db. Check the visible tooltip separately from the Explain card.
