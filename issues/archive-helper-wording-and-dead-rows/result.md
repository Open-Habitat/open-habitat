# Result

The archive question names only what archive will actually stop when a helper
is waiting between rounds, and an ended share leaves the others' lists even
when the membership end did not go through the browser archive route.

## What changed

- `internal/daemon/archive_workers_linux.go`: a named helper waiting between
  rounds is no longer put in the archive question as a helper round. Its live
  descendants are named and stopped directly as workers instead, so the helper
  itself stays untouched and the question only names the worker that will stop.
  Working helper rounds still appear with their round and are interrupted as
  before; a finished or interrupted parent after a partial tree stop also names
  its live descendants rather than itself.
- `internal/daemon/archive_workers_linux_test.go`: the retry test follows the
  child it now names, and the new
  `TestArchiveNamesOnlyTheRunningWorkersOfAWaitingHelper` covers a waiting
  helper with a running child: only the child is asked about and cancelled,
  the helper is not interrupted and stays running.
- `web/tests/archive-workers.spec.ts`: a new browser case at 1440/390 px in
  Finnish and English shows a waiting helper with a running worker; the
  question has the workers lead, lists only the running child and never calls
  the helper a working round.
- `internal/daemon/membership_linux.go` and
  `internal/daemon/guest_routes_linux.go`: the owner's guest invitation read
  adds an internal `X-Open-Habitat-Share-Ended` header only when the readable
  membership record no longer names the participant or the conversation is
  archived. Other refusals (paused experiment, unreadable record, missing or
  damaged source) keep the same 404 without the header, and the gateway does
  not relay the header to a browser.
- `internal/gateway/shares_linux.go`: `listShared` checks each listed share
  against the owner's daemon through that invitation read, concurrently with a
  per-owner timeout and the list request's context. Only the header-marked
  refusal removes that entry from the index and from the returned list; a
  daemon that does not answer or answers anything else keeps the row. This
  drops rows whose membership ended through the command-line archive, moving a
  workspace to Trash, or before this upgrade, without adding cleanup at each
  archive path.
- `internal/gateway/shares_linux_test.go` and
  `internal/daemon/guest_linux_test.go`: the share tests answer the invitation
  probe from the fake owner record, and
  `TestSharedListDropsSharesWhoseOwnerRecordEnded` covers a membership removed
  from the owner's record, a row already dead in the stored index, a live
  invitation kept, and an ambiguous 404 that keeps the row.
  `TestGuestInviteMarksOnlyDefiniteEndedMembership` covers the daemon header
  for a removed membership versus a paused experiment.
- `CHANGELOG.md`: updates the sharing entry and records the helper wording fix
  under `[Unreleased]`.

## Proof

- Failure proof against the old daemon code:
  `TestArchiveNamesOnlyTheRunningWorkersOfAWaitingHelper` failed with the
  refusal naming `Kuvien pakkaus` at round 2 instead of its child.
- Failure proof against the old gateway code:
  `TestSharedListDropsSharesWhoseOwnerRecordEnded` failed with `ended share
  stayed listed`.
- Focused Go (`scripts/test-focused.sh --area go`): archive worker, open
  question, guest invitation and related daemon tests passed under `-race`;
  share, archive and withdrawal tests in `./internal/gateway` passed under
  `-race`.
- Browser (`scripts/test-focused.sh --area browser`, `OH_BROWSER_WORKERS=2`):
  `archive-workers.spec.ts` and `archive-sharing.spec.ts` passed (37 cases),
  including all four waiting-helper cases and the existing working-helper,
  between-rounds, started-children and sharing cases.

## Limits

- **A waiting helper's own background process is not addressed here.** The
  archive process preflight lists the processes belonging to the conversation's
  own Pi; a waiting helper is left alone, so a background process started by
  that helper keeps running and the question and notice do not name it. Fixing
  that needs the helper's own session process facts (from Taskfleet or the
  helper's Pi companion) on the archive wire, and a decision whether a waiting
  helper's processes are stopped on agreement or only named as continuing; it
  is a separate daemon/contract change and is left for a follow-up.
- The share list validation asks the owner's daemon once per listed share
  (up to eight at a time) with a two-second per-owner probe and a five-second
  overall budget from the request. A daemon that is unreachable or refuses
  ambiguously keeps its row until a later list reaches it.
- The invitation probe is skipped while the site's sharing rule is not full, so
  the index is preserved across a rule pause as before.
- No installed host was changed; the live trial remains.

## Review

- External review (Claude Opus 5.6, finder call
  `8b2cf1768fbc4d9b9229a36de6ad423b`) found that treating any 404 from the
  invitation read as ended would permanently delete a share when the owner's
  daemon refused for a paused experiment or unreadable record, and that the
  probes ran serially under a background context. Fixed with the internal
  definite-ended header, the ambiguous-refusal test, the daemon test, and
  concurrent per-owner probes under the request context. The review found no
  defect in the waiting-helper change. Corpus receipt
  `2026-12-26-llm-review-three-browser-defects`.

## Decisions for later review

- **Omit the waiting helper and name its live descendants.** Choice: filter
  between-rounds helpers out of the question and insert their live descendants
  directly as workers. Alternative: add a waiting flag to the wire and show a
  waiting-helper row. Why: the helper is not stopped at all, so naming only the
  workers that stop makes the question true with no contract change.
- **Validate the list against the owner's record instead of adding cleanup to
  each archive path.** Choice: on `GET /api/v1/shared`, probe each listed entry
  through the owner's existing guest invitation read and delete rows only when
  the daemon marks a definite ended membership or archive. Alternative: have
  the daemon notify the gateway on every archive route. Why: the membership
  record is the authority for every ending path including rows already dead
  before upgrade; the list path already holds the owner's routing identity and
  the guest socket already answers invitations for both invited and joined
  people.
- **Mark ended membership with an internal response header.** Choice: the
  daemon's guest invitation read adds a header only for a readable record that
  no longer names the person or an archived conversation; the gateway strips it
  by ignoring daemon headers on relay. Alternative: add a new guest operation or
  distinct error code visible to guests. Why: the participant must still see the
  same 404 as an unknown conversation, and the gateway needs a refusal that is
  distinguishable from a paused experiment or unreadable record.
