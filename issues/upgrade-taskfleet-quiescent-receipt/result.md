# Result: Taskfleet staged diagnostics

The host now accepts `data.receipt: null` when the staged gate did not use an override. The audit found one more documented null in the same response: `data.waiting_residents[].supervisor_pid` when a resident is between rounds without a live supervisor. Both exceptions are scoped to those exact members. Neither is activation evidence: the staged response still has to report schema 1, command exit 0, state schema 4, and the active retained-writer policy. The approved-owner readback must then succeed. The `already_activated` retry also still requires that readback.

## Released-binary audit

Ran the released Linux amd64 Taskfleet 0.28.1 and 0.29.1 binaries with a clean environment and synthetic homes only. Both archive digests and release tag commits matched their respective Open Habitat artifact locks.

| Upgrade input to the host | What the released binaries returned |
| --- | --- |
| `version --json` | Both uninitialized probes matched the checked-in fixtures byte for byte. The successor reports the already-qualified nullable `data.state_transition.active_policy` until a policy is selected. Probes after native initialization and legacy enrollment reported concrete active policies with no nulls. |
| `run init-isolated --json` | Fresh initialization, repeat initialization, and readback after retained-writer enrollment reported concrete policies and no nulls. A legacy home refused with `upgrade_empty_home_required`, which sends the host to the staged gate. |
| Staged `run upgrade-lock --json` | Direct staging of a fresh home (not used by the product when initialization succeeds), a cancelled legacy run, and interrupted quiescent activation recovered with `--recover --confirm-quiescent` all returned `receipt: null`. A nonterminal legacy run returned a receipt string and no nulls. A waiting legacy resident with a synthetic clean-exit projection and no supervisor returned both documented nulls. The released serializer has no other nullable members on a successful staged retained-writer reply. |
| Owner readbacks | The retained continuation file and interrupted retained-writer inhibition record had no nulls. The pinned release can write a null `continuation` for a native-only upgrade lock, but that is not an authenticated retained-writer recovery record for this path and stays rejected. The owner writer readback returns a path; the approved readback uses exit status, not JSON. |

## Verification

- `internal/host/testdata/` contains verbatim released fresh and retained init replies and quiescent, live, recovery, and waiting-resident staged replies. The regressions check call order and fail closed on unsuccessful approved-owner readback, unrelated nulls, invalid envelopes and state, duplicate keys, and trailing data. An overlay restoring the old strict staged scan reproduced `gate_readback_unverified` before the owner readback for the quiescent, recovery and waiting-resident fixtures. A second overlay permitting only `receipt: null` passed the quiescent fixture but still failed the waiting-resident fixture.
- `umask 077; scripts/test-focused.sh --area go --go-package ./internal/host` passed with the opt-in live-supervisor recovery fixture enabled. A separate race-enabled run of both native Taskfleet fixtures passed, including the empty-home guard. The quiescent gate was also run with the actual rebuilt product owner: the initial staged reply matched the fixture byte for byte, and the approved-owner readback passed on both the first attempt and the `already_activated` retry.
- Independent review of the upgrade gate found no blocking defects. The verifier checked the tagged serializer, exact nullable paths, ordinary strict scan, and approved-owner readback. Its suggested test of the array-path termination guard was added.
- The verifier source tripwire was refreshed without a contract bump: callers of ordinary `strictJSON` still reject every null. No packaging or deployment was performed.
