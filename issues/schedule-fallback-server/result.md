# Result: schedule fallback model, server half

## What changed

- A schedule stores an optional `fallback_model`, separate from its own
  `model`. Create and update check it like the model (known, able to do
  scheduled runs, allowed by the site's AI rules) and refuse the schedule's
  own pair (`fallback_model_conflict`). `open-habitat agent schedule create`
  and `update` set and clear it with `--fallback-model PROVIDER/MODEL`
  (empty clears), and `show` and `list` print it.
- The wire contract has the fields the browser half needs and no page code
  was touched: schedule `fallback_model`; run `fallback_model` and
  `fallback_reason` (`model_unavailable`, `schedule_model_required`,
  `provider_usage_limit`, `provider_rate_limit`, `provider_access_denied`);
  person action `set_fallback_model` with `fallback_model` (empty clears).
  Contracts were regenerated.
- Before launch, when the schedule's own model is missing or its sign-in has
  ended (`model_unavailable` or `schedule_model_required`), a usable fallback
  starts the run directly. When the provider refuses the first request
  (allowance, rate limit, denied access), the daemon waits for Pi's final
  turn outcome (after Pi's own retries), then switches the same conversation
  with Pi's `set_model` and sends the same instruction again, only if the
  agent produced no text and called no tool. One run record, one conversation
  and one failure toward the pause after three. Both models and the reason are
  recorded; if neither works the run fails with both named.
- A fallback removed later leaves the run failing as before. A fallback that
  becomes unusable later is not used and does not pause the schedule. A site
  rule that forbids the schedule's own model still skips the run as today and
  is not gone round with the fallback; fallback providers are checked by the
  same site rules.
- Fallback values and run fallback records live in
  `~/.local/state/open-habitat/schedule-fallbacks.json` beside
  `schedules.json`, so `schedules.json` keeps its old shape.
- Agent guidance (agent CLI skill and short host guide), the people's guide
  (`docs/product.md`, shown on the website), the operator guide and the
  `[Unreleased]` changelog are updated as the maintainer decided.

## Policy guidance recorded as the maintainer decided

The fallback is set per schedule under the current model according to the
person's own policy in their instructions; no setting, store or page is added
for the policy. Before creating a schedule or changing its model, the agent
looks for that policy and sets the fallback by it. When there is none and the
schedule's model comes from a subscription whose allowance can run out, the
agent encourages the person once, briefly, to say which model takes over from
which, whether it may be billed by use, and which work should rather fail than
run on another model, offers to write the answer into their instructions and
to go through existing schedules by it, does not choose silently, does not
hold creating the schedule for the answer, and does not ask again after a
decline. It may remind the person of a model's billing when relevant. The
people's guide gives one short made-up example policy and says plainly that a
run stopping in the middle fails; it mentions that a subscription continuing
as billed extra use goes on without the fallback. No billing detection or
spending limit was built.

## Proof

- New Go tests prove: old schedule files load; a strict older reader accepts
  the new `schedules.json` with no fallback fields in it; fallback values
  round-trip and orphan sidecar entries are ignored/pruned; CLI validation
  and body handling; create/update/browser set/clear and all model/site
  refusals; setting or clearing a fallback and resuming with an unusable
  fallback now validate only what changed; resuming with an inherited model
  equal to the fallback is allowed unless selection fields change; preflight
  fallback when the own model or credential is gone and both models failing;
  provider refusal after Pi-side retries (including the fake Pi writing two
  refused attempts) switching the same conversation and resending the
  identical instruction with one run and one conversation; Claude's limit
  notice in failed content, with the prefixed error message, counts as
  produced nothing while real partial text still counts as output; Gemini's
  raw and prefixed 429/RESOURCE_EXHAUSTED envelope yields rate-limit evidence;
  person stop during retry wait, a turned-off scheduled-runs switch, and a
  site rule forbidding the own model all stopping the fallback; an untried
  fallback after a restart leaving no live conversation not recorded; site
  rule forbidding the own model skipping at launch; fallback becoming
  forbidden later not stopping the schedule. Schedule GET routes that settle
  runs extend their write deadline to 45 s.
- Real pinned Pi binary test (`TestPiRPCNativeFallbackOnRefusedEmptyTurn`):
  a local synthetic provider refuses the initial model with HTTP 429 after
  Pi's retry, the final branch has no text/tool and `provider_rate_limit`
  evidence (also through `runOutcomeWithFallback`), then production
  `switchModelForRetry` changes the model on the same conversation, the
  instruction is sent again, the same session answers on the fallback, and
  its history has the fallback model change and answer.
- I temporarily disabled both fallback paths and saw
  `TestScheduleFallbackAtStartWhenOwnModelIsUnavailable` and
  `TestScheduleFallbackAfterRefusedFirstTurnInSameConversation` fail, then
  restored the code and saw them pass.
- Checks run: contracts area (including regeneration check), full
  `./internal/cli` Go package, targeted daemon suites covering schedules,
  branch scanning, host context, AI/site rules and the native Pi fallback
  test, `python3 scripts/validate-project-view.py`, `git diff --check`.
  The full `./internal/daemon` package run did not finish within 900 s and
  was terminated; the affected tests above passed in focused runs.

## Limits

- Only the start is covered: once the agent has produced text or called a
  tool, a later provider failure fails the run as before. There is no chain
  of more than one fallback.
- The same conversation keeps the failed empty attempt before the fallback
  turn in native history; the person sees one conversation and one run.
- On downgrade an older Habitat reads `schedules.json` safely (schedules are
  kept), ignores `schedule-fallbacks.json`, and therefore runs without the
  fallback and does not see run fallback records. If it writes a model equal
  to a retained sidecar fallback, the newer runtime treats the fallback as
  unusable (`fallback_model_conflict`) and skips it rather than stopping the
  schedule.
- Habitat does not read or show whether a subscription continues as billed
  extra use; the code only reacts to provider refusals. Pi carries a
  `warnings.anthropicExtraUsage` setting default, not surfaced by Habitat.
  Provider refusal detection is `scheduleFailureFromProvider` and the
  existing Claude/OpenAI limit notices.
- No browser work was done here (`schedule-fallback-browser` is next); the
  contract fields are ready and the page was untouched.

## Decisions for later review

- **Same conversation, not a new one.** Choice: after final empty refusal,
  change the existing Pi conversation's model and resend the instruction.
  Alternative: create a new conversation for the run and archive the failed
  empty one. Why: no stray failed conversation per morning, no archive
  lifecycle or second conversation, and verified against the real Pi binary.
  The failed attempt remains in history before the fallback answer.
- **Sidecar file for the new persisted fields.** Choice: keep
  `schedules.json` exactly its old shape and store fallback values and run
  fallback records in `schedule-fallbacks.json`. Alternative: add fields to
  `schedules.json` and rely on strict readers accepting them (they do not; an
  older Habitat's `DisallowUnknownFields` would reject the whole file).
  Why: a downgrade must not lose schedules. Cost: two files, sidecar written
  first, orphan records ignored on read and pruned on save.
- **Flat run fields.** Choice: run keeps `model` as its own/first pair and
  adds `fallback_model` plus `fallback_reason`. Alternative: a nested
  `fallback` object or replacing `model` with the used pair. Why: matches the
  existing flat schedule/run wire style and lets the browser show both pairs
  and why without changing existing `model` meaning; refused attempts still
  have `model`.
- **Browser action name.** Choice: `set_fallback_model` with
  `fallback_model`, mirroring `set_model`. Alternative: extend `set_model`.
  Why: keeps setting the own model and its fallback independent and atomic,
  including clearing one without touching the other.
- **Preflight also covers `schedule_model_required`.** Choice: an inherited
  model with no unambiguous native default counts as missing and can use an
  explicit fallback. Alternative: only `model_unavailable` triggers fallback.
  Why: the schedule's own model cannot be used at start either way, and the
  fallback is explicit.
- **Unusable fallback names both models in the failed run.** Choice: when a
  configured fallback is checked at the start but fails validation, the run
  still records `fallback_model` and the primary reason, and fails as before;
  equality with the own model is ignored as no distinct fallback. Why: the
  run says both models were considered without inventing a success. At the
  retry point after a refusal, the conversation is reserved before anything
  is persisted, so a missing live conversation after a restart fails without
  naming a fallback that was never tried.
- **Edit validation checks only what changes.** Choice: changing or resuming
  the own model validates it but tolerates an unusable fallback; clearing a
  fallback validates nothing; setting a fallback validates it and distinctness
  without requiring the own model to be currently available. Alternative:
  validate both every time, which blocked clearing a fallen-back schedule's
  fallback, resuming with an unusable fallback, and setting a fallback when
  the own model was already gone. Why: a fallback that becomes unusable must
  not stop the schedule or block repair.
