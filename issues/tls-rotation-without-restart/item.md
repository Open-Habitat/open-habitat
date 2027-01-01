---
created: 2027-01-01
updated: 2027-01-01
type: feature
reporter: jari
status: open
priority: normal
lane: tls-rotation
---

# Take a renewed TLS certificate into use without a restart

## Problem

Renewing the gateway's TLS certificate cannot be automated safely on an installation that terminates TLS itself. Certificates last a few months at most, so every such installation meets this regularly.

- There is no reload: `host apply` has to restart the gateway, which drops browser and editor connections for some seconds.
- `host apply --dry-run` describes a general convergence of the installation. An operator cannot approve "replace this certificate and nothing else".
- The documented order replaces the source files before the preview. Refusing the preview therefore leaves the new files in place.
- A named upgrade cannot carry the new certificate: the predecessor check compares the source files with the installed copies and refuses with `predecessor_gateway_configuration_drift`.
- After an interrupted apply, putting the old files back is not a recovery.

## Wanted

An operator, or a scheduled job on the operator's behalf, can hand the installation a renewed chain and key, and the gateway takes them into use without a restart.

- The new pair is checked before anything changes: key and certificate match, all configured host names are covered, the chain is in order and the validity period is current. A pair that fails leaves the old one serving, with a clear reason.
- New connections get the new certificate; open connections, agent turns and editors continue.
- Nothing else in the installation changes, and the command's preview says exactly which certificate replaces which.
- An interruption at any point leaves one complete working pair in use, and running the command again finishes or reports the state.
- The source files, the installed copies and the served certificate agree afterwards, so that `host check` and the next upgrade pass.
- It refuses while an upgrade or another host operation is incomplete.
- Obtaining the certificate stays outside the product, as do DNS credentials.

## Acceptance criteria

- [ ] A renewed pair is served on the app, editor and view hosts without a gateway restart, and a connection opened before the change stays usable.
- [ ] A mismatched key, a missing host name, an expired certificate and an unreadable file are each refused, and the old pair keeps serving.
- [ ] An interruption between each step recovers, shown by tests.
- [ ] A named upgrade right after the rotation passes its predecessor check.
- [ ] *Rotating the TLS certificate and key* in `docs/operations.md` describes the new way.
