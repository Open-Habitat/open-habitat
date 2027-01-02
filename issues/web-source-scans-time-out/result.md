# Result

Both full-source web guards now avoid work that cannot change their answer:

- The type-scale guard reuses the CSS roots it already parsed for the
  size-variable graph and skips TS/TSX files that name neither `font` nor a
  tracked size variable before running the syntax parse. Every stylesheet and
  every candidate inline size is still checked.
- The Finnish guard skips a source file before parsing when it contains no
  Finnish letter, catalog word, or escaped/entity form that could produce one.
  The catalog word list is built during module setup, and the scan is split
  into four balanced batches so each test case has its own deadline under host
  contention. All source files are still scanned; the synthetic string,
  template, JSX and comment case still passes.

## Proof

Idle focused runs dropped from 2062 ms to 212 ms for the type-scale scan and
from 1878 ms to 186–514 ms per Finnish batch. Three repeats of both test files
with two workers pinned to one core alongside eight CPU load processes passed
all 25 tests; the slowest batch took 2240 ms, under the unchanged 5000 ms
deadline. No product source or assertion was weakened.

## Limits

This proves the source guards under artificial load and repeat runs; the whole
web suite was not rerun by this worker. The Finnish scan still parses files
whose candidate text came from a comment, conservatively keeping the guard
sound.
