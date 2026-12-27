---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: ai-review
source_ref: taskfleet:01maw5ztv9w3yerzfxdm4p059n/review-finding:native-pi-stale-settings
review_source: ai-review
originating_run: 01maw5ztv9w3yerzfxdm4p059n
originating_run_kind: spinoff
labels:
- ai-review-model:gpt-6-astra
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_target: model-list-edits-wait implementation
---

# A running Pi session can overwrite newer model list settings

## Description

## Description

A Pi session already running when Habitat changes the user's model list can later write the old list or thinking levels back. The two programs use the same settings file, but Pi's running settings manager can write an entire field from its earlier in-memory copy.

## Reproduction

Start the pinned Pi settings manager with a synthetic model list and level map. Keep it open. Change the list and one level through Habitat, then use the running manager to set a thinking level for a different model. The level just set in Habitat disappears. A later write of the native scoped models also replaces the edited order with the old list.

This is reproduced by the running-manager case in `internal/daemon/pi-device-test/model-list.test.mjs`. It succeeds even though the Habitat write used Pi's lock: the subsequent native write uses a stale copy, not a simultaneous file write.

## Acceptance Criteria

- [ ] Changing a model's thinking level in a long-lived Pi session does not drop another model's level saved after that session opened.
- [ ] A native scoped-model change does not replace unrelated additions, removals or ordering saved after the session opened.
- [ ] Pi's settings remain the only stored model list and levels.
