---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Observed while migrating a browser specification against the synthetic host
source_ref: taskfleet:01mavexc3dxrrharvy9czh313q/browser:first-send-provider-auth-draft
originating_run: 01mavexc3dxrrharvy9czh313q
originating_run_kind: spinoff
---

# A model sign-in error can leave the first message out of the composer

## Description

A first send from the deferred new-conversation draft can show the model sign-in warning but leave the composer empty. A send refused in an already-open conversation returns the text to the field so the person can edit it or retry after sign-in. The first send should offer the same recovery when Pi has produced no response and the provider refuses authentication.

Observed in a combined run of the host-backed browser suite: open an empty draft from Plus, set fake Pi to `pi-auth-failure`, and press Send. The conversation was created and the send was admitted; Pi reported the authentication failure and the warning appeared, but the original text was not back in the composer after five seconds. This is a timing-sensitive observation, not evidence that native history lost the message.
