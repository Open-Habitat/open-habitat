# Result

The standalone generator check reproduced the drift. Focused web checks already
skip it: release packaging regenerates the embedded reference in a private
source tree, while direct Go builds embed the checked-in snapshot. The focused
check regression now asserts that drift is not reported, and `TESTING.md`
gives the separate refresh and verification commands for direct Go builds.

Regenerated after the site-rule wording landed. The 305 index entries resolve
and the fenced source matches the current input files. Checked the diff for
stale or misleading content, including the distinction between an unreadable
rule and an intentional pause, the data discarded by the disposable browser,
and what remains available when workspace VS Code is off. No generated files
were hand-edited.

`python3 scripts/generate-ui-reference.py --check` passed from a clean checkout.
`python3 scripts/test-ui-reference.py` passed all three tests, including the
packaging fixture with a stale file and an obsolete file. The focused web
check passed all 2,842 tests. This was not a release build or a live trial.

The companion catalog pass read 133 flagged entries in each Chinese variant
and 28 in Japanese. It kept wording that already matched, corrected meaning
where needed, and recorded all three source baselines. `--stale` now reports
zero changed and zero untranslated entries in each. This is not a native-reader
review; language status is unchanged.

## Decisions for later review

- Keep reference freshness out of focused web checks rather than require a
  regeneration on each copy or feature edit. Packaging already uses current
  sources; requiring updates would add generated diffs to ordinary UI changes
  just to keep the direct-build snapshot current.
