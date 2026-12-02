---
created: 2026-11-28
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: full clean gate during server-browser-frame round 4
source_ref: taskfleet:01m8h9jc3sg64cv9snm4gqhxxw/gate-flake:dropbox-final-pass-tempdir
originating_run: 01m8h9jc3sg64cv9snm4gqhxxw
originating_run_kind: spinoff
lane: gate-flakes
lane_seq: 7
preparation: ready
closed: 2026-12-02
---

# TestDropboxFinalPassOutlastsTheExchangeTimeout leaves files behind its TempDir under load (gate flake)

## Description

## Description

`internal/daemon/integrations` › `TestDropboxFinalPassOutlastsTheExchangeTimeout`
failed once during a full clean gate (`./scripts/ci-local.sh --clean --json`,
Go/contracts phase running beside the browser suites, load average ~8) with:

```
--- FAIL: TestDropboxFinalPassOutlastsTheExchangeTimeout (2.12s)
    testing.go:1617: TempDir RemoveAll cleanup: unlinkat /var/tmp/ohc.<random>/TestDropboxFinalPassOutlastsTheExchangeTimeout<n>/001: directory not empty
```

The assertions passed; `t.TempDir()`'s cleanup found the directory still being
written, which points at a goroutine or child process of the test (the final
sync pass the test outlasts) still creating files after the test returned.
Three isolated reruns of the test passed.

## Reproduce

Run the full gate on a loaded host, or loop
`go test ./internal/daemon/integrations -run TestDropboxFinalPassOutlastsTheExchangeTimeout -count=50`
under CPU load. The fix is to wait for the test's background work before it
returns (or stop it in a `t.Cleanup` registered after `t.TempDir()`).
