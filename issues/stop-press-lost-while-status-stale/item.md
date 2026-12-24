---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: in-progress
priority: normal
provenance: other
provenance_detail: browser spec run
source_ref: taskfleet:01maks9gxyj197khpk4h1pp47y/finding:stop-press-lost-while-status-stale
originating_run: 01maks9gxyj197khpk4h1pp47y
originating_run_kind: spinoff
preparation: ready
---

# Stop pressed while the status is read again does nothing

## Description

A person presses Stop while their message still waits for the agent to start.
If the page is just then reading the conversation's status again, the button
is drawn but the press does nothing: no request goes out and nothing says so.
The agent then starts and gets the message the person meant to take back.

`BrowserConversation.tsx` passes `recheckingStop: "unsent"` and no
`onStopWaiting` while the status is stale, and `Composer.tsx` draws a Stop
whose target has no `run`.

Seen in `web/tests/queued-send.spec.ts` ("a lost Stop reply still returns the
text, exactly once"): with four browser workers it fails in about one of five
to nine runs, and the trace has no `cancel_held` request. In the same runs
"Stop before Pi runs returns the waiting message to the field" fails when the
wake that typing starts loses the race against the send (`continue` answers
409), so the agent is stopped with the message instead of staying up.

Expected: a press during the re-read is kept and carried out when the status
arrives, or the button cannot be pressed then.
