# Result

The refusal now names the question's current recommendation and carries it in
its example, both when `recommended` is missing and when it points at no
option. A question without a recommendation still gets null. An agent
withdraws a recommendation by sending null itself, as before.

## Proof

`internal/daemon/pi-device-test/open-questions.test.mjs` reads the example out
of the refusal: the current index for a question with a recommendation, null
after it was withdrawn. The first assertion failed before the change.
Self-reviewed only.

## Limits

Not tried with a live model. That an agent copies the example was seen in the
trial with two models; that it now keeps the recommendation is what remains to
be seen.

## Decisions for later review

- **`recommended` stays required.** The alternative was to read a missing
  field as "unchanged", which needs no second call. The field was made
  required on purpose, so that an agent whose reply changes its advice cannot
  leave the page showing the old one.
