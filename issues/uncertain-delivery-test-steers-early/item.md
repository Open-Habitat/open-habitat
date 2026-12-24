---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01mamqz1ev188ba6mapp0p9gjj/uncertain-delivery-test-steers-early
originating_run: 01mamqz1ev188ba6mapp0p9gjj
originating_run_kind: spinoff
closed: 2026-12-24
commits:
- hash: 64a23d140
  summary: 'test(web): let the first turn end before the uncertain send'
---

# The uncertain delivery tests send their second message before the first turn has ended

## Description

The browser cases in `web/tests/uncertain-delivery-recheck.spec.ts` sometimes fail because the warning about an unknown delivery (`send-uncertain`) never appears. The page then shows the second message as delivered and answered.

**Cause.** The test sends a first message, waits until the conversation has one agent row, and then sends a second message whose `/send` it answers with 503. The agent row is drawn as soon as the first message is pressed, before the host has answered it. If the host is slow, the second press comes while the first `/send` is still unanswered. The page keeps that message, and once the first turn is running it sends it into that turn with `/steer`. The test does not answer `/steer`, so the message is delivered normally and there is nothing to warn about.

**Reproduce.** Hold the first `/send` for 1.5 seconds before it reaches the host, and keep the first turn working for a few seconds. All three cases then fail every time.

**Expected.** The test waits until the first turn has ended before it sends the second message. The product behaves as intended: the message was delivered once, and a message whose `/send` was answered with 503 and whose receipt cannot be read is not sent again.
