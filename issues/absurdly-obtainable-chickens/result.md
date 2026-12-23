## Result

The four reported specs (document preview, integrations, integration settings,
and reading position), plus the Finnish source scan, passed together three
consecutive times with Vitest `--maxWorkers=2`: 5 files and 76 tests on every
run (14.95 s, 19.28 s, 19.21 s). The 1-minute load was 10.51–11.63 on a
16-CPU host, well below the reported overload. No reproduction under those
conditions; no fixture or product changes. The fast web script also passed
lint, type checking and all 2,760 tests in 316 files on the rebased tree.
These runs do not establish that the same checks will meet their deadlines
under the original overload.

## Decisions for later review

Close as cannot reproduce rather than changing test deadlines or fixtures:
the same affected specs passed repeatedly without any such change, and the
runs did not identify a particular race to fix.
