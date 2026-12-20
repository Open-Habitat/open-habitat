# Taskfleet host-upgrade probe qualification

The host accepts an inactive `data.state_transition.active_policy: null` from the pinned 0.29.1 version probe. That field describes the home’s selection, not the router’s capabilities. Activation readback still requires a positive policy and the correct writer. The executable and manifest pins, exact transition checks, and ordinary strict JSON behavior are unchanged. The runtime verifier source fingerprint was refreshed without a contract bump because its callers still reject null everywhere.

## Proof

- The two fixtures in `internal/host/testdata/` are verbatim `version --json` output from the released Linux amd64 binaries, captured in a fresh synthetic home with a clean environment. The 0.28.1 and 0.29.1 archive digests matched their respective Open Habitat artifact locks (the historical 0.28.1 lock and the current 0.29.1 lock).
- Inspected the released v0.29.1 `VersionPayload`, `SupportedSchemas`, `SkillCatalogEntry`, `SuccessEnvelope` and transition types. `active_policy` is the only emitted nullable field. The optional `dropped_log_events` counter is omitted when absent, not serialized as null.
- Before the fix, the regression rejected the released 0.29.1 response and accepted an array in place of `active_policy`. After the fix, both released responses qualify. The tests reject wrong versions, either wrong manifest byte pin, wrong transition capabilities, duplicate keys, malformed or trailing JSON, and null outside the exact allowed member. Inactive policy cannot prove either active writer.
- Passed `umask 077; scripts/test-focused.sh --area go --go-package ./internal/host`. Also passed the opt-in `TestTaskfleetUpgradeNativeFixture` with both released binaries and the rebuilt owner; it exercises interrupted activation and recovery with a live predecessor supervisor. No packaging inputs changed, so `scripts/verify-release.sh` was not run.
- The independent upgrade review found no qualification bypass. Its test findings were addressed with single-field version and schema mutations and direct tests of the exact-path decoder. The wrong-byte-pin tests exercise the manifest edge; on-disk executable verification and its ordering before either probe are unchanged.

## Remaining release acceptance

No installed-host upgrade was run in this worker. A separate gate-reply defect was confirmed against the pinned binary: a successful quiescent legacy cutover can return `data.receipt: null` and be reported as pending. The fresh-home reply has no nulls. The legacy receipt is not part of `version --json` and is tracked separately in `truly-doubtful-summer`. Include that quiescent case in the installed lab retry.
