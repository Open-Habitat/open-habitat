---
created: 2027-01-02
updated: 2027-01-02
type: bug
reporter: jari
status: testing
priority: high
related: ['@handoff-asks-about-own-waits', '@handoff-asks-about-foreign-wait']
preparation: ready
lane: unlaned
---

# A handoff asks before stopping a process that is only waiting

## Description

A person pressed *Continue in a new conversation* on 0.8.0 and got the *Continue and stop* dialog for one background process. The process was `sleep 5; exec taskfleet run wait <run> --any --ignore-context-notices --output json`. The five seconds were long past, so the live process was nothing but a plain wait, and stopping it lost nothing. The person confirmed and said that such warnings should not appear at all.

This is the third report of the same dialog (`handoff-asks-about-own-waits`, `handoff-asks-about-foreign-wait`). Both times the guide told agents to start plain waits, and agents still wrap them now and then. The person has no way to judge the question: it is about the agent's own bookkeeping.

## Decision

2027-01-02: the question is for work that stopping would lose. A process that at this moment is only waiting for Taskfleet has lost nothing when it stops, however it was started; what its script would have done afterward has not begun, and the successor is told the command and can do it. This replaces the earlier rule that every wrapper asks.

## Acceptance Criteria

- [x] A process whose live process tree is only waiting for Taskfleet runs stops at handoff and archive without a question, whether it was started plainly, behind a `sleep`, or in a shell script that does something afterward.
- [x] A process that is doing something else (a build, a server, a test run) still asks, also when it has a wait beside it.
- [x] A process stopped this way, whose command was more than a plain wait, is named to the successor with its command and directory.

## Comments

### 2027-01-02T08:57:07Z · @conductor

2027-01-02: the full Go suite on a2f27c1ce fails every time in TestProcessResumeCatchUpAcrossDaemonRestart (process_resume_native_linux_test.go:250, 12 of 12 alone): the script-started plain wait is live, with verified wake and run IDs, but autoWait is false, so handoff and archive would ask again. The issue's own focused runs did not include this test.
