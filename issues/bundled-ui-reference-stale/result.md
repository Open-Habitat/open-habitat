# Result

The standalone generator check reproduced the drift. Focused web checks already
skip it: release packaging regenerates the embedded reference in a private
source tree, while direct Go builds embed the checked-in snapshot. The focused
check regression now asserts that drift is not reported, and `TESTING.md`
gives the separate refresh and verification commands for direct Go builds.

The snapshot refresh and final checks follow the pending site-rule copy changes.

## Decisions for later review

- Keep reference freshness out of focused web checks rather than require a
  regeneration on each copy or feature edit. Packaging already uses current
  sources; requiring updates would add generated diffs to ordinary UI changes
  just to keep the direct-build snapshot current.
