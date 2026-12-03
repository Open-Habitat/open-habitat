---
created: 2026-11-29
updated: 2026-12-03
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: release driver gate observation
source_ref: taskfleet:01m8k2c88m9jjxqr5vxysf18jm/gate-flake:1
originating_run: 01m8k2c88m9jjxqr5vxysf18jm
originating_run_kind: spinoff
lane: gate-flakes
lane_seq: 11
preparation: ready
closed: 2026-12-03
---

# next-waiting-row composer shortcuts spec loses its quiet row under load

## Description

`web/tests/next-waiting-row.spec.ts:217` "@rail-keyboard composer shortcuts traverse all visible
sections and Shift cycles waiting conversations" failed in a clean release gate (16-vCPU amd64 VM,
load ~10 during the browser phase) at `2d128c023`: the setup step at line 242 waited 30 s for the
quiet conversation's row in `rail-quiet` and it never appeared. Alone on an idle 8-core host it
passed 4/4 at that commit and failed 1/4 at `0eee7a1ae`, so it is a load-sensitive race in the
spec's setup (or in how the quiet section receives the row), not a regression of that range.

Find what the row waits on under load and make the spec wait for the real state (or fix the
product if the row can legitimately go missing). Reproduce with CPU hogs (each under `timeout`)
alongside `OH_BROWSER_WORKERS=2 scripts/test-focused.sh --area browser --spec next-waiting-row.spec.ts`.

## Comments

### 2026-12-03T00:17:56Z · @agent

v0.1.12 release gate on 2afd6c5e9 (tree 23586ce4, clean gate on a 16-vCPU amd64 VM, run 01m8weqj9hrnyz5dsvnrdhdps1): the only failure of the whole gate was this case, now at next-waiting-row.spec.ts:235, line 269: `rail-yours` had 3 agent links, expected 2. This time the page snapshot was kept.

What the snapshot shows: the line-258 assertion had passed (the quiet conversation was in Hiljaiset), and at the failure the same conversation ("completed quiet turn") is back in Sinun vuorosi as "Luettu · odottaa vastaustasi", with Hiljaiset empty.

Diagnosis (test defect). `railNow.ts` keeps a row dismissed only while `turn_mark.reply_id === last_reply.id`. `last_reply.id` is the session entry ID from the native scan (`snapshot_linux.go`), so it does not change after it is written, and the daemon clears a mark only when the person replies or archives, which did not happen here. So the row could return only because Ei nyt named a different reply from the one that later arrived. The conversation was opened with + and was still "unanswered", which also offers Ei nyt (and with no reply to name, Ei nyt moves it to Hiljaiset). The spec calls `send(page, "completed quiet turn")` without waiting for the request or the turn, then immediately waits for `rail-not-now-conversation` to be visible. Under load the button is still rendered from the pre-send unanswered state, so the click records `not_now` with no `reply_id`. The row moves to Hiljaiset, which passes line 258. When the turn's reply lands, it legitimately returns to Sinun vuorosi, as the product's documented rule says ("holds until a reply with another ID"). `setup()` already avoids exactly this for the writer's conversations by polling `turn_settled` before counting rows; this send does not.

Fix: after `send(page, "completed quiet turn")`, wait for the send response and poll `/api/v1/conversations/<quietId>/status` until `turn_settled.state === "settled"` (as `setup()` does), and wait for the row to carry the reply (Uusi vastaus / Luettu) before clicking Ei nyt. No product change.

Focused reruns at the same commit (standalone clone on an 8-core host, `scripts/test-focused.sh --area browser --spec next-waiting-row.spec.ts --tag 'composer shortcuts'`): 3/3 passed. They are listed in the v0.1.12 known-test-defects manifest.
