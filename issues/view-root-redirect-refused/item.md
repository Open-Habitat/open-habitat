---
created: 2026-12-18
updated: 2026-12-21
type: bug
status: testing
preparation: ready
priority: normal
provenance: ai-review
source_ref: taskfleet:01ma4hcv0f19p0sj51t6cay1yh/review-finding:view-same-origin-root-redirect
review_source: ai-review
originating_run: 01ma4hcv0f19p0sj51t6cay1yh
originating_run_kind: spinoff
labels:
- ai-review-model:claude-fable-5-2
assessment_classification: CONFIRMED
assessment_outcome: FIX_WITH_CARE
review_confidence: probable
review_target: 750e8452b
lane: view-versions
---

# View home links fail in Chromium when the gateway redirects to the entry

## Description

## Description

A scripted offered view can open its files directly, but a normal Home link to the view's own root is refused in Chromium with the connection policy active. The gateway answers a request for the root with a same-origin redirect to the view's entry file. Chromium rejects the redirect, leaving the view on an error document rather than returning the reader to the entry. This matters for exported reports and static sites that link to their root rather than naming the entry file.

Verified with a synthetic multi-page offer through the real gateway and daemon at `069323971`, using Chromium `158.0.8127.18`. The entry rendered normally first. A document-initiated navigation to its own root returned `net::ERR_UNSAFE_REDIRECT` both inside the app frame and when the same view document was opened directly. The existing browser test covers direct same-origin assets and downloads, which still pass; it does not cover the root redirect. Public token roots have an analogous gateway redirect but were not directly probed for this case.

## Acceptance Criteria

- A view's ordinary Home link returns to its entry in supported Chromium, including from the panel and for a published view.
- Browser tests keep a positive root-link control alongside the existing off-origin navigation refusals, relative resources and ordinary downloads. Preserve the existing connection restrictions and correct relative-link resolution rather than relaxing the policy globally.
