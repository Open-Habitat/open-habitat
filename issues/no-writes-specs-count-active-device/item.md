---
created: 2026-12-02
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: v0.1.11 clean gate failure (attempt 2)
source_ref: taskfleet:01m8sxcz1tfw73zvv55873gmy5/gate-finding:no-writes-specs-count-active-device
originating_run: 01m8sxcz1tfw73zvv55873gmy5
originating_run_kind: spinoff
lane: v0111-gate-fixes-2
lane_seq: 3
preparation: ready
closed: 2026-12-02
---

# No-writes specs count the active-device claim as a conversation write

## Description

## Description

`web/tests/native-history.spec.ts:33` (line 74, `expect(writes).toHaveLength(0)`) and `web/tests/quota-pressure.spec.ts:19` (line 104, `expect(writes).toBe(0)`) count every non-GET request as a conversation write. Since faeb2adb7 graduated "sound only on the active device", the page claims the active device with `POST /api/v1/account/active-device` on its own; each spec now sees two such requests and fails every time.

## Observed

v0.1.11 release gate on 7c3686a78 and 3/3 focused runs on the held VM: received `["https://127.0.0.1:4198/api/v1/account/active-device", "…/active-device"]`. Both specs pass at d54fcc1c5 (faeb2adb7's parent).

## Why it is the test

The specs assert that reading a native history and a quota-pressure recovery never write to the conversation or resend a message. The active-device claim is an account-level device preference the graduated feature makes deliberately, not a conversation write. The write filter should exclude `/api/v1/account/active-device` (or count only conversation and message routes).
