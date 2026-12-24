---
created: 2026-12-24
updated: 2026-12-24
type: task
status: testing
priority: normal
provenance: chat
source_ref: taskfleet:01mak546ja0vkwf1zvgf0mqvze/slice:pins
originating_run: 01mak546ja0vkwf1zvgf0mqvze
originating_run_kind: technical-decision
preparation: ready
related: ['@newest-release-and-doctor']
blocked_by: ['@newest-release-fixtures']
collision: [scripts/successor-descriptors.py, internal/host/release.go, internal/host/upgrade_linux.go, internal/host/upgrade_native_linux.go]
lane: newest-release
lane_seq: 2
---

# Authenticate the installed release independently of the newest target

## Description

ADR 0053 · 1½–2 days engineering time. See @newest-release-and-doctor.

A target that names one predecessor cannot serve a site that skipped it. Build the alternative under a default-off trial; keep ordinary publication and upgrades unchanged until qualification.

## Acceptance Criteria

- [ ] Generate target-only inventory with per-platform writer pins. Read historical manifests strictly. Resolve highest stable numeric official release, verify immutable metadata, product before execution, platform and reused archives. Test incomplete head, rollback, changed same tag and mirror substitution; no fallback. Offline request names installed and archive sources and dates the trusted handoff.
- [ ] Authenticate observed source manifest and executable independently. Bind both releases, site, selectors, machine and work to the plan. Reject mismatches before outage. Keep the existing lease and journal; prior operations and pending home receipts take precedence.
- [ ] Change only site.release within maintenance. Inject stops either side of rename and selector switch. Resume from recorded endpoints and original verified inputs despite a newer publication; unknown state stays fenced. Prove unrelated settings survive and healthy repeat is inert.
