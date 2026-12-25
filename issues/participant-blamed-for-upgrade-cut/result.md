# Result

## Cause

The daemon decides why an aborted reply was cut. Its branch scan marks a
turn whose `oh-restart-stop` mark precedes the abort as a restart cut, and
the owner's snapshot exposes that as `rest` with `cause: "restart"` and
`interrupted_turn: true`. The owner's page already read those fields.

The participant's guest state did not expose either field. Its history also
did not yet contain the restart's catch-up while the conversation rested, so
the aborted reply was rendered by the generic stopped row, which in a
participant's view says "Keskeytit" ("You interrupted"). A reload after the
catch-up existed rendered the restart sentence instead. After the daemon
restarted, the guest event stream also kept reconnecting with the old
journal's cursor, which the new daemon refuses as `cursor_instance_mismatch`;
only the slow poll recovered it.

I checked the older page: v0.1.25's `HistoryView.tsx` has the same
`restartCutReplies` logic as main, and v0.1.25's `SharedConversation.tsx` also
passes `restartCut` as undefined and lacks the snapshot rest fields. That
page reaches the same line, so the gap was not only in the older release's
frontend. The v0.1.25 daemon also lacked the queued-steer restart-mark fix
(`56922fcfb`), which main and 0.1.26 already have; that is the sibling issue
`queued-steer-leaves-turn-stopped` and is not changed here.

## What changed

- `conversation-guest.schema.json` and `guest_routes_linux.go`: the guest
  state now carries `rest` when the rest cause is `restart`, and
  `interrupted_turn` from the same cached branch scan as the owner snapshot,
  for a browser-managed shared conversation.
- `SharedConversation.tsx`: passes that restart cut to the history timeline,
  and when a read sees a different journal instance it reopens the stream at
  the new cursor, also retrying an owed stream after a failed read. A dropped
  connection keeps the browser's own Last-Event-ID retry; only a new journal
  instance replaces the stream, so ordinary journal sequence growth does not
  reconnect it.
- `AgentTurn.tsx`, `HistoryView.tsx`, `BrowserConversation.tsx`,
  `text/agentTurn.ts` and the complete locale catalogs: in a shared
  conversation, a person-stopped turn now says "Vuoro pysäytettiin" / "The
  turn was stopped", naming nobody. The snapshot's joined people mark a
  shared conversation even when the loaded history tail has no membership
  line; history entries still mark it too. A conversation that is not shared
  keeps "Keskeytit" / "You stopped it". Restart-cut turns still say the server
  restarted.
- Regenerated contracts and UI references; added one `[Unreleased]` changelog
  entry.

## Proof

- `scripts/test-focused.sh --area go --go-package ./internal/daemon` passed
  the full package (race detector, 1021 s). `TestGuestStateNamesARestartCutTurn`
  failed before the fix (guest state had no `rest` or `interrupted_turn`) and
  passes after it; after the final rebase onto main the focused guest-state
  test, contracts, web checks and the browser case passed again.
- `web/tests/multiplayer.spec.ts` — `@multiplayer an open participant page
  names the server restart that cut a turn` failed before the fix with
  `data-by="person"` and passes after it, both before and after reload.
- `HistoryView.test.tsx` passed (49 tests), including the shared stopped-line
  test. `scripts/test-focused.sh --area web` ran biome and typecheck clean;
  its vitest pass had one unrelated 5 s timeout in
  `SpinoffConversation.test.tsx` on this loaded host, and the same timeout
  reproduced on the unmodified `main` checkout. All other 330 test files and
  2901 tests passed.
- `scripts/test-focused.sh --area contracts` passed.
- Independent review: three Claude Fable 5.2 calls (one finder, two
  verifiers; assessment receipt `2026-12-25-llm-review-participant-restart-cut`).
  The first two found eight defects, all fixed and checked by the next call;
  the final pass found no blocking defects and its two low findings were a
  fixed memo dependency and the old-bundle limit recorded above.

## Limits

- The browser case restarts the synthetic daemon against the fake Pi; it does
  not reproduce a real upgrade of an installed host.
- The page still cannot know who pressed Stop in a shared conversation after
  the turn ends; it deliberately names nobody there.
- A shared conversation without a browser origin is not given a rest, matching
  the owner snapshot's rule for browser-managed conversations.
- A page still running a bundle from before this change rejects the new guest
  state fields when a restart rest is present (the guest schema forbids
  unknown properties), so on the one upgrade that delivers this change the old
  bundle stops updating state until reload; the reload or the next upgrade
  gets the new bundle and the restart label. The pre-release contract policy
  keeps these formats changeable without compatibility code.

## Decisions for later review

- **Neutral shared stopped line, no stored stop actor.** Choice: name nobody
  in a shared conversation and keep "You stopped it" only in non-shared
  conversations. Alternative: store a `stop_by` author marker ahead of every
  abort and name the owner or participant. Why neutral: the marker adds a
  stored native entry, a companion call of up to a second before Stop, a
  contract field and reader/UI attribution for a wording fault; the page has
  no durable knowledge after the stop settles without that new data.
- **Guest rest gated on a browser origin and a restart cause.** Choice:
  expose `rest` only when the rest cause is `restart` for a shared
  conversation whose browser origin matches its native cwd, and use the
  cached branch scan for `interrupted_turn`. Alternative: expose every rest
  cause for every readable shared history. Why: the page only uses a restart
  cut, and other causes (such as making room for another conversation) are
  the owner's information; the cached scan avoids a full branch read on every
  participant poll.
- **Reopen the guest stream only for a new journal instance.** Choice: read
  state and history after a stream error, compare only the instance part of
  the journal cursor, and replace the stream when the instance changes or
  when a stream is still owed after a failed read. Alternative: compare the
  whole cursor, reconnect immediately on any error, or wait only for polls.
  Why: a dropped connection keeps the browser's own Last-Event-ID retry; the
  sequence part changes on every event and would reconnect on every reread; a
  restarted daemon has a new instance and cannot loop on an unchanged one.
