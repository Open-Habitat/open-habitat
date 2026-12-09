---
created: 2026-12-06
updated: 2026-12-09
type: improvement
status: done
priority: normal
provenance: github
source_ref: https://github.com/Open-Habitat/open-habitat/issues/3
closed: 2026-12-09
---

# Remove the public-link count from Outputs navigation

## Description

Remove only the public-link badge beside Outputs (Tuotokset). Source inspection confirms the same count is rendered through AdaptiveRailPlaces and SharesRail. Remove it in both paths; keep Outputs navigation, public links and other badges unchanged. Verify with at least one public link in desktop and phone layouts.

## Comments

### 2026-12-06T18:23:26Z · @taskfleet-worker

Verified in normal-mode Chromium with a synthetic public view link that also opened without signing in. The 1366×800 desktop Outputs entry opened `/shares`, where the view was still marked public. Both the desktop entry and the 390×844 phone drawer showed only `Tuotokset`, with no count; the phone entry retained its `/shares` link.

- Focused web checks: lint and typecheck passed; 2,465 unit/component tests passed.
- Focused Chromium `view-links.spec.ts` and `rail-place-toggle.spec.ts`: 11 passed. Public-link regression repeated three times: 3 passed.
- Focused lab `lab-adaptive-rail.spec.ts`: 7 passed.
