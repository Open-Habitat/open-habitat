# Result

Test fix; no product change.

`heldHarness.nativeName` used the exact reader and failed the test when it
answered "unknowable right now", also inside `eventually` polls that
overlap Pi's append to the session file. The harness now has
`nativeNameNow`, the reader's answer as it stands, and `named`, which is
true only for a readable name equal to the wanted one. The three polls
(turn settled, continued conversation named, taken-over conversation
named) use them and treat unknowable as not yet. `nativeName` keeps its
fatal for single reads made after the file has settled.

## Verification

Three consecutive `./scripts/test-focused.sh --area go --go-package
./internal/daemon` runs (race detector), all `ok`.
