## Result

Duplicate of @pi-companion-tests-inherit-taskfleet-router, which already covers
`TestProcessCatchUpLogic`. The Node fixture now controls router discovery,
so the Go wrapper needs no separate change. The two affected Node specs
passed 23/23 after the fix with a synthetic inherited router and state
path, and the race-enabled Go wrapper passed under the same conditions.

## Decisions for later review

Keep the Go and Node reports together: the Go wrapper executes the same Node
fixture, so a separate Go-only environment filter would leave the standalone
companion test broken in the same worker environment.
