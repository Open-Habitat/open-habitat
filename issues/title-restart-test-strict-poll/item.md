---
created: 2026-12-02
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: v0.1.11 clean gate failure (attempt 2)
source_ref: taskfleet:01m8sxcz1tfw73zvv55873gmy5/gate-finding:title-restart-test-strict-poll
originating_run: 01m8sxcz1tfw73zvv55873gmy5
originating_run_kind: spinoff
lane: v0111-gate-fixes-2
lane_seq: 4
preparation: ready
closed: 2026-12-02
---

# Title-after-restart test fails when its poll reads a session file mid-append

## Description

## Description

`TestTitleLostInRestartIsWrittenAfterContinuation` (`internal/daemon/conversation_name_linux_test.go`) polls `h.nativeName(id)` inside `h.eventually("continued conversation named", …)` (line 319) while the second daemon's fake Pi is appending to the session file. `nativeName` uses `nativeNameExact`, the strict reader that writers use: it reports "unreadable" when the file's size or mtime changed during the read (`readNativeName`, `internal/daemon/history_linux.go`), and the helper turns that into `t.Fatalf("unreadable native name of …")` instead of letting the poll try again.

## Observed

v0.1.11 release gate on 7c3686a78 (clean CCX43 VM, full `go test -race ./...`): failed after 0.10 s with `conversation_name_linux_test.go:319: unreadable native name of <id>`. The test is unchanged since 593171b22 (17.11.2026) and has passed in earlier gates; it fails only when the poll's read overlaps an append.

## Why it is the test

The strict "unknowable right now" answer is the product's deliberate contract for writers, which retry. A polling test should treat it as "not yet": in `eventually`, use the display reader or return false on `!ok`, and keep the fatal only for single reads made after the file is settled. Because the cut's known-test-defects route accepts only browser phases, this flake blocks a cut whenever it recurs.
