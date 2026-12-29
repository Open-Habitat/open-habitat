---
created: 2026-12-29
updated: 2026-12-29
type: bug
status: testing
priority: high
provenance: other
provenance_detail: nightly whole browser suite red case on ed4c258ef
source_ref: taskfleet:01mazkbkqhty3enz0xa7rhvmw8/observed:archive-processes-1440-fi-409
originating_run: 01mazkbkqhty3enz0xa7rhvmw8
originating_run_kind: spinoff
---

# Archiving with process agreement fails as control_uncertain when another process exits

## Description

In the whole ordinary browser suite on `ed4c258ef`, `web/tests/archive-processes.spec.ts:125` at 1440 fi received 409 instead of 200 from the `conversation_archive` request that agreed to stop `preview` and `tests`. The conversation stayed active and no processes were stopped.

The response body was `409` with code `control_uncertain`, not `archive_stale`. The browser could not distinguish that code from `workspace_changed`, so it showed the person "Arkiston muutosta ei tehty … Tila muuttui toisaalla. Päivitä tiedot ennen uutta yritystä. Keskustelu palautettiin listaan." ("The archive was not changed … The state changed elsewhere. Refresh before trying again. The conversation is back in the list."). Nothing had changed in the conversation; the daemon's process census could not read another same-UID process on the host.

## Observed cause

`archiveInput` maps `ConversationController.piWriter` returning `"unknown"` to `409 control_uncertain`. `piWriter` scans every same-UID `/proc/<pid>`. A process that is exiting (or between exec/exit with no address space) briefly appears with an empty `cmdline`, state R, and `/proc/<pid>/fd` owned by root (`hidepid=invisible` / non-dumpable transition), so the inspection fails and returns `"unknown"`. `piWriter` retries after 100 ms, but the retry rescans all of `/proc` and can catch a different exiting process from other work on the host; then the archive is refused even though nothing points at this conversation. This reproduced with `archive-processes.spec.ts` under short-lived process churn and `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250` (`409` on the confirmation request, same "state changed elsewhere" notice).

## Expected

A process that has exited or no longer has an address space cannot be a Pi writer and must not make another conversation's archive unconfirmed. A transient unreadable process is looked at again after settling; only the same process still being unreadable blocks the archive. An unrelated process starting or exiting during the retry does not.

## Acceptance Criteria

- [x] `piWriter` retries the same pinned process, not a fresh full `/proc` scan, so a second transient process cannot turn a settled one into a refusal.
- [x] Process field reads treat `ESRCH`/`ENOENT` on the pinned descriptor as gone.
- [x] A Go regression test makes an unreadable process disappear while another one appears and proves the archive still succeeds.
- [x] The focused `archive-processes` spec passes under repeats with process churn and under `OH_CPU_THROTTLE`/reply jitter.
