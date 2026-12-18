# Result

Synthetic agent handlers now read a fixture-local fence. This covers the four reported tests, the other route tests sharing their constructor, and the synthetic browser host. The installed listener still uses `entryfence.AgentUpgradePath` and the same close-only reader. The opt-in `TestNativePiNoticeOneToolCall` uses that production constructor in its container, with the original assertions for both notice persistence and fixed-path fence refusal.

## Verification

Tested code: `5d576a62dbec122e5828d449735df88347334586`.

- **Pass:** `umask 077; GOFLAGS='-v -run=^TestAgent' timeout -k 15s 4m … ./scripts/test-focused.sh --area go --go-package ./internal/daemon` ran in a private rootless mount namespace with synthetic `upgrade-closed` and `upgrade-closed.next` files bound over the installed directory. All four reported tests passed (53 top-level agent tests passed; the opt-in distinct-UID test skipped). No live marker was read or changed by the fixture setup.
- `TestAgentExperimentalPreferences` verifies that the fixture's staged and published markers each return `503 host_maintenance` for a valid mutation without changing the saved preference; GET remains available and removing the fixture marker allows the mutation again.
- **Pass:** `umask 077; timeout -k 10s 120s ./scripts/test-focused.sh --area go --go-package ./internal/entryfence`.
- **Incomplete:** the unfiltered daemon run in the same private namespace passed the four reported tests, but two editor cases could not use their ACL/trusted-binary prerequisites under the nested UID mapping, and the 12-minute outer timeout fired while `TestRecordedSkillProjection` was running. This is not a full daemon-package pass.
- The native notice container proof and browser suite were not run.
- `git diff --check` and `python3 scripts/validate-project-view.py` passed. `issuectl doctor --json` reported unrelated tracker findings (a broken related reference, legacy notes, and unknown fields), none for this issue.
