# Result

## Cause

`open-habitat-broker.service` was `Type=simple`, so systemd treated it as
started the moment it was exec'd, and `open-habitat-binding@.service` had no
ordering against it. In one `systemctl start` transaction both became runnable
right after the storage gate. The binding gate could take the ledger lock
before the broker's startup did, and then fail to verify what that startup
writes: each binding's daemon slice drop-in (written and loaded with
`daemon-reload`), runtime directories, and an interrupted removal it finishes.
The gate refused, and the daemon failed with `dependency`. A second later
startup had finished, so the same check passed.

## Fix

Ordering in the unit templates, no retry. The check itself is unchanged, so a
real refusal is still a refusal.

Exact unit directive changes (installations that pin unit contents must accept
them):

- `systemd/open-habitat-broker.service`, `[Service]`:
  - `Type=simple` → `Type=notify`
  - added `TimeoutStartSec=15min`
  - comments added; nothing else changed.
- `systemd/open-habitat-binding@.service`, `[Unit]`:
  - `After=open-habitat-storage.service` →
    `After=open-habitat-storage.service open-habitat-broker.service`
  - comments added; `Requires=` unchanged (ordering only, the broker is not
    pulled in).

Code:

- `internal/provision/notify_linux.go`: `takeNotifySocket` reads and unsets
  `NOTIFY_SOCKET`, and `notifyReady` sends `READY=1`. `ServeBroker` sends it
  after startup verification and before it serves, and fails startup if the
  send fails, so systemd is never left waiting. The listener restore and
  companion start goroutine now starts after READY. Its socket starts queue
  behind the gate, which waits for readiness, so nothing is submitted before it.
- `internal/host`: the broker starts in apply, apply continuation and upgrade
  use `brokerStartBudget` (16 min) instead of the generic 5-minute client
  budget, because `systemctl start` now waits for READY.
- `scripts/verify-release.sh` pins the new directives. `scripts/test-package-socket.sh`
  adds the negatives `binding-before-broker` and `broker-simple`.
- `docs/operations.md` explains why per-person socket instances must never
  be enabled (see below).
- `test/vm/host-boot-storage-fixture.py`: the lab no longer enables instance
  sockets. Its fixture broker restores them with `systemctl start --no-block`,
  as the real broker does.

## Consequence: enabled instance sockets form a boot cycle

With the new ordering, an enabled `open-habitat-daemon@<name>.socket` (it
carries `WantedBy=sockets.target`) closes the cycle instance socket →
binding gate → broker → `basic.target` → `sockets.target`. systemd then
deletes the `sockets.target` start job. Production installs leave instances
under broker control, which the operator guide already said; it now also
says why. An installation that enabled instances must remove those
`sockets.target.wants` links before taking this release.

## Evidence

- `./scripts/test-focused.sh --area go --go-package ./internal/provision`: ok
  (includes new `TestNotifyReadySendsReadyToManagerSocket` and
  `TestNotifyReadyAddresses`).
- `./scripts/test-focused.sh --area go --go-package ./internal/host`: ok with a
  freshly built pinned venv. With the shared cached venv,
  `TestSiteSchemaDrift` fails on main as well, because the cache holds wheels
  for another CPU architecture (filed as `ci-python-venv-cache-ignores-arch`).
- A linux-amd64 package was built from this branch and passed
  `verify-release.sh`; `test-package-socket.sh` passed, including both new
  negatives. The package had a stub web directory, so its web assets were not
  under test.
- `./scripts/vm-test.sh self-test`: fixture-valid.
- Rootless systemd container (Ubuntu 24.04, systemd 255) with the shipped
  templates, replacing only `ExecStart`. The fake broker writes a startup
  marker after 3 s and then sends READY; the fake check refuses until the
  marker exists. One `systemctl start broker.socket broker.service daemon@alice.service`:
  the new templates give rc 0 and the gate runs after "Started"; the main
  templates give rc 1, the gate refused, and the daemon failed with
  `dependency` (the reported failure). A broker that exits before READY: the
  gate still runs, refuses on its own, and the start fails promptly. Enabled
  instance socket: `systemd-analyze verify` reports the cycle above. The
  changed storage-lab mechanism survived a container reboot with every unit
  active and no cycle. Scripts and logs are in
  `/var/tmp/agent-keep/binding-before-broker-ready/`.

Not run: the QEMU guest scenarios (`host-boot-storage`, `host-boot-binding`).
The host has no KVM, and those scenarios boot several times under emulation.
So the real broker binary under systemd with this change, and the edited
storage lab itself, are unproven in a guest.

## Review

Independent `/llm-review` (finder gpt-6-astra, verifier claude-fable-5-2) and
`/assess-findings`. One confirmed should-fix, the host client budget shorter
than the unit's startup bound, was fixed. The deadlock hypothesis was refuted
with call-site evidence. One side effect was dropped as rare: `is-active`
reads `activating` during broker startup.

## Decisions for later review

- **Ordering instead of a bounded retry in the check.** The alternative was to
  retry the check while the broker is starting. Ordering states the real
  dependency, adds no retry semantics to an authority check, and reproduces
  correctly. Its cost is the boot cycle when instance sockets are enabled,
  which is unsupported. A retry would also have needed `Type=notify` to tell
  "starting" from "started".
- **`TimeoutStartSec=15min`.** systemd's 90 s default could kill a valid
  startup on a large installation, because bindings are verified serially and
  per-command probes are bounded but the total is not. Without a bound
  (`infinity`), a hung startup would hold queued gates forever. 15 minutes
  ends only a hang.
- **Instance socket templates keep `WantedBy=sockets.target`.** Removing it
  would make enabling impossible, but it would not fix links that already
  exist, and it would change four more pinned templates. Documented instead.
