---
created: 2026-12-13
updated: 2026-12-14
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Clean release gate
source_ref: taskfleet:01m9rc9gt2sj2dr6da411a40q8/release-gate:workspace-visibility-test-card-sampling
originating_run: 01m9rc9gt2sj2dr6da411a40q8
originating_run_kind: spinoff
lane: test-reliability
preparation: ready
closed: 2026-12-14
---

# Workspace visibility test samples the conversation grid before it settles

## Description

The clean v0.1.18 release gate failed in `web/tests/lab-workspace-page.spec.ts` in the `sidebar plus creates directly; rename and hide use current native observations` scenario. The immediate `allTextContents()` read after the rename collected zero elements; `expect(titles.length).toBeGreaterThan(0)` then failed before the test had attempted to hide the workspace. The captured page already showed the renamed workspace and its open conversation list, including the newly created card. The ordinary browser suite, Go/contracts and packaging passed; the candidate did not change this scenario or the workspace grid.

The URL and completed rename response identify the workspace, but a successful earlier visibility check doesn't lock the DOM through the next query. A one-shot `allTextContents()` against the whole page can sample during the post-rename refresh, while the error snapshot and later queries see the populated list. This makes the test report loss of conversations before it has tested hide/restore. Collect an expected set of stable conversation IDs in the workspace's main grid with a retrying assertion, then compare that set after hiding, restoring and reloading. Keep the existing check of the committed visibility write; don't replace it with a sleep or a longer generic timeout.

Three focused reruns on the held release machine passed with deterministic, distinct reply-jitter seeds, including both visibility writes and their reload readback. The failure identified here is the immediate test observation, not an observed loss of a conversation.
