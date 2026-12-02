# Result

## Fix

The upgrade proof (schema 2) records a broker baseline instead of the raw
broker token (`internal/provision/upgrade_baseline_linux.go`):

- `broker.json` and `allowlist.json` byte for byte, the ledger and head in
  canonical form, and the bound subjects that had no `companion_uid`;
- `VerifyBrokerPreserved` undoes exactly the declared migrations
  (`brokerMigrations`: `companion_uid` recorded for a listed subject, one
  ledger and head generation each) and then requires the baseline.

Anything else (a changed or replaced companion, a person added, removed,
renamed or renumbered, an admission change, a generation advanced without a
migration) still fails preservation, and the upgrade fences as before.
`nativeUpgrade.preserved` uses it at every phase; `recordProof` captures it
once after the broker has stopped.

## Qualification

- `TestUpgradeAcceptsTheSuccessorsCompanionMigration` (`internal/provision`):
  a pre-companion broker with two people at generation 3, ledger in the
  predecessor's exact bytes; the successor's real `provideCompanions` takes
  it to generation 5; the raw token changes and the baseline check accepts
  both migrations (and a partial one).
- `TestUpgradeFencesUndeclaredBrokerChanges`: seven undeclared changes, a
  replaced pre-existing companion and an unknown baseline version are refused.
- `TestUpgradeWithExistingPeopleCompletesThroughCompanionMigration` and
  `TestUpgradeFencesAnUndeclaredBrokerChange` (`internal/host`): the upgrade
  driver with the owner's proof/preservation code completes through a
  first-start migration, resumes from the durable proof after a crash at
  `verifying`, and fences (also on a same-plan re-run) for an undeclared
  change. The broker there is a stand-in answering as provision does.
- `./scripts/test-focused.sh --area go` for `./internal/provision` and
  `./internal/host` pass; `go build ./...`, `go vet`, project-view
  validation pass.
- Not run: an installed upgrade on a VM. `scripts/vm-test.sh` has no upgrade
  scenario; `scripts/cloud-qualify.py` does (two synthetic people, then the
  upgrade) and must be run with the fixed release as successor of the
  predecessor the remaining installations run, before they upgrade.

## Fenced operations and the operator path

An operation fenced by this defect under the v0.1.11 owner cannot be
continued by a supported command: that owner compares the raw token, and the
ledger cannot return to its earlier generation without being edited. A
same-plan re-run of that owner fails the same check, so a completion after
such a re-run means the proof or the ledger was changed by hand, which the
guide now says is not a recovery path. `docs/operations.md` states the
preservation rule, the one declared migration, and that an installation
whose people have no companions must not upgrade to v0.1.11 but wait for a
successor that carries the migration and names its installed release as
predecessor.

## Review

`/llm-review` (finder gpt-6-astra, verifier claude-fable-5-2) found no
defect in the change. It confirmed one pre-existing adjacent defect, filed
unlaned as `marginally-courageous-support`: the successor broker processes a
removal that fell due during the upgrade window, which fails preservation the
same way (old and new check alike).

## Decisions for later review

- **Baseline with undo of declared migrations**, rather than a token that
  excludes `companion_uid` (would not notice a changed existing companion)
  or allocating companions before the proof (moves broker work into the
  host's quiescence). Config and admission stay byte-exact; ledger and head
  are compared canonically so the comparison does not depend on how the
  predecessor formatted them.
- **Proof schema 2 without reading schema 1.** An owner only reads proofs it
  wrote itself, so no compatibility path is reachable.
- **No supported continuation for a v0.1.11-fenced operation**, and none
  built: letting a different release's owner adopt or rewrite another
  owner's proof would be a new authority over the journal.
- **Homes are not added to the comparison.** The brief lists them among what
  must be preserved; the check covers them only through bindings (UID,
  account name), as before. Widening it is a separate change.
- **Release chain:** if the fixed release names v0.1.11 as its predecessor,
  installations still on v0.1.10 can only reach it through v0.1.11's
  defective owner. The fixed release should name the predecessor those
  installations run.
