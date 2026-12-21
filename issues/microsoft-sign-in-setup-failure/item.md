---
created: 2026-12-16
updated: 2026-12-21
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: taskfleet:01m9z7qj4pw3hyd8pq5pxrn2m5/microsoft-sign-in-setup-failure
originating_run: 01m9z7qj4pw3hyd8pq5pxrn2m5
originating_run_kind: spinoff
closed: 2026-12-21
---

# Microsoft 365 sign-in hides a failure after Microsoft approves access

## Description

Choosing Full and completing the Microsoft device-code sign-in can end in “Sign-in failed. Nothing was connected.” The message gives no reason or next step.

Verified in pilot.1181: Entra issued a device code and returned tokens; Graph resolved the signed-in identity and returned HTTP 200 for the mailbox probe. The daemon then failed in the local Outlook integration setup (`outlook_login`, `tool_failed`), before the native account cache was verified or published. The pinned helper does not preserve most refresh or cache error details, so the exact cause of that attempt was not established. Do not treat earlier consent failures as evidence of a consent refusal on this attempt.

Preserve known refusals with actionable copy and distinguish a post-approval setup failure from a failed Microsoft sign-in. Keep provider messages and credentials out of the browser and journal.
