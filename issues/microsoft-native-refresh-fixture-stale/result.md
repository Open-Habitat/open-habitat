# Result

Fixed the remaining fixture fragility and verified real native refresh. No product code or authorization behavior changed.

The original panic and obsolete union-scope assertions were already repaired by `4ede163d9`: that commit checks the current request and explicitly discovers synthetic roots after sign-in, which no longer creates file-sync roots. `382d5a279` also repaired the native verify probe's connection name. The unmodified case passed once at `15528b0cb` with the native runtime enabled.

The remaining code still assigned into the decoded token without checking that discovery supplied it. It also tried to replace a remarshalled old JSON value, which changes key ordering and does not match the original token; a blanket expiry-string replacement compensated for that. The test now selects the shared native `[microsoft]` account token, checks the expected synthetic refresh token before changing expiry, and replaces the actual token line. The current native format has one account token with alias remotes, so reinstating the older per-remote layout would be wrong.

The original substantive assertions remain: one device-code request, actual encrypted MCP cache reload under the account pin, real adapter verify, exactly one native rclone refresh against loopback OAuth, Graph requests using the rotated access token, and the rotated refresh token persisted by rclone. The CONNECT fixture still refuses every destination except its synthetic Graph endpoint and never forwards to the internet.

## Verification

A disposable copy of the integrations runtime, with the three documented test-only `.mjs` fixtures beside its adapter, supplied native Node/MSAL/MCP and pinned rclone **1.76.0**. Its adapter bytes matched the repository source. No installed runtime was modified, and all accounts and credentials were synthetic.

All commands used umask 077. Go ran through the focused runner, which owns its private short TMPDIR and locks.

```
OH_TEST_MICROSOFT_RUNTIME=<disposable-runtime> \
OH_TEST_RCLONE=<disposable-runtime>/bin/rclone \
GOFLAGS='-run=TestMicrosoftSingleGrantNativeRuntime -v' \
  timeout 1200 ./scripts/test-focused.sh --area go \
  --go-package ./internal/daemon/integrations
```

- Before the change: **1/1 passed**.
- After the change: **10/10 passed**, each through the above runner under two parallel `timeout 300 yes` CPU loads. Only those two owned PIDs were stopped afterwards.
- Full `./internal/daemon/integrations` race-enabled package with both native variables and `GOFLAGS=-v`: **passed**, 52.624 s. Both `TestMicrosoftSingleGrantNativeRuntime` and `TestMicrosoftMCPToolsPinnedServer` ran and passed, not skipped. Unrelated opt-in Himalaya, distinct-user broker, footprint and built-Pi-runtime cases skipped; this is not their acceptance evidence.
- `./scripts/test-focused.sh --area contracts`: **passed**, generated contracts clean and schema fixtures valid.
- `issuectl doctor --json`, project-view validation and `git diff --check`: **passed**.

Tested source: `15528b0cb` plus this commit's test-only diff. Logs are under `/var/tmp/agent-keep/gate-flakes-wave3/`: `microsoft-before.log`, `microsoft-after.log`, `integrations-after.log`, `contracts.log` and `doctor.json`.

## Decisions for later review

Close this issue using the demonstrated existing repair plus the missing token guard and exact expiry edit, not by reintroducing a superseded config layout. No live Microsoft consent or tenant-policy claim is made. Focused self-review was proportionate: only the opt-in test changed; sessions, daemon state, contracts and authorization boundaries did not.
