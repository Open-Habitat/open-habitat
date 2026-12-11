---
created: 2026-12-11
updated: 2026-12-11
type: bug
reporter: jari
status: fixed
priority: normal
provenance: chat
source_ref: chat:open-habitat-dev/2026-12-11/click-ax-uncertain
lane: unlaned
preparation: ready
closed: 2026-12-11
---

# browser click returns browser_action_uncertain (getPartialAXTree refused) after a modal dialog closes

## Description

Anonymized report from a production deployment. On a site where a modal confirmation dialog had just been dismissed with `click --text 'OK' --within dialog`, a following `click --text '<nav link>'` returned `browser_action_uncertain` with 'Accessibility.getPartialAXTree refused', although the navigation had happened.

Expected: either a definite success or a definite refusal before acting. A post-action check that fails because the page changed under it (navigation, detached node, dialog teardown) must not turn an action that was dispatched and took effect into "uncertain"; and a pre-action lookup failure must refuse before anything is dispatched.

## Resolution

### 2026-12-11T14:14:28Z · @issuectl

Fixed; see result.md
