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
  state now carries the same `rest` and `interrupted_turn` facts as the owner
  snapshot for a browser-managed shared conversation.
- `SharedConversation.tsx`: passes that restart cut to the history timeline,
  and after a stream error closes the dead stream and reopens it at the new
  journal cursor once a read succeeds.
- `AgentTurn.tsx`, `HistoryView.tsx`, `text/agentTurn.ts` and the complete
  locale catalogs: in a shared conversation, a person-stopped turn now says
  "Vuoro pysäytettiin" / "The turn was stopped", naming nobody. A conversation
  that is not shared keeps "Keskeytit" / "You stopped it". Restart-cut turns
  still say the server restarted.
- Regenerated contracts and UI references; added one `[Unreleased]` changelog
  entry.

## Proof

- `scripts/test-focused.sh --area go --go-package ./internal/daemon`:
  `TestGuestStateNamesARestartCutTurn` failed before the fix (guest state had
  no `rest` or `interrupted_turn`) and passes after it.
- `web/tests/multiplayer.spec.ts` — `@multiplayer an open participant page
  names the server restart that cut a turn` failed before the fix with
  `data-by="person"` and passes after it, both before and after reload.
- `scripts/test-focused.sh --area web` passed: biome, typecheck, and all 331
  test files / 2899 tests, including the new shared stopped-line test in
  `HistoryView.test.tsx`.
- `scripts/test-focused.sh --area contracts` passed.

## Limits

- The browser case restarts the synthetic daemon against the fake Pi; it does
  not reproduce a real upgrade of an installed host.
- The page still cannot know who pressed Stop in a shared conversation after
  the turn ends; it deliberately names nobody there.
- A shared conversation without a browser origin is not given a rest, matching
  the owner snapshot's rule for browser-managed conversations.

## Decisions for later review

- **Neutral shared stopped line, no stored stop actor.** Choice: name nobody
  in a shared conversation and keep "You stopped it" only in non-shared
  conversations. Alternative: store a `stop_by` author marker ahead of every
  abort and name the owner or participant. Why neutral: the marker adds a
  stored native entry, a companion call of up to a second before Stop, a
  contract field and reader/UI attribution for a wording fault; the page has
  no durable knowledge after the stop settles without that new data.
- **Guest rest gated on a browser origin.** Choice: expose `rest` and
  `interrupted_turn` for a shared conversation whose browser origin matches
  its native cwd. Alternative: expose rest for every readable shared history.
  Why: mirrors the owner snapshot, which only offers rest to conversations the
  browser can resume; avoids labelling foreign/terminal history as resting.
- **Reopen the guest stream only after a successful read.** Choice: on stream
  error mark a reopen, read state/history, and reopen at the new cursor.
  Alternative: reconnect immediately on error. Why: the old cursor is refused
  after a daemon restart, and waiting for the read avoids a loop while the
  host is down while still recovering promptly once it is back.
