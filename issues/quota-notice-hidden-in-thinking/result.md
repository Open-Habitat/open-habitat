## Analysis

The recording was unavailable. The exact event seen in the report is therefore unconfirmed; the regression uses synthetic Pi frames and a synthetic native session.

- **Claude subscription:** In the pinned Claude bridge (0.12.0), Claude Code's SDK `rate_limit_event` with `status: rejected` emits a Pi UI `notify`. Habitat classifies `extension.visible` as work, so that notification was behind the same collapsed stage as thinking. On a failed SDK result, the bridge sets the Pi assistant message's `stopReason` to `error` and carries the quota wording and available reset time in `errorMessage`. Its `<synthetic>` quota message retains text blocks without streaming them as model output; the bridge does not turn the error into a thinking block. Normal SDK thinking streams separately as `thinking_delta` and is rendered as collapsed work.
- **ChatGPT subscription and Pi API routes:** Pi's Codex provider carries the terminal error in the same assistant message, with an approximate retry delay if its HTTP parser received `resets_at`. Anthropic API, Gemini and other Pi providers likewise report terminal throttles through `stopReason: error` and `errorMessage` (often HTTP 429 or a provider quota code). Habitat's live `message_end` lifecycle event carried only the generic error signal; the saved projection omitted the raw error on purpose. Unless the provider had also returned visible text, there was no useful explanation on the turn.
- **Fix:** Lift the bridge's live blocking notification out of work. Classify limit failures in the native assistant projection shared by settled `history.entry` events and history pages. Recognize standalone limit notices in thinking and recover reset information from synthetic assistant text on failed replies. The browser renders the limit and its route outside the stage disclosure; the original reasoning and any partial answer remain available. No raw provider error is promoted.

## Review

Focused self-review and an independent, targeted GPT-6 Astra review followed by a narrow Claude Fable check. The review found that a Codex retry delay such as 403 minutes was being read as an HTTP authentication refusal, suppressing the quota notice. Numeric authentication signals now require a status-shaped prefix or explicit HTTP status. Regression cases retain the exact Codex message shape and cover the existing Pi authentication formats.

On integration with the Stop/dialog changes, focused self-review and independent Claude Fable 5.2 and GPT-6 Astra review found no conflict in turn control, journal delivery or the contract. The two generated-file conflicts were resolved by regenerating from the combined schemas; the source patch was unchanged. Review and assessment are in `/var/tmp/agent-keep/quota-notice-hidden-in-thinking/`.

## Verification before integration

- The focused browser spec passed three Chromium runs with the same scenario: a notice is visible outside the closed thinking stage from the live journal while history reads are held, and the notice and native reset time are still visible after reload.
- Web static, unit and component checks and the contract/schema check passed. The new Go native-projection and auth regressions passed in the full daemon package run.
- The full daemon package remains red on `TestProxyTokenIsPiKeyWithSuffixAndMovesAKey` and `TestProxyTokenForGoogleKeys`. These are the unchanged baseline failures already tracked in `immoderately-grateful-silver`. The fix is preserved on the worker branch; the issue is not closed or merged with the required check red.

## Verification on the integration base

- The web static, unit and component suite passed (2,568 tests). `provider-limit.spec.ts` passed in three separate focused Chromium runs with reply jitter. It exercised the Go browser-host fixture and production web bundle, verified journal delivery while history reads were held, and verified the reset time after reload without opening thinking.
- Contract validation and generated fingerprints passed. The generated Go contracts package compiled. The race-enabled daemon regressions for native limit projection, auth classification and pending-dialog Stop passed.
- The full race-enabled daemon suite failed only on the two pre-accepted proxy-token baseline tests named above, on base `8b0cb054c`. The full suite was not green. Logs are in `/var/tmp/agent-keep/quota-notice-hidden-in-thinking/`. No live provider or deployment was used for this verification.

## Decisions for later review

- Use the existing native history and event projection, not a second store or a rewrite of Pi transcripts. This repairs matching historical turns and uses the same notice after live settlement and reload. A live bridge notice is provisional while the native message is being saved.
- Use the actual provider recorded on the assistant message, not the current model setting. Preserve a clock-only reset without inventing a date or time zone; derive absolute times from explicit timestamps or a provider's saved retry estimate. If the provider did not retain reset information in Pi, show no reset time.
- Match standalone message forms rather than scanning reasoning for quota keywords. Warnings about *approaching* the limit and notifications that a successful request is billing to Extra Usage are not terminal turn failures and are unchanged.
- Keep recovery handling separate from this integration. A reproduced post-retry warning is tracked in `@totally-unsightly-bells`. Suppressing it based on the next assistant entry would hide real failures before independent native turns; a fix needs evidence that the later outcome belongs to the same attempt. Do not separately file the narrow provisional/saved overlap: it requires an early read without settlement proof, and assistant journal delivery already retires the provisional warning.
