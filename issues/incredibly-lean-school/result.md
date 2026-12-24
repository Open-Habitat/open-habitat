# Result

The Confirm step of **Settings › Own machines › Add a machine** now fits a
390 px dialog. `.om-fp` in `web/src/components/OwnMachines.css` wraps with
`overflow-wrap: anywhere`, so the SHA256 fingerprint stays readable in full
and the explanations, copy button and actions stay inside the dialog.

## Proof

`own-machines.spec.ts` ("the page and the dialog fit a phone") now asserts
that the wizard's `scrollWidth` does not exceed its `clientWidth` at the
Confirm step and captures that step. The assertion failed before the CSS
change (expected `true`, received `false`) and passed after it. The 390 px
capture was inspected: the fingerprint wraps over two lines in full and every
control sits inside the dialog border.

`./scripts/test-focused.sh --area web` passed after both changes (329 files,
2,876 tests).

## Limits

Only the Finnish 390 px capture and the existing 1280 px journey were viewed;
the wrapping is language-independent. No physical phone was used.

## Decisions for later review

- Added `overflow-wrap: anywhere` to `.om-fp`. The alternative was a smaller
  monospace size or a copy-only presentation; wrapping keeps the fingerprint
  visible in full without a redesign.
- Review level: self-review only; one presentational CSS rule and a browser
  width assertion.
