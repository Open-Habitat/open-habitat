# Result

Fixed test teardown, not the product. The test started the whole catalog but
only deferred `sync.stopAll`, followed by context cancellation. That reaps sync
children, not the catalog's startup alignment or login cleanup. Cancellation
requests shutdown without joining it, so `t.TempDir` could start removal while
catalog work was still finishing writes. The production `Catalog.Stop` already
cancels, shuts down and waits for that work.

The test now defers `Catalog.Stop` immediately after Start. Its exchange timeout,
held final pass and pass assertions are unchanged.

## Evidence

Base: `972c7aa6f` plus this commit's one-test diff.

- Before: 20/20 focused repetitions passed; the historical directory-not-empty
  failure did not recur. Source inspection establishes the missing lifetime join.
- After: 20/20 focused repetitions passed under the race detector and one
  parallel CPU hog. Both batches used a 240-second outer timeout and a
  230-second hog timeout.
- Each repetition: `umask 077; GOFLAGS='-run=^TestDropboxFinalPassOutlastsTheExchangeTimeout$'
  ./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations`.
- Full affected package: `timeout 300 ./scripts/test-focused.sh --area go
  --go-package ./internal/daemon/integrations` passed with race detection (43.466 s).
- Logs: `/var/tmp/agent-keep/gate-flakes-wave-2/dropbox-before.log`,
  `dropbox-after.log`, `integrations.log`.

## Decisions for later review

Use the existing public catalog lifetime boundary rather than a sleep, a
TempDir cleanup retry or a second test-only wait mechanism. Focused self-review:
Stop runs before temporary directory cleanup even on assertion failure and joins
all catalog background work. No product, daemon state or authorization code was
changed; independent review and live installation evidence are not required.
