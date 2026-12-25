# Result: archiving a shared conversation names sharing end

## What changed

- **Contract and generated files.** `conversation-archive.schema.json` adds
  `$defs/participant` (`subject`, `display_name`, `state` invited/joined), the
  request's `end_sharing` exact-subject list, reply `sharing_ended` and refusal
  `participants`; examples, scenario CT-058, negative contract checks and
  generated Go/TS fingerprints are updated. The workspace archive route and
  CLI pass and validate the same field.
- **Daemon transaction.** Ordinary archive reads the membership record together
  with processes and workers and refuses with `sharing_end_required` (or the
  existing combined `process_stop_required` / `worker_stop_required`) naming
  every joined participant and pending invitation. Agreement names the exact
  subjects seen; it is checked under `memberMu` again when the membership
  record is deleted, so anyone added after the question is asked about again.
  An unreadable membership record refuses with 503
  `native_source_unavailable` instead of archiving without agreement. A
  membership write error after its rename, or a later wake/visibility commit
  failure that did not land, puts the record back; a landed rename keeps
  sharing ended and follows the success path. Unreadable worker state now
  carries pending participants and work processes in the same refusal details.
- **CLI.** `conversation update --archived true` adds repeatable
  `--end-sharing SUBJECT` and rejects it on restore or with `--title`; the
  refusal details and wording name participants and the exact flags, including
  the combined unreadable-worker case.
- **Browser.** The one `ArchiveProcessDialog` shows processes/workers in their
  own list after their lead and participants in their own list after the
  sharing lead, with the product's joined/invited states. The unreadable-worker
  dialog includes processes and participants and its single confirm sends
  `skip_workers`, `stop_processes` and `end_sharing` together. The notice names
  who lost access or invitation, says Restore does not bring them back, and
  keeps helper facts beside sharing. Finnish, US/UK English, Japanese,
  Simplified and Traditional Chinese texts and locale source hashes are
  updated.
- **Browser proof.** New `archive-sharing.spec.ts` covers invite pending, one
  worker-and-sharing question, cancel leaving everything untouched, join after
  the question, agreement sending both lists, notice and access ending, Restore
  leaving sharing ended, plus an unreadable worker state with processes and a
  pending invitation in one confirmation.

## Proof

- Daemon focused tests (through `scripts/test-focused.sh --area go
  --go-package ./internal/daemon` under `umask 077`): passed after rebase
  (1012.3 s), including targeted new tests for joined/pending agreement, re-asking
  after a participant is added, combined process+worker+sharing, worker-state
  unknown with process+sharing, unreadable membership refusal, membership
  write-error and visibility-failure rollback, landed archive/restore wake
  rollback and the existing stop/commit failure path.
- CLI focused package (`./internal/cli`): passed after rebase (52.5 s,
  including new parser and refusal-detail tests and help arity).
- Contracts: `scripts/test-focused.sh --area contracts` passed (146 schemas,
  236 fixtures, 54 scenarios); generated files clean.
- Web static/unit: `scripts/test-web-fast.sh` passed after rebase (biome, tsc,
  333 files, 2935 tests).
- Browser with `OH_BROWSER_WORKERS=2`: `archive-sharing.spec.ts` 5 passed at
  1440 and 390 px in Finnish and English plus the unreadable combined case;
  regression specs `archive-workers`, `archive-processes`, `helper-archive`,
  `archive-immediate`, `archive-restore-controls` 44 passed after rebase
  (3.8 min).
  Screenshots at 1440/390 px in Finnish and English (pending and joined
  question, notice) were inspected and left under
  `~/.local/state/oh-conductor/shots/archive-names-sharing-end/`; no overflow
  at 390 px and axe clean on the confirmation.
- **Seen failing before the fix:** with the sharing agreement check disabled,
  `TestArchiveEndsMembershipsForGood` archived a shared conversation without
  agreement (200 with `sharing_ended` instead of 409 `sharing_end_required`).
  Restored the check before the final runs.
- **Independent review (Claude, per brief).** Finder `claude-fable-5-2` call
  `dbf5655401414de1997df0aa32037415` found six should-fix defects: rollback of
  ended sharing after a failed commit, notice dropping helper facts, combined
  list under the sharing lead, unreadable membership record, unreadable worker
  state asking twice, and `--end-sharing` dropped with `--title`. Verifier
  `claude-opus-5-6` call `87ad1986d0654dbabf37254d0929f121` confirmed parts and
  found a rollback-on-archived regression, membership read/write error
  precedence and unreadable worker plus process double dialog. Verifier
  `claude-fable-5-2` call `1861fabac83d4591b1f42b6ef507ce01` found the restore
  wake rollback regression, the landed-archive failure reply and stale CLI
  wording. Final verifier `claude-opus-5-6` call
  `60087363031e41339e0bf8e08d85f0e9` returned no findings. All were fixed and
  tested; corpus receipt
  `2026-12-25-llm-review-archive-names-sharing-end` logged all four calls.

## Limits and decisions for later review

- **Unreadable membership record refuses instead of guessing.** Choice: treat
  a load error as unknown and refuse 503 before stopping anything. Alternative:
  carry on as if nobody is in the record, as `endMemberships` does for
  workspace deletion. Why: a restored or repaired record would otherwise bring
  participants back after an archive that never named them.
- **Rollback follows whether the rename landed.** Choice: after a visibility
  write error, re-read the state; undo wakes and sharing only when the state
  still equals the prior fact, and treat a landed rename as success. Alternative:
  keep the old blind failure reply. Why: a landed archived conversation must
  not admit participants after Restore, and a failed restore must keep its
  cancelled wakes restorable.
- **Unreadable worker state includes processes and people.** Choice: read
  participants and list live work processes for the `worker_state_unknown`
  refusal, so the one “Archive anyway” confirmation carries all agreements.
  Alternative: let the retry open a second process dialog. Why: one
  confirmation must name everything that ends.
- **Rollback failure on a double storage error remains a plain error.** If the
  membership write fails after rename and the restoring write also fails, the
  archive is refused without a separate “sharing ended” detail; the rare
  double failure was left as a plain error rather than adding another wire
  state.
- **Unrelated race observed once.** A full daemon run hit an existing
  Pi-exit/`stopping` race in `TestArchiveStopAndCommitFailureKeepsConversationActive`;
  the defect was filed through intake as `deeply-abject-throne`, and targeted
  reruns plus the final full package run passed.
- **No live installation trial.** Behaviour is proven with daemon/browser
  fixtures and synthetic membership records; left in `testing` for a live
  check.

## Decisions for later review

- Membership agreement is a list of exact qualified subjects in `end_sharing`,
  not a boolean or generation, so adding a person changes the list and asks
  again; state changes (invited to joined) keep the same subject.
- Unreadable membership state refuses 503 rather than archiving with no
  participants named.
- A landed archive write after a directory-sync error returns success and its
  true state; only a write that did not land rolls wakes/sharing back.
