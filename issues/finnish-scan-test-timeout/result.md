## Result

The Finnish source scan spec passed three consecutive runs alongside the four
other reported timeout specs with Vitest `--maxWorkers=2` (5 files, 76 tests
passed on each run). The 1-minute load was 10.51–11.63 on a 16-CPU host,
well below the reported overload. The scan was unchanged and kept its
5-second deadline. The complete fast web script subsequently passed with
316 files and 2,760 tests on the rebased tree. These runs do not establish
its cost under the original load or rule out a future overload-related timeout.

## Decisions for later review

Close as cannot reproduce rather than widening the budget: the scan completed
at the existing deadline on every rerun, so there is no evidence here of a
race or a scan that regularly needs a larger budget.
