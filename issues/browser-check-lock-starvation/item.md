---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed while running focused regression checks
source_ref: taskfleet:01mak16whrydqxab5e4vzywp9w/observed:browser-lock-waiter-starves
originating_run: 01mak16whrydqxab5e4vzywp9w
originating_run_kind: spinoff
preparation: ready
closed: 2026-12-24
---

# Queued browser checks can starve behind consecutive batches

## Description

A focused Playwright check can remain queued across many successful browser batches and hit its command timeout before running a test. In one observed run, the waiting check saw at least five successive lock holders over more than half an hour while a batch driver repeatedly released and reclaimed the shared browser lock. A bounded attempt timed out without starting Chromium.

This is not one slow batch holding the lock for too long. `scripts/browser-suite-lock.py` makes a waiting caller sleep for two seconds between non-blocking `flock` attempts. A newly invoked wrapper tries immediately, so batches launched back to back can take every gap ahead of an older waiter. Separate checkouts share this host lock.

A small local reproduction can use a disposable lock file: invoke the wrapper repeatedly with short sleep commands as one driver, and start a one-off wrapper while the first sleep is running. Look for holder changes in the waiter without an acquisition. The real impact is that a runnable, small regression check can miss its delivery window despite the browser resource repeatedly becoming free.

Keep the single browser budget, child-lifetime protection, bounded waits and holder diagnostics. Give an already queued caller an opportunity to acquire the lock between batches rather than bypassing serialization or requiring the batch driver to know about every waiter.

## Resolution

### 2026-12-24T04:48:13Z · @issuectl

The regression reproduces barging on the old script and verifies FIFO, old-lock interoperability, cancellation and dead-waiter recovery on the test host.
