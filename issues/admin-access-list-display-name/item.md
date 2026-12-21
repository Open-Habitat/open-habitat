---
created: 2026-12-17
updated: 2026-12-21
type: bug
status: fixed
priority: normal
provenance: release-gate
source_ref: taskfleet:01ma2s0b4xft4btf3yknsxwqn9/upgrade-rehearsal:admin-access-list-display-name
originating_run: 01ma2s0b4xft4btf3yknsxwqn9
originating_run_kind: spinoff
closed: 2026-12-21
---

# Admin access list rejects joined local accounts with a display name

## Description

On a local-sign-in server, once a joined account with a display name is listed, `open-habitat admin access list --json` exits 2 with `invalid_control_response` instead of returning accounts. Observed during the v0.1.20 upgrade rehearsal. Access commands that read the list before proceeding can fail for the same reason.

The gateway began emitting optional `display_name` in 4a75e3e6f, first released in v0.1.16. The CLI's separate row type omits it in v0.1.16–v0.1.20 and in the v0.1.21 candidate 5bcc30a2e. The browser schema already declares the field; the old example omitted it, so testing only that example did not catch the drift.

Keep strict decoding: the private CLI and gateway are built together and should reject replies outside their contract rather than silently dropping data. Use the same typed access reply on both sides. Test a real gateway reply containing a local display name and verify an unexpected nested field is still rejected.

The control-reply audit found two related mismatches: settings show emits the persisted settings record, which can include AI settings, removal bookkeeping or the sign-in identity marker the CLI does not accept; storage list omits the gateway's `removal_due` field from its reader. Give settings show an explicit shared projection and share the storage reply type, with regression tests for both.
