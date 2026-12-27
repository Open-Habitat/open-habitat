# A waiting question does not hold the row during the person's own turn

## What changed

- The snapshot now says, per open question, when it was opened before the person's own message that began the running turn (`open_questions[].before_turn`, computed in the daemon from the active native branch). The snapshot did not already carry the turn's start or origin for questions; only process waits had `before_turn`.
- `before_turn` is sent only when the snapshot request carries `X-Open-Habitat-Question-Before-Turn: 1`; both the daemon and gateway add `Vary: X-Open-Habitat-Question-Before-Turn`, and the gateway forwards the header only as `1`. A browser built against the v0.1.26 closed snapshot schema sends no header and keeps receiving the older shape. The current browser sends the header with its snapshot reads.
- `TestSnapshotQuestionBeforeTurnNeedsOptIn` failed before the opt-in gate (the legacy snapshot carried `before_turn: true`) and passes now: the legacy snapshot omits it and the opted-in snapshot carries it; the gateway test proves forwarding only for `= 1` and the `Vary` header.
- The branch scan records whether the active turn began with the person's own native user message, not another agent's or a scheduled run's block, another participant's message, a wake or a catch-up. A finished answer or stop clears it. Only while that personal turn is running does the snapshot mark the older questions.
- `railNow` lets a marked question stay open above the field and in `open_questions` without holding the row in Your turn; a question asked during the turn is not marked and raises the row at once. The row, phone list, workspace counts, hint and navigation badge all come from the same projection.
- An open question keeps its sound key while it is lowered in Running, and the attention sound keeps keys of Running rows too, so returning to Your turn when the turn ends does not replay a new sound.
- `railNow` trusts a newer conversation status that reports the turn ended: when the snapshot still carries `before_turn: true` but `turnStatus.run_active` is false, the waiting question holds the row in Your turn again instead of leaving it in Quiet. `Test railNow` case `returns a lowered question to Your turn when a newer status ended the turn` failed before the fix (Yours was empty) and passes now.

## Proof

- Web: `web/src/app/railNow.test.ts` covers the lowered question, return to Your turn with the same ready key, a newer status ending the turn, a new question during the turn, a wake/worker turn, Ei nyt, a blocking Pi question and a queued/refused message. `web/src/app/attentionSound.test.tsx` covers the retained key across the lowered interval. I saw the new railNow case fail before the filter (Yours was returned instead of Running) and the newer-status case fail before the runActive check (Yours was empty).
- Go: `TestBranchScanKnowsWhoseTurnIsRunning` and `TestOpenQuestionsOpenedBeforeThePersonsTurnAreMarked` cover the branch origins and snapshot condition; `TestSnapshotQuestionBeforeTurnNeedsOptIn` saw the legacy snapshot carry `before_turn: true` before the opt-in gate and now proves omission/opt-in, with gateway forwarding tested in `TestSnapshotTwoMappedUnixListeners`.
- Legacy-shape checks: temporarily forcing the wire-additions opt-in on made `TestHistoryJSONHidesNewFieldsWithoutHeader` and the guest legacy-state assertion fail (new fields reached the legacy reply); restored, they pass. `TestProjectLegacyWireStripsPostReleaseAdditions` and the schedule legacy/opted-in checks pass.
- Focused checks on the final branch under `umask 077`: `./scripts/test-focused.sh --area web` passed (350 files, 3,057 tests, biome, tsc and UI reference check); `--area contracts` passed (150 schemas, 243 fixture files, 55 scenarios); daemon focused suites covering questions, snapshot opt-ins, guest, spinoffs, schedules, history, rest, handoff, archive workers and the new wire projection passed; gateway tests covering snapshot opt-ins, guest header/query forwarding and event-stream additions passed. The whole daemon package was not run to completion in this follow-up.

## Old pages across the v0.1.26 upgrade

Checked every schema field added since tag `v0.1.26` against what the old bundled browser validates or reads:

| Surface | Field or value added since v0.1.26 | Old page rejects it? | Repair |
| --- | --- | --- | --- |
| Snapshot | `agents[].last_reply.first_line` | No: already sent only with `X-Open-Habitat-Reply-Line: 1` | None |
| Snapshot | `agents[].open_questions[].before_turn` | Yes: closed snapshot schema rejects the whole snapshot | Omitted unless `X-Open-Habitat-Question-Before-Turn: 1`, forwarded and varied by the gateway |
| Snapshot | `agents[].waiting_on[].spinoff` new fields and `handed_over` state | Yes: references the old closed process-event schema | Legacy projection behind `X-Open-Habitat-Wire-Additions: 1` (current browser sends it) |
| History | `ai_rule`, `question_moved`, `runs_moved`, `wakes_itself`, `entry_type: question_moved`, `handed_over` restart run state | Yes: closed history schema rejects each | Legacy projection behind `X-Open-Habitat-Wire-Additions: 1`; strips new keys, drops `question_moved` entry_type, maps `handed_over` to `awaiting` |
| Events | `read.changed` kind | No: the old page registers listeners only for the kinds in its bundled schema, so it ignores this event | None |
| Events | `history.entry` `ai_rule`/`question_moved`/`runs_moved`, restart `wakes_itself`/`handed_over`, process-notification new spinoff fields/status/state | Yes: old event schema references old closed history/process-event schemas | Legacy projection behind the event stream's `additions=1` query (EventSource cannot set a header); old URLs unchanged |
| Conversation status (guest state) | `rest`, `interrupted_turn` | Yes: closed conversation-guest schema rejects the state reply | Omitted unless `X-Open-Habitat-Wire-Additions: 1`; guest history/events use the same projection/query |
| Schedules | `thinking`, `fallback_thinking` | No: already behind `X-Open-Habitat-Schedule-Thinking: 1` | None |
| Schedules | `fallback_model`, `fallback_reason`, and `thinking` in browser replies | Yes: old closed schedule schema rejects them | Browser list/action replies are projected to the old shape unless `X-Open-Habitat-Schedule-Thinking: 1`; agent/CLI replies keep them |
| Spinoffs | `status`, `predecessor_run_id`, `successor_run_id`, `landed_method`, `handoff_message`, `handed_over` state | Yes: closed spinoffs schema rejects them | Legacy projection behind `X-Open-Habitat-Wire-Additions: 1`; strips new keys and maps `handed_over` to `waiting_parent` |
| Process events (snapshot/history/events) | spinoff `predecessor_run_id`/`successor_run_id`/`landed_method`, `handed-over` status, `handed_over` state | Yes: closed process-event schema rejects them | Stripped/mapped by the same legacy projection; status `handed-over` maps to `done`, state to `waiting_parent` |
| Conversation handoff | `stopped_processes`, `previous_stopped_processes` | No: the old handoff page decodes records manually and ignores unknown fields, with no closed-schema validation | None |
| Agent runs | `old_waits` | No: only the agent socket reads this route; the old browser does not | None |
| New routes/requests | workspace quick choices, read positions, side answer, model list, archive, `pi-message.replaces` | No: the old page never calls or sends them | None |
| Preferences | account-preferences reply | No: shape unchanged | None; the older daemon reading the newer `preferences.json` is the documented known limit in `@workspace-quick-choices` (finding 2, not promised) |

The new browser sends `X-Open-Habitat-Wire-Additions: 1` on its snapshot, history, block, spinoffs and rest reads, on guest reads through the gateway, and `additions=1` on the SSE stream URL. The gateway forwards the header only as exact `1` on GET requests and rebuilds the same fixed query/header on guest requests. `TestProjectLegacyWireStripsPostReleaseAdditions`, `TestHistoryJSONHidesNewFieldsWithoutHeader`, the guest legacy state assertion and the schedule legacy/opted-in checks cover the projection; gateway tests cover header/query forwarding and refusal of other values.

## Limits

- Browser specs were not run for this follow-up (no browser spec was touched); the phone list, sound and snapshot/status projections are covered through the shared rail projection and unit tests.
- The legacy projection preserves the old schemas' accepted values, not every old presentation detail: a handed-over worker reads as waiting/done to an old tab, and a `question_moved` close record loses its `entry_type` label. A reload gets the full current shape.

**Points a reviewer should look at first:** the gateway's forwarding conditions and `Vary` headers for the three snapshot headers and the wire-additions opt-in; the legacy projection's key list and handed-over enum mappings in `internal/daemon/wire_additions_linux.go`; that `EventSource` uses the one optional `additions=1` query and old stream URLs stay accepted; and that every current browser fetch that reads history, events, guest state, rest, spinoffs or schedules now sends the matching opt-in.

## Decisions for later review

- **Per-question `before_turn` fact instead of an agent-level turn start timestamp.** Alternative: expose `turn_started_at` and compare in the browser. Why: matches `waiting_on[].before_turn`, keeps the "whose turn" branch-scan judgment in the daemon and survives a snapshot read without browser clock parsing; it is absent when the turn is not the person's or no longer running.
- **Keep the open-question ready key during the lowered interval.** Alternative: remember it in the sound hook or suppress all question sounds on return. Why: the key stays stable while the same questions remain, so a newly asked question still raises (and a new open-question key after closure can sound later) without a special case in the hook's history.
- **One wire-additions opt-in for the remaining post-v0.1.26 additions, separate from the feature-specific headers.** Alternative: a dedicated header per field or per feature. Why: snapshot, history, events, rest, guest, spinoffs and process events each gained several unrelated fields; one exact-value opt-in lets the current browser accept them while every old closed schema keeps its v0.1.26 shape, without changing the established Reply-Line and Schedule-Thinking headers. The projection lives at response boundaries and strips/maps only known additions.
- **SSE opt-in is the `additions=1` query on the event stream.** Alternative: request header. Why: `EventSource` cannot set headers; the gateway and daemon accept the one optional query key only on events, and old stream URLs without it still work unchanged.
- **Old page ignores `read.changed` instead of needing it gated.** Choice: leave the new event kind on the stream; the old page only registers listeners for kinds from its bundled schema and never validates `read.changed`. Alternative: filter it for legacy streams. Why: no old page parser sees it and filtering would create sequence gaps for no benefit.

## Schedule browser fixture at the release gate

Ten `schedule-fallback.spec.ts` cases failed on `e913efa76`: the direct reader
saw no saved fallback or fallback-run model. The trace showed that saving
returned 200 with the new model and that the browser's subsequent list read
had it. Only the test's own request received the legacy projection. A
representative variant failed three times in isolation before the change;
all 12 schedule-fallback cases then passed in the focused check.

**Decision for later review:** send `X-Open-Habitat-Schedule-Thinking: 1` from
the test reader, as the current browser does. Removing the projection or
accepting the missing field would stop protecting the already-open v0.1.26
page or stop checking the new browser behavior. Self-review the header and
trace against the compatibility rule first. This was a fixture-only change;
the independent landed-change review remains outside this run.
