# Usage lists connected services

The daemon leaves out a service that the person has no sign-in or key for. That includes Codex signed in with an API key, which has no subscription, and a missing command-line tool. An unknown row carries a reason: the stored sign-in could not be read, or the service gave no report. A failed read shows one message instead of four unknown rings.

## Proof

- `TestSubscriptionUsageListsConnectedServices` failed first and validates the replies against the contract.
- The lab browser spec covers the empty list and the failed read.

## Limits

The real Codex, Antigravity and Claude tools were not run. Whether Antigravity is signed in comes from `agy login --status`, as in its settings.

## Decisions for later review

- **The Claude sign-in button is gone from Usage.** It showed only to a person with no Claude sign-in, who no longer has a row there. AI accounts has it.
- **Two reasons, not the exact cause.** A timeout and an unusable reply both read "gave no usage data"; the person can only try again in either case.
