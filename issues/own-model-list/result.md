# Result: the server keeps a person's own list of models

## Contract for the browser

The wire authority is `contracts/v1/pi-model-list.schema.json` (example
`contracts/v1/examples/pi-model-list.json`) and the schedule additions in
`contracts/v1/agent-schedule.schema.json`. A browser of the previous version
receives the old shapes unchanged.

### `GET /api/v1/pi/model-list`

Returns ordered entries, the models used by schedules or personal workspace
defaults, newer-version offers, and kept-old answers.

- `chosen`: `true` when Pi's `enabledModels` holds the person's list; `false`
  when this is the starting list computed from the catalog. A read never
  writes Pi's settings or the account preferences.
- `entries[]`: `provider`, `model`, `thinking` (one of `off`, `minimal`, `low`,
  `medium`, `high`, `xhigh`, `max`), `used_by.schedules[]`
  (`{id,name}`), `used_by.workspaces[]` (`{id,name}`).
- `entries[].update` (optional): `{provider, model, name, thinking_levels?}`
  for a newer model of the same family as a listed old model, unless that
  newer model is already listed or the old pair is in `kept_old`. Taking it
  replaces the entry in place, keeping its `thinking` (and its index).
- `kept_old[]`: old pairs (`provider/model`) for which the person chose to keep
  the old version. A missing or older preferences file reads as `[]`.

### `PUT /api/v1/pi/model-list`

Body: `{"entries":[{"provider":"…","model":"…","thinking":"high"}, …]}`.
Replaces the complete ordered list in Pi's `enabledModels` and the entries'
default levels in Pi's `modelThinkingLevels`; everything else in the person's
Pi settings is preserved and Pi's own concurrent changes are not lost. The
first write also writes the starting list; nothing is written before it.

- Limits: 1–200 entries, no duplicate pair, at most 64 KiB body, one change
  per request; the reply is bounded by 200 entries, 120 schedules and 32
  workspaces and the browser reads up to 4 MiB.
- Errors: `400 invalid_request` (empty/malformed/duplicate list or bad level),
  `503 native_unavailable` (Pi settings unreadable/unwritable).
- Reply: the same `GET` shape, as read back from Pi.

### `POST /api/v1/pi/model-list`

Body: `{"action":"keep_old","provider":"…","model":"…"}` or
`{"action":"forget_old","provider":"…","model":"…"}`. Stores/removes the
answer in the account preferences (`model_updates_kept`), so another device
no longer receives that `update`. Limits: at most 64 kept pairs; errors:
`400 invalid_request`, `409 model_updates_full`, `503 preferences_unavailable`
or `native_unavailable`. Reply: the same `GET` shape.

### Schedules and their own thinking level

New schedule responses carry `thinking` (own model's level) and
`fallback_thinking` only when the request has header
`X-Open-Habitat-Schedule-Thinking: 1`; `GET /api/v1/schedules/<id>` then also
carries `thinking` in `default_selection`. A browser of the previous version
sends no header and continues to validate the closed old schema.

`POST /api/v1/schedules/<id>` with header `X-Open-Habitat-Schedule-Thinking: 1`
accepts `{"action":"set_model","model":"provider/model","thinking":"high"}`
and `{"action":"set_fallback_model","fallback_model":"provider/model","fallback_thinking":"low"}`.
An empty model clears both its model and level. When a schedule has its own
`thinking`, its runs launch with that level even if the model's default level
or `default_thinking` later changes.

### Browser types and client functions

`web/src/app/modelList.ts` mirrors the new types and client functions
(`loadModelList`, `writeModelList`, `keepModelUpdate`, `forgetModelUpdate`).
`web/src/app/schedules.ts` mirrors the optional schedule thinking fields and
sends the opt-in header on its schedule requests. No browser page or picker is
built here; that is @quick-model-choice.

Example reply:

```json
{
  "schema_version": 1,
  "chosen": true,
  "entries": [
    {
      "provider": "openai-codex",
      "model": "gpt-6.1-sol",
      "thinking": "high",
      "used_by": {
        "schedules": [{"id": "sch_0123456789abcdef", "name": "Weekly review"}],
        "workspaces": [{"id": "ws_example123", "name": "project"}]
      }
    }
  ],
  "kept_old": ["openai-codex/gpt-5.5"]
}
```

## What changed

- **List through Pi's own settings.** `GET /api/v1/pi/model-list` reads Pi's
  `enabledModels` and `modelThinkingLevels` through the pinned Pi
  `SettingsManager`. `PUT` writes the whole ordered list and levels inside
  Pi's own file lock (`FileSettingsStorage`), re-reading and merging so
  unrelated settings and a concurrent Pi change survive. A no-op write and
  every read write nothing; an empty list is refused.
- **Starting list in one place.** `basicModelPairs` in
  `pi_model_list_linux.go` owns the basic-model rule: newest non-older,
  non-recently-refused models of the Astra, Sol, Luna, Opus and Sonnet
  families, with API-key duplicates left out while the same model is on a
  subscription, plus `kimi-coding/k3`. Haiku, Fable and Terra are not in the
  starting list.
- **Named conversation model.** A new conversation without an explicit or
  workspace choice resolves Pi's saved default (or Pi's provider default)
  through `defaultStartupChoice` and passes it explicitly, independently of
  `enabledModels` order. Schedule defaults resolve the same saved default
  even when a list exists.
- **Updates, kept-old and uses.** Newer models of a listed old model are
  offered from the existing `groupModels` grouping unless already listed or
  kept old. `keep_old`/`forget_old` are stored in the account preferences
  (`model_updates_kept`) so another device sees the answer; a missing field or
  older file reads as none kept. Each entry carries the schedules and personal
  workspace defaults using it.
- **Schedule's own thinking level.** Stored in a new
  `schedule-thinking.json` sidecar beside `schedules.json` (records name their
  model, so an older daemon's model change does not attach a stale level), read
  and launched for own models and fallbacks, and exposed on the wire only to a
  browser sending the opt-in header. A missing sidecar reads as no own level.
- **Browser only as far as the contract needs.** New mirrored types and
  client calls in `web/src/app/modelList.ts`, schedule type/header/client
  additions in `web/src/app/schedules.ts`, and one mutation class. No page,
  picker or rendered surface was built.

## Review findings (of commit 5cad20d2a)

All four server-side findings were confirmed in the code and reproduced; each has a test that failed before its fix.

1. **Stale writes overwrite another computer's list change.** Confirmed. The list reply now carries `revision`, a SHA-256 over Pi's `enabledModels` and `modelThinkingLevels`. `PUT` requires it and is refused with `409 model_list_stale` when either changed, checked both before the helper call and inside Pi's settings lock. The browser reads again and reapplies the person's one change when it still applies (at most two retries), otherwise refreshes and says so. A level-only or list-only change by Pi in between makes the old revision stale. Tests: `TestPiModelListRejectsStaleWrite`, the Node stale-revision test, and the browser callback tests on the fresh list. Observed failing before the fix: the Node stale test failed on the base checkout because the unchanged helper accepted the old input and still exited 0.
2. **Undo discards later changes from another computer.** Confirmed. Undo now reads the list and refuses when its revision is no longer the revision produced by the operation being undone; it refreshes the shown list instead of writing the old snapshot. Tests: the browser callback Undo test; observed failing on the base checkout.
3. **Editing the list deletes unrepresented Pi patterns.** Confirmed. Patterns that cannot be shown as list rows (for example `openai-codex/gpt-*`) are no longer dropped: the handler records their slot among the shown entries, and the helper keeps them in `enabledModels` at that slot while applying the listed entries and levels. Test: `TestPiModelListPreservesUnrepresentedPatterns`; it failed before the fix with `preserved patterns wrong: {Enabled:[openai-codex/gpt-99.2-sol openai-codex/gpt-99.0-luna] ...}`.
4. **Removing a shortcut deletes the account default's level.** Confirmed. A list write now removes only `enabledModels` membership and keeps per-model levels of models no longer listed, so the saved default, native starts and schedules still using the model keep its level. Test: `TestPiModelListRemovalKeepsLevel` (also checks the next default conversation starts at `high`); it failed before the fix with `removal changed a level: {Enabled:[...] Levels:map[...]}`.

### Pinned Pi 1.11.0 when a running Pi writes after Habitat

Read from the pinned `dist/core/settings-manager.js` and pinned by `model-list.test.mjs`.
`SettingsManager.persistScopedSettings` re-reads the file under Pi's lock and merges only fields in `modifiedFields`. A running Pi's write of an unrelated setting (theme, steering mode, etc.) therefore preserves Habitat's list and levels. But `setEnabledModels` marks the whole `enabledModels` field modified, and `setModelThinkingLevel`/`removeModelThinkingLevel` mark the whole `modelThinkingLevels` field modified (without a nested key), so each writes its in-memory snapshot of that entire field loaded when that Pi process started. If Pi wrote that field after Habitat changed it, Pi replaces Habitat's list or levels with its older snapshot; a later `setEnabledModels` drops Habitat's list, and a later thinking-level write drops Habitat's levels. This is reachable in an already-running interactive Pi that saves `/scoped-models` or changes a model's thinking level; a new Pi session, or `/reload`, reads the current file first and does not drop them. There is no smaller protection inside Habitat without keeping a second copy of the list or patching Pi's write, because Pi's stale write carries no provenance that distinguishes it from a deliberate edit; this is recorded plainly and covered by the Node test instead.

## Proof

- Contracts: `scripts/test-focused.sh --area contracts` passed (149 schemas,
  241 fixtures, 54 scenarios, including negative checks for the new list and
  action writes).
- Whole web unit suite after the last rebase: `scripts/test-focused.sh --area
  web` passed (biome, typecheck, 339 files / 3009 tests). One earlier run hit
  the existing `FileViewer.test.tsx` markdown-heading timing flake; the rerun
  passed.
- Pinned Pi round trip: `TestPiModelListRoundTripsWithPinnedPi` writes through
  the daemon, then reads the file with the real pinned Pi `SettingsManager`,
  writes a new order/levels with Pi itself and reads them back through the
  daemon. It also checks unrelated `theme`, default model and an unlisted
  per-model level survived.
- Concurrent write: a Node test (`pi-device-test/model-list.test.mjs`) has a
  Pi `SettingsManager` write theme and another model's thinking level before
  the daemon helper updates the list, and asserts all keys survive. **Seen
  failing without the fix:** mutating the helper to start from an empty thinking
  map (dropping the concurrent merge) made that test fail (`expected: 'low'`);
  restoring the merge makes it pass.
- No write on read: `TestPiModelListStartsWithoutWriting` checks a fresh home
  returns `chosen:false` and never creates `settings.json`; a refused write
  leaves the settings bytes unchanged.
- Kept-old across devices: `TestPiModelListKeepOldAndUses` checks the offer
  disappears for a second handler reading the same home, the preference field
  is persisted, `forget_old` restores the offer, and a missing preferences file
  reads as none kept.
- Named model: `TestPiModelListConversationStartsWithNamedModel` changes
  `enabledModels` order (including a list that excludes the default) and
  asserts the new conversation's named model stays the saved default.
- Schedule level: `TestScheduleKeepsOwnThinkingLevel` launches with the
  schedule's own `high` after `defaultThinkingLevel` and
  `modelThinkingLevels` change, checks legacy clients see no thinking fields,
  an opted-in client sees them, the browser sets the level, and a missing
  thinking sidecar reads as no own level.
- Go focused runs: daemon package covering model list, schedules, models,
  account preferences, held conversations, startup and handoffs passed (123 s);
  gateway route relay tests passed. Pinned Pi Node tests (`model-list`,
  `models`, `helper`) passed.
- Authored contract checked by `go run ./cmd/contractgen --root .` and the
  contracts run; `git diff --check` clean.

- **Review fixes:** Go focused run after the review fixes passed for `TestPiModelList*`, `TestPiModelListConversationStartsWithNamedModel` and `TestBasicModelPairsRule` (47.9 s). Node `model-list.test.mjs` passed all 4 tests, including stale revision and the running-Pi write behavior. Contracts (`scripts/test-focused.sh --area contracts`) passed with 150 schemas, 243 fixtures, 55 scenarios and negative checks; contract generation clean. Web focused suite: all 4 touched model-list/picker/schedule test files passed (32 tests); the full web run passed 349 of 350 files (3064 tests), with the unrelated existing `SpinoffConversation.test.tsx` timeout also failing on base commit 5cad20d2a. Each new test was run against the parent commit with its test change: findings 1, 3 and 4 failed there as noted above.
Browser spec `lab-quick-model-choice.spec.ts` passed 7 tests (1 worker) with the revision seed update against the synthetic browser host.

## Limits and decisions for later review

- **Locked merge instead of Pi setters.** Choice: update `enabledModels` and
  `modelThinkingLevels` inside `FileSettingsStorage.withLock` after re-reading
  the current file. Alternative: use Pi's `setEnabledModels` /
  `setModelThinkingLevel` setters. Why: the pinned Pi 1.11.0 setter persists
  the whole `modelThinkingLevels` map and loses a key added concurrently by
  another SettingsManager; the locked merge preserves both.
- **Kept-old not on the old preferences wire.** Choice: store
  `model_updates_kept` in the preferences file and expose it through the new
  model-list route. Alternative: add it to `/api/v1/account/preferences`.
  Why: an older open browser validates that reply with a closed schema, so a
  new field there would break it.
- **Schedule thinking in a sidecar and behind a header.** Choice: store in
  `schedule-thinking.json` and include fields only on
  `X-Open-Habitat-Schedule-Thinking: 1`. Alternative: add fields directly to
  `schedules.json` and every schedule reply. Why: older Habitat still loads
  newer schedules, and an older open browser still validates the closed old
  schedule schema.
- **Starting rule matches the chosen prototype exactly.** Choice: Astra, Sol,
  Luna, Opus, Sonnet plus `kimi-coding/k3`, excluding Terra, Haiku, Fable,
  API-key duplicates and recently refused models. Alternative: include Terra.
  Why: the prototype's *Ensimmäinen päivä* rule leaves Terra out; the rule
  lives only in `basicModelPairs`.
- **Pi glob patterns are not represented as entries.** Choice: the list reads
  and writes exact `provider/model` pairs; a hand-written glob in Pi's
  `enabledModels` is not expanded into list rows. Alternative: resolve globs
  against the catalog. Why: Habitat only writes exact pairs (`/scoped-models`
  does too), and expanding a hand-written pattern would write a different list
  back to Pi on the first change.
- **Terra, Fable and Haiku remain available on the all-models list.** They are
  simply not in the starting list, as the prototype says.

## Decisions for later review

- **Running Pi 1.11.0 can still drop the list or levels on its own model-setting write.** Choice: keep Habitat's locked read-merge-write and record the pinned Pi behavior with a test. Alternative: a second snapshot store or patching Pi. Why: Pi's stale whole-field write is indistinguishable from a deliberate edit without changing Pi; unrelated Pi writes are already safe, and new Pi sessions read current settings.
- **Revision-guarded writes and undo.** Choice: a revision over `enabledModels` and `modelThinkingLevels`, compared inside Pi's lock, with browser re-read/retry for one change and refusal for undo. Alternative: per-operation inverses or no revision. Why: a revision covers both list order and levels, lets harmless concurrent changes coexist, and makes undo refuse rather than discard another computer's work.
- **Unrepresented patterns keep their slot.** Choice: preserve unshown Pi patterns at their recorded position among shown entries. Alternative: refuse edits whenever unknown patterns exist. Why: the conductor chose keeping them in the file at their place without losing the list edit.
- **Removal changes membership only.** Choice: removing an entry never deletes its per-model level. Alternative: delete the level when removed from the list. Why: defaults, native starts and schedules can still name that model and must keep the level.

- Locked read-merge-write for `modelThinkingLevels`, because the pinned Pi
  setter clobbers the whole map.
- Kept-old in preferences but on the new route, not the old preferences reply.
- Schedule thinking sidecar with model-guarded records and opt-in header.
- Named conversation/default model resolution independent of `enabledModels`.

## Points for the reviewer to look at first

1. `pi_models_helper.mjs` `model-list-update`: lock scope, merge of unrelated
   fields and nested levels, and use of `SettingsManager.migrateSettings`.
2. `pi_model_list_linux.go`: starting-list rule, newer-offer grouping, and
   `used_by` resolution from schedules/preferences.
3. The header opt-in and old-shape preservation in `SchedulesHandler` and
   `scheduleView`; and sidecar model guards in `readSchedules`.
4. `defaultStartupChoice`: saved-default vs provider-default fallback and
   thinking clamp, and that fixture mode only follows a settings file written
   by tests.

## Acceptance

- Server list/order/levels round-trip through Pi: done, proved.
- Reordering changes no named conversation model: done, proved.
- No write without a person's change: done, proved.
- Kept old version not offered on another device: done, proved.
- Schedule keeps its own level over default change: done, proved.
- Independent review: left for the conductor's review tonight.

## Second review fixes (findings 2 and 5)

- **The first settings write locks before checking the revision (finding 2).**
  Confirmed against pinned Pi 1.11.0 `FileSettingsStorage.withLock`: when
  `settings.json` is absent it runs the callback before acquiring the lock,
  so two first writes could both pass the empty revision check and the second
  would write its whole settings over the first. The `model-list-update`
  helper now takes Pi's own lock before rereading the absent file, and checks
  the revision and writes under that lock; existing files keep Pi's
  `withLock` path. The Node case `two first writes cannot both pass the empty
  revision check` in `pi-device-test/model-list.test.mjs` failed before the
  fix (both helpers exited 0 and one list replaced the other) and passes
  after it (one succeeds, the other reports `model_list_stale`). All 5 Node
  model-list cases pass.
- **A pattern-only Pi list is not called empty (finding 5).**
  Confirmed: `enabledModels:["openai-codex/*"]` gave `chosen:true,
  entries:[]`, so the Models page said there were no models and the picker
  showed nothing. The reply now carries required boolean
  `has_unrepresented_patterns` (true whenever Pi's `enabledModels` holds
  patterns that cannot be shown as entries), and the Models page and quick
  picker say in every language that Pi's list also has patterns that are not
  shown here instead of describing the list as empty. `TestPiModelListReportsUnrepresentedPatterns`
  failed before the fix (field false/absent) and passes after; the component
  case in `QuickModelPicker.test.tsx` failed before the fix (no line) and
  passes after. Contracts focused run passed; generated files regenerated.

Decisions for later review: the wire exposes a boolean rather than the raw
pattern strings, so the display can state incompleteness without carrying
arbitrary Pi glob text or sizing it in the contract; the existing preserved
patterns still stay in Pi's file at their slots on write. The first-write
path creates the agent directory before taking the lock because Pi's lock
needs the parent; a refused stale first write can therefore leave an empty
directory but never a settings file.

Review these first: `pi_models_helper.mjs`'s first-write lock/reread branch,
`pi_model_list_linux.go`'s `HasUnrepresentedPatterns` calculation and
contract schema/example, and `QuickModelPicker.tsx`'s two
`quick-unrepresented` lines and `quickModelChoice.ts` translations.

Final focused checks after rebase: Go `TestPiModelList*` passed (91.5 s,
including the new first-write lock and pattern-only report cases); contracts
focused run passed (150 schemas, 243 fixtures, 55 scenarios); the touched
picker and model-list component tests passed; the full focused web command
was blocked by main's pre-existing biome lint in
`web/src/app/SwitcherHost.tsx`.
