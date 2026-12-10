---
created: 2026-12-10
updated: 2026-12-10
type: bug
status: wontfix
priority: normal
provenance: other
provenance_detail: Observed upgrade acceptance failure
source_ref: taskfleet:01m9g4m0zwmeek6p61ffm5pskk/incident:headless-files-cleanup
originating_run: 01m9g4m0zwmeek6p61ffm5pskk
originating_run_kind: spinoff
closed: 2026-12-10
---

# Headless post-upgrade Microsoft files check cannot clean up its own test folder

## Description

At a pilot installation, the post-upgrade Microsoft files acceptance on v0.1.14 passed discovery, create, upload/read, modify, chunked upload, copy, rename, move and conflict checks. Cleanup failed, leaving the synthetic test folder listed. The same cleanup-only failure occurred on the preceding releases.

The host check uses the configured person's headless files relay. Its deletion passes `confirm: true`, but `delete-onedrive-file` is guarded: the Open Habitat relay refuses a call outside an approval-capable browser conversation with JSON-RPC `-32000` before forwarding to the Microsoft server. A bounded diagnostic against the exact newly created test folder got `-32000`, no Graph HTTP status, and a fresh listing confirmed the folder remained. The browser approval guard is working as designed; the unattended acceptance workflow does not have a supported cleanup path compatible with it.

Coordinate an acceptance flow that uses the normal approval-capable conversation (or provision a deliberately scoped, separately reviewed test fixture). Do not weaken the per-person approval guard, grant wider Graph scopes, or count cleanup as successful until a complete listing proves the folder absent.

## Comments

### 2026-12-10T18:01:55Z · @conductor

Conductor 10.12.2026: the guard is intended product behaviour. The operator-side acceptance check was changed to reuse one fixture folder and to prove that a headless delete is refused (pass) instead of deleting; leftover folders are removed once in a browser-approved conversation. No product change.
