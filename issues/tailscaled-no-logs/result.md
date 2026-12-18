# Tailscale diagnostic log opt-out

## What changed

- Habitat passes `--no-logs-no-support` exactly once to every new managed `tailscaled` launch. The userspace, socket, state, port and locked-config arguments are unchanged. There is no setting. Vendor support that needs uploaded client diagnostic logs is unavailable; local journal output remains available.
- When the person's Habitat daemon starts, it reconciles the exact previous generated unit in that person's home. It verifies the effective systemd fragment, exact launch command and absence of unit-specific drop-ins, reloads the user manager and uses `try-restart`: a running node reconnects with its existing state, while a stopped node stays stopped and enablement is untouched. Independent and overridden units are left alone.
- A private pending marker survives an interrupted reload or restart so the next Habitat daemon start can finish reconciliation. No node state, SSH grants or locked configuration are rewritten by this path.

## Proof and limits

- At `bc299efe8`, `GOFLAGS='-run=^TestOwnMachines' timeout 180 scripts/test-focused.sh --area go --go-package ./internal/daemon` passed under `umask 077`. The regressions pin the literal old and new commands, cover state preservation, retries, no-op repeats, and reject custom units, altered arguments and execution modifiers. They use a fake manager; the earlier unfiltered package run hit its 480-second outer deadline without a package result.
- Native smoke: archive and executable digests matched the integrations lock. The pinned Linux amd64 `tailscaled` 1.106.6, launched as a non-root UID in a networkless container with the new arguments and a disposable locked config, opened its LocalAPI socket; the pinned `tailscale status --json` returned `NeedsLogin`, and the daemon reported that logging was disabled. This proves binary acceptance, not behavior on a connected tailnet.
- `systemd-analyze --user verify` accepted the new unit shape with the disposable executable path. A read-only native property query confirmed the structured `ExecStartEx` signature; migration itself was not run against an installed manager.
- `scripts/package-release.sh` and `scripts/verify-release.sh --archive … --json` passed for a Linux amd64 test archive from `bc299efe8`, using a fresh production web build. Project View validation and `git diff --check` passed. `issuectl doctor --json` returned unrelated tracker findings (a broken related reference, notes needing rename, and unknown metadata keys); it did not flag this issue.
- Astra review found two problems with interpreting systemctl's command display: it loses argument boundaries and does not safely identify execution modifiers. The fix reads typed argv and flags through the user's systemd bus. Astra's follow-up found no remaining defect in that diff.

## Decisions for later review

Reconciliation runs as the person, not in the root upgrader, and never enables a service. It deliberately does not adopt customized units. A running node can briefly interrupt SSH on its first reconciliation. No installation-side change is needed: the next normal Habitat product rollout brings the daemon change; the integrations pin, system units and sockets are unchanged.

## Live trial for the conductor

On a staging installation with a pre-upgrade managed node, record whether it is running and enabled, plus its tailnet node identity. After upgrading and starting that account's Habitat daemon, confirm the running process has the flag once and SSH still works without rejoining. Repeat with a stopped node: the file should gain the flag, but the service should stay stopped with its previous enablement. Check that a second Habitat daemon restart does not bounce an already migrated node. No live upgrade, real tailnet traffic or arm64 binary execution was tested here.
