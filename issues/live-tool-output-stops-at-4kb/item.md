---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: found while preparing a prototype round (code reading)
source_ref: taskfleet:01m9pw5k3dxrkceps5bf0jyjc6/live-tool-output-head-truncation
originating_run: 01m9pw5k3dxrkceps5bf0jyjc6
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# Live bash output stops advancing after about 4 KB on a running tool card

## Description

## Problem

A running bash card's live output stops advancing once the command has printed about 4 KB, although the command keeps printing. The card still says "ajossa", so a long build looks frozen at around its 50th line until it finishes.

## Why (read from the code)

- Pi's bash tool sends a `tool_execution_update` every ~100 ms while output arrives. Its `partialResult` text is a tail snapshot of the output so far (Pi's own tail truncation, about 2000 lines or 50 KB).
- The daemon (`internal/daemon/pi_events_linux.go`, the `tool_execution_update` case) passes that text through `liveResult` → `liveText`, which keeps the **first** 4096 bytes and appends `...`.
- So between ~4 KB and Pi's own tail limit, every update carries the same first 4 KB. The browser replaces the previous `tool.updated` for the call (`web/src/app/conversationEvents.ts`) with an identical text, and `BashToolCard`'s running `OutputBox` stops moving. After Pi's tail window starts sliding, the browser gets the first 4 KB of a 50 KB window, which is still not the latest output.

Final results are not affected; they arrive through native history.

## Reproduce (synthetic)

In a conversation, ask the agent to run `for i in $(seq 1 400); do echo "rivi $i: kukkakaupan synteettinen tuloste"; sleep 0.1; done`. With the work visible, the open card's output should stop at about line 90 (4 KB) while the call keeps running for ~30 s more, then jump to the full output when it finishes. (Not run live; derived from the 4096-byte bound in the code.)

## Direction

For `tool.updated`, keep the **end** of the partial text within the bound, not the start (on a UTF-8 and line boundary, with a leading marker), so the live tail is the latest output. Any future "latest output line" on a running card (prototype round `2026-12-13-tyokortin-tuloste-1`) depends on this.

## Acceptance Criteria

- [x] A running Bash card shows newer output after the cumulative result exceeds 4 KiB.
- [x] The preview stays within its byte limit, respects UTF-8 and line boundaries, and does not change completed results.

## Resolution

### 2026-12-13T06:25:23Z · @issuectl

Running tool previews retain the latest UTF-8-safe lines within 4 KiB; final results are unchanged. Verified with the Go journal regression and the host-backed Bash card test.
