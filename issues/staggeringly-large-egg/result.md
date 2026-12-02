# Upgrade recovery reasons: implemented

`host upgrade` now names why it stopped with `recovery_required`. The code stays
the same; the terminal result carries `recovery: {reason, record}` (in
`error.result.data`, and in the stream's terminal `data`), and the running
operation record keeps it as `recovery_reason` / `recovery_record` until the
next phase advance clears it. No check gained a way past it: the reason is
recorded after the refusal and authorizes nothing.

Reasons: `plan_mismatch`, `inputs_changed`, `publication_split`,
`proof_unreadable`, `preservation_mismatch`, `preservation_unreadable`,
`acceptance_incomplete`, `selector_unexpected`, `admission_unpublished`,
`lease_unavailable`, and `unclassified` for a refusal from the shared journal
code that the upgrade did not name.

For a preservation stop the record is named without its contents. The broker
baseline in the proof now also holds a separate digest for each record
(configuration, admission, ledger head, ledger, each binding by subject).
`provision.VerifyBrokerPreserved` returns `BrokerChangedError` with the records
that differ, so the error is no longer thrown away. A gateway state file is
named as `gateway.sessions` / `gateway.administration`. The verdict still rests
on the single digest; the per-record digests only name what differs.

`docs/operations.md` and the operator skill now list the reasons instead of
telling the reader to infer the cause from the phase.

## Verification

- `./scripts/test-focused.sh --area go --go-package ./internal/host`,
  `./internal/provision`, `./internal/cli`: passed (under `umask 077`).
- New or extended tests: `TestUpgradeFencesUndeclaredBrokerChanges` (each
  undeclared change names the expected records; a baseline without per-record
  digests still refuses), `TestUpgradeFencesAnUndeclaredBrokerChange` (the
  reason and record are in the result and in the journal, and are repeated on
  re-run), `TestUpgradePreservationReasonsNameTheRecord`,
  `TestUpgradeRecoveryReasonsTellTheCausesApart` (inputs changed and plan
  mismatch leave the journal untouched; a split publication; acceptance
  incomplete is recorded and cleared by the completing resume),
  `TestRecoveryRecordValidation`.
- `python3 scripts/validate-project-view.py` passed.

## Review

Independent `/llm-review` (finder claude-fable-5-2, verifier gpt-6-astra)
plus `/assess-findings`; the risk is high because the change touches the
upgrade journal and the broker baseline. Two findings concerned this issue,
and both were confirmed and fixed in docs:

- A predecessor binary cannot read a record carrying the new fields. The guide
  now says to read the stopped upgrade's record with the owner binary.
- `publication_split` also covers a stage file that could not be created at
  all (a full or read-only filesystem), and `unclassified` covers non-journal
  staged publications. The guide's wording now says so. The shared
  `replaceAtMode` error mapping is unchanged, because apply and prepare use it
  too.

## Decisions for later review

- **Where the "schema" is.** No JSON schema describes host maintenance output
  (`contracts/v1` is the browser/host contract). The contract here is the Go
  result type plus the operation record's validator, which now enumerates the
  reasons and the record names. The change is additive: new optional fields.
  The alternative was a new CLI output schema, which would be a separate
  piece of work.
- **One record, not a list.** The journal and the result name the first
  record that differs, in the fixed order configuration, admission, ledger head,
  ledger, bindings, gateway. The operation record is a comparable struct, and
  the first record is enough for the operator's judgement (a removal or
  admission change shows up as `broker.admission`). `BrokerChangedError` carries
  the full list in case it is wanted later.
- **The recorded reason lives in the operation record** (as `apt_failure`
  does), not in a separate file. Trade-off: a predecessor binary that strictly
  decodes an upgrade record carrying the new fields reports
  `recovery_required` from its own `host operation show` instead of routing
  to the owner. The guide now says to read the record with the owner binary,
  and completion clears the fields. Writing upgrade records as schema 3 would
  route an old inspector to the owner instead.
- **Binding subjects in output.** `broker.binding:<subject>` names a GitHub
  numeric id in root-only operator output, never the binding's contents.
