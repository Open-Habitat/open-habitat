---
created: 2026-12-22
updated: 2026-12-22
type: bug
reporter: jari
status: testing
priority: high
lane: handoff-continue-left-workers-and-source
preparation: ready
---

# Continuing a Jatkumo left the workers and an open source conversation behind

_Source: chat_

## Description

On a pilot installation running v0.1.23, a conductor conversation with four active Taskfleet workers offered a Jatkumo handoff (no own waits running, offer persisted). The person continued from the card about 15 minutes later. Afterwards:

1. **Workers stayed with the source.** The successor's agent started its own `taskfleet run wait` processes for the runs its prompt named, but Habitat ownership had not moved: the workers were still listed in the source conversation. The successor's agent first told the person that Habitat had moved the work (a wrong account it had not checked) and only on the person's request ran `open-habitat agent run update --current --run …`, after which the workers moved. Two of the four runs had finished before the continuation.
2. **The source stayed open and visible.** The source conversation was not archived. It remained in the rail as if it still waited for the person, and the person asked why it had not been closed after the handoff; they archived it by hand.

`handoff-moves-workers` (shipped in v0.1.21) promised both: active workers move to the successor once the native opening is proven, and the source is retired separately. Its browser tests pass with a fake run, so the gap is in the real path (real Taskfleet runs in another repository than the conversation's workspace? runs whose waits had been stopped? the timing of the opening proof?), not yet known.

## Expected

- Continuing a handoff moves every still-active worker of the source to the successor in the same step, or the successor's first turn says plainly that they did not move and how to take them over. The successor never has to discover this from the person.
- After a successful continuation the source conversation leaves the person's queue: it is archived (restorable) once nothing live remains there, or it moves out of *Sinun vuorosi* with a line saying where the work continues.
- The agent guide does not let a successor claim a transfer it has not read; it reads ownership with `run list --creator-session current` before saying where workers are.

## Acceptance Criteria

- [x] Root cause established on the real path and written in the issue.
- [x] Regression test with a real (or real-shaped) Taskfleet run in a repository other than the conversation's workspace, continued after the source agent has stopped its waits: workers listed in the successor, not the source.
- [x] Source conversation no longer asks for the person after a successful continuation (archived or quiet with a pointer), covered by a browser test.
- [x] Guide text checked against the behaviour.

## Comments

### 2026-12-22T10:22:30Z · @worker

On a pilot installation Pi had saved the correct handoff opening and Habitat had already identified both active runs, including their separate repository. The native history placed a 132,242-byte provider system record before that opening. The proof reader stopped after 128 KiB, so it never saw the opening: the same deadline left ownership unchanged and skipped the separate source archive. The stopped waits did not prevent dispatch, and the proof path was unchanged between v0.1.23 and main.

### 2026-12-22T10:52:59Z · @worker

Verified with a 132 KB native system record, a worker in another repository and a stopped wait. The worker stays on the source until Pi proves the successor opened, then appears only on the successor. A source with no remaining work is archived; a source with unanswered questions stays open, moves to Hiljaiset and names the successor. The guide now distinguishes Taskfleet creator attribution from Habitat ownership and explains the read-only takeover check.

### 2026-12-22T10:52:59Z · @worker

All 14 handoff Chromium tests passed, including desktop and phone worker transfer and source retirement. Focused race-enabled Go, CLI and browser-host tests, contract validation, typecheck, lint, 278 focused web tests and 199 Pi companion tests passed. The full daemon package run had one unrelated inherited-router fixture failure, tracked as pi-companion-tests-inherit-taskfleet-router; its Go wrapper passed with the router variables unset. Independent review hardened the ownership retirement fence and confirmed the separate late-opening case, tracked as jatkumo-late-opening-keeps-source. No installed system was changed.
