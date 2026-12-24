---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01mammqw8p04rs04bnz74atjce/attention-sound-test-idle-reports
originating_run: 01mammqw8p04rs04bnz74atjce
originating_run_kind: spinoff
closed: 2026-12-24
commits:
- hash: 60b035ed2
  summary: 'test(web): wait for idle reports before the attention sound is due'
---

# The attention sound test does not wait for the devices' idle reports

## Description

The browser case "every device plays after five minutes without input" in `web/tests/attention-sound-active-device.spec.ts` sometimes fails because one of the two pages stays silent.

**Cause.** The clock step in the test races two things in the page.

1. The host lets every open page play the attention sound only when the latest reports from all of them say that they have had no input for five minutes. The test moves both clocks forward and lets the reply arrive without waiting for the reports that the step sends. If one is still on its way, the host judges by that page's earlier report, which says it was just used, and tells the other page to stay quiet.
2. A read of the conversation list that is under way when the clock jumps passes its deadline and is aborted. If the page's event stream is also reopening at that moment, the page takes the connection for lost. After it recovers, replies in the first four seconds are treated as old news, without a sound, and the test's reply arrives in that window.

The two cases about the most recently used device share the first gap: they do not wait for the report of the last key press, so the page used earlier can be told to play.

**Reproduce.** Each of these fails every time:

- Hold the first or the second page's `PUT /api/v1/account/active-device` for six seconds when its `idle_ms` is over five minutes.
- Hold all of the second page's reports for four seconds; the two cases about the most recently used device fail.
- With the reports waited for, hold a `GET /api/v1/snapshot` across the clock step and delay the reopening of `/api/v1/events` by half a second.

**Expected.** The test lets the page's reads finish before it moves the clock, and waits until the host has accepted each page's report before the reply arrives. The product behaves as intended.
