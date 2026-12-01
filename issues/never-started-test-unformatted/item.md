---
created: 2026-12-01
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: v0.1.11 clean gate failure
source_ref: taskfleet:01m8sq9jf84hsdf3n3xbtht778/gate-finding:never-started-test-gofmt
originating_run: 01m8sq9jf84hsdf3n3xbtht778
originating_run_kind: spinoff
lane: v0111-gate-fixes
lane_seq: 2
preparation: ready
closed: 2026-12-02
---

# Unformatted never_started_linux_test.go makes the clean gate change the tree

## Description

The clean gate's `go fmt ./...` rewrites `internal/daemon/never_started_linux_test.go` on commit e1593f85e, so the gate ends with "green gate changed the clean tree" and its receipt records `checkout_unchanged: false`, which the release cut refuses.

## Observed

v0.1.11 release gate (clean VM): final-checks failed with

```
 M internal/daemon/never_started_linux_test.go
error: green gate changed the clean tree
```

The diff is gofmt (Go 1.27.1) splitting three one-line function literals containing a statement, e.g. `h.post(func(w http.ResponseWriter, r *http.Request) { c.stop(...) }, "")` at lines 95 and 138, and the `c.continueEnded` literal at ~142. Locally, `gofmt -l` on the committed file lists it. The file came in with d98208831 (never-started conversation can be closed).

## Fix

Run `gofmt -w internal/daemon/never_started_linux_test.go` and commit. Consider having `scripts/test-focused.sh --area go` (or the pre-push path) fail on `gofmt -l` output, so an unformatted file is caught before the release gate.

Blocks v0.1.11: a failed receipt with `checkout_unchanged: false` cannot carry a known-test-defects exception.
