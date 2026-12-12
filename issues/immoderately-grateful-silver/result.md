# Result

The proxy-token save test now requires `conflict` with no error when an Anthropic subscription is already stored, then compares every byte of `auth.json` with the original fixture. The Google test requires the generic seed to report `already_present` when offered a different token, with the credential file unchanged.

The site-key HTTP handler accepts Google API keys under the installed provider policy. The Google test sends the same per-person token the gateway would send and requires `already_current` without changing the existing credential, including its source and suffix. The handler test also checks that a key-backed subscription route (`zai`) is refused. No product behavior changed.

## Verification

- Both proxy-token tests and `TestSiteKeyHandler` passed through `scripts/test-focused.sh` under `umask 077`.
- `./scripts/test-focused.sh --area go --go-package ./internal/daemon` passed the full daemon package with the race detector. No browser or live-installation checks were needed for this tests-only patch.
- Focused self-review and one independent credential-focused review (Claude Fable 5.2). The review prompted use of the production-shaped same-token HTTP request and clarified the seed test comment. The reviewer rechecked the final diff and found no blockers.

## Decisions for later review

- Assert Google acceptance rather than preserve the old rejection expectation: the installed registry allows Google’s `api_key` route, not subscription routes. Asserting rejection would require changing product policy; the observed behavior matches the registry’s documented decision.
