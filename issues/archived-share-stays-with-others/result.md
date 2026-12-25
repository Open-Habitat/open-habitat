# Result

## Cause

The gateway's participation index (`multiplayer-participation.json`) is what
answers `GET /api/v1/shared`, the others' *Shared with you* list. Member
changes through `/api/v1/conversations/<id>/members` already reconciled that
index from the daemon's reply, so removing a person, removing an invitation or
changing rights kept it aligned with the owner's record. Archiving goes through
`POST /api/v1/workspaces`, which the gateway only proxied: the owner's daemon
ended the memberships and guest streams, but the index kept every share entry.
The other people therefore kept a dead joined row or a dead invitation.

I checked removal without archiving: removing a joined person (existing
gateway test) and withdrawing a pending invitation both already clear the share
and its relays. A new gateway test covers the pending invitation withdrawal.

## What changed

- `internal/gateway/shares_linux.go`: `forgetConversationShares` removes every
  share entry of one owner and conversation from the index and cancels their
  relays through the existing `changeShares`.
- `internal/gateway/workspaces_linux.go`: reads the small request body (forwarded
  unchanged), and after the owner's daemon answers `200` to an archived
  `conversation_archive`, calls `forgetConversationShares`. A refused archive
  keeps the shares. The archive exchange ignores browser cancellation with
  `context.WithoutCancel` because the daemon commits a started archive even
  when the tab leaves; it stays under the proxy's own timeout.
- `internal/gateway/shares_linux_test.go`: `TestArchiveClearsSharesAndTheirRelays`
  covers a joined person and a pending invitation, checks the refused archive
  keeps them and the accepted archive clears both lists and the open relay.
  `TestArchiveClearsSharesEvenIfBrowserLeaves` cancels the request mid-archive.
  `TestWithdrawingAnInvitationClearsItsShare` checks that withdrawing one
  pending invitation clears only that person's share.
- `CHANGELOG.md`: one user-visible entry under `[Unreleased]`.

## Proof

- `TestArchiveClearsSharesAndTheirRelays` failed before the fix with
  `archiving left a share on another person's list`; it passes after the fix.
- `TestArchiveClearsSharesEvenIfBrowserLeaves` failed without detached context
  (`archive after browser left: 503 daemon_unavailable`); it passes with it.
- `TestWithdrawingAnInvitationClearsItsShare` and the existing removal test pass.
- `scripts/test-focused.sh --area go --go-package ./internal/gateway` passed
  the full package after the final rebase onto main (race detector, 112.297 s;
  earlier full passes took 118.034 s and 112.658 s).
- Independent review: Claude Fable 5.2 finder and verifier (assessment receipt
  `2026-12-25-llm-review-archived-share-gateway-cleanup`). The finder reported
  the browser-cancellation gap and inaccurate limit text, both fixed; the
  verifier reported no blocking defects and its test-timing and wording notes
  were applied.

## Limits

- The fix runs after the daemon has committed the archive. If writing the
  participation index fails then, the archive still holds and the gateway logs
  `participation_index` `archive_not_recorded`; the rows remain on disk. For a
  transient write failure, restore the conversation and archive it again in
  the browser, or withdraw the account, which removes all its shares. A faulted
  index keeps returning errors, so those recoveries work only once the index is
  usable again; while faulted, lists are empty.
- A gateway crash or restart, or the proxy's 60-second ceiling, during a
  started archive can still lose the daemon's answer and leave the rows.
  Restoring and archiving again in the browser, or withdrawing the account,
  clears them.
- Rows already left by archives before this change stay until that recovery;
  nothing scans old index entries on startup.
- Archiving through the agent CLI (`open-habitat agent conversation update
  --archived ... --end-sharing`) talks directly to the daemon socket and does
  not pass the gateway, so it still leaves the index rows. The changelog names
  the browser flow for that reason.
- Workspace deletion also ends memberships in the daemon without touching the
  gateway index; it is a separate route and was not changed here.
- The daemon commit and the index update are not atomic. If the same owner
  restores the conversation and re-invites a person from another tab between
  the archive's `200` and the index write, the archive cleanup can remove the
  new invitation's share; the daemon record still names the invitation.
- The two other findings in the same issue (the archive question's helper round
  wording and a helper's background process after archiving) are not addressed
  by this change.
- No browser spec was added: the wire replies are unchanged, and the change is
  in the gateway's index cleanup; the focused Go gateway package covers it.

## Decisions for later review

- **Clear the gateway index on the successful archive request rather than ask
  each owner's daemon when listing shares.** Choice: in `workspaces`, identify
  the archive's owner and conversation from the validated, small request, and
  on a `200` response delete that conversation's shares from the existing
  index. Alternative: filter `GET /api/v1/shared` by querying every owner's
  daemon, or have the daemon write the gateway's index. Why: the index already
  follows the daemon through gateway member controls, and filtering would put
  cross-account daemon calls in the list path; the daemon has no authority to
  write gateway state. No new stored data or contract field is needed.
- **Delete all shares of the archived owner/conversation, not only the people
  in `sharing_ended`.** Choice: remove every index entry for that owner and
  conversation. Alternative: reconcile only the subjects named in the archive
  reply. Why: the archive ends the conversation's sharing for everyone, and
  this also clears any index entry left by earlier drift without another
  contract field; restoring never brings memberships back.
- **Log an index write failure after archive rather than turn the successful
  archive reply into an error.** Choice: keep the daemon's `200` and log the
  failed index write. Alternative: buffer the daemon reply and return `503
  shares_unavailable` like the member route. Why: the archive has already
  committed and stopped work; a false failure would make the browser think the
  conversation is still active. The join path already treats the index as a
  follow-up to the authority.
- **Keep the cleanup route-local for this release.** Choice: clear shares
  after the browser workspace archive, and state the other ending paths
  (agent CLI archive, workspace deletion, rows already dead before upgrade) as
  limits. Alternative: validate or drop entries when listing shares by asking
  each owner's daemon, or have the daemon notify the gateway on every
  membership end. Why: the list path is deliberately metadata-only without a
  fan-out to other accounts' daemons, and adding a daemon-to-gateway
  notification route is a larger authority/contract change than this
  release-bound browser fix needs. A follow-up could drop an entry when the
  owner's daemon gives a refusal distinguishable from other 404s.
