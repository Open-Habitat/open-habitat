# Result

A schedule's model refusal row now fills its container at 1440 px and reads
in normal lines. The collapse was in the shared `.ah-service-failure` row:
it is an inline-size container, so size containment gives it zero intrinsic
inline width in any parent that shrink-wraps. `ServiceFailureRow.css` now
sets `width: 100%` on the row through `:where(.ah-service-failure)`, leaving
callers with their own width (`.sb-viewer-failure`, `.sb-failure-toast`) in
control regardless of stylesheet order.

The same check found two other shrink-to-fit parents that collapsed the row
and are fixed by the same rule:

- onboarding AI options `.ah-claude-onboarding`, `.ah-google-onboarding` and
  `.ah-key-embedded` (`PiOnboarding.css`, grid with `justify-items: start`);
- the batch lookup outage row in Server Access (`.sa-batch-item`, flex row).

No other `.ah-service-failure` parent in the tree shrink-wraps the row.

## Proof

- `scheduled-runs.spec.ts` ("a chat-only default pauses a run and a
  schedule-only model repairs it") now asserts that the refusal row's width
  matches its parent at 1440 px and captures the schedule page. The assertion
  failed before the CSS change (expected `true`, received `false`) and passed
  after it; the 1440 px capture shows the refusal in readable lines.
- New `provider-login-layout.spec.ts` case "a credential read failure fills
  its onboarding row" failed before the CSS change (the zero-width row was
  not visible) and passed after it.
- New `server-access.spec.ts` case "a batch lookup outage fills its row"
  failed before the CSS change at the same zero-width row and passed after it.
- `./scripts/test-focused.sh --area web` passed (329 files, 2,876 tests).

## Limits

Only the touched and new browser cases were run; the full browser suite was
not. No other interface language was separately captured; the fix is
layout-only.

## Decisions for later review

- Fixed the shared `.ah-service-failure` row with zero-specificity
  `width: 100%` instead of adding `justify-self: stretch` only under
  `.sc-model-setting`. The alternative was the schedule-specific grid rule
  named in the issue; the shared rule also repairs the onboarding grids and
  the Server Access flex row, which had the same collapsed row.
- Review level: self-review only; presentational CSS plus browser width
  assertions, with no authority, session or contract change.
