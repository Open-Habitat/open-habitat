## Result

The catch-up and wait-reminder test fixtures now clear the inherited Taskfleet
router and state directory while they own the command search path. The Go
wrapper runs the same catch-up fixture and needs no separate environment
filter. The wait-reminder fixture can still run its fake Taskfleet's shell
utilities and restores the caller's environment on exit.

With a synthetic nonexistent `OH_TASKFLEET_ROUTER` and `TASKFLEET_HOME`, the
two Node specs reported 21 passes and the two expected failures before the
fix, and 23 passes after it. On the rebased tree with the same inherited
variables, the complete Node companion suite passed all 200 tests. The
race-enabled focused daemon check also passed `TestProcessCatchUpLogic`.
No live router or installation was used for this proof.

## Decisions for later review

Isolate the environment in the Node fixtures rather than sanitizing only the
Go wrapper. This covers both entrypoints and exercises the production
companion's existing `PATH` behavior without a runtime change.
