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
- `internal/gateway/shares_linux.go`: `listShared` checks each listed share
  against the owner's daemon through the existing guest invitation read. A
  definite not-found removes that entry from the index and from the returned
  list; a daemon that does not answer or answers anything else keeps the row.
  This drops rows whose membership ended through the command-line archive,
  moving a workspace to Trash, or before this upgrade, without adding cleanup
  at each archive path.
- `internal/gateway/shares_linux_test.go`: the share tests answer the
  invitation probe from the fake owner record, and
  `TestSharedListDropsSharesWhoseOwnerRecordEnded` covers both a membership
  removed from the owner's record and a row already dead in the stored index,
  while a live invitation remains listed.
- `CHANGELOG.md`: updates the sharing entry and records the helper wording fix
  under `[Unreleased]`.

## Proof

- Failure proof against the old daemon code:
  `TestArchiveNamesOnlyTheRunningWorkersOfAWaitingHelper` failed with the
  refusal naming `Kuvien pakkaus` at round 2 instead of its child.
- Failure proof against the old gateway code:
  `TestSharedListDropsSharesWhoseOwnerRecordEnded` failed with `ended share
  stayed listed`.
- Focused Go (`scripts/test-focused.sh --area go`): archive worker tests in
  `./internal/daemon` passed under `-race`; share, archive and withdrawal tests
  in `./internal/gateway` passed under `-race`.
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
- The share list validation asks the owner's daemon once per listed share with
  a five-second overall budget. A daemon that is unreachable keeps its row
  until a later list reaches it; a damaged native source that makes the
  invitation read answer not-found also drops the row.
- The invitation probe is skipped while the site's sharing rule is not full, so
  the index is preserved across a rule pause as before.
- No installed host was changed; the live trial remains.

## Decisions for later review

- **Omit the waiting helper and name its live descendants.** Choice: filter
  between-rounds helpers out of the question and insert their live descendants
  directly as workers. Alternative: add a waiting flag to the wire and show a
  waiting-helper row. Why: the helper is not stopped at all, so naming only the
  workers that stop makes the question true with no contract change.
- **Validate the list against the owner's record instead of adding cleanup to
  each archive path.** Choice: on `GET /api/v1/shared`, probe each listed entry
  through the owner's existing guest invitation read and delete definite
  not-found rows from the index. Alternative: have the daemon notify the
  gateway on every archive route. Why: the membership record is the authority
  for every ending path including rows already dead before upgrade; the list
  path already holds the owner's routing identity and the guest socket already
  answers invitations for both invited and joined people.
