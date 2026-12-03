---
created: 2026-12-03
updated: 2026-12-03
type: bug
status: fixed
priority: normal
provenance: other
originating_run: conductor
originating_run_kind: conductor
lane: unix-name-collision
lane_seq: 1
preparation: ready
closed: 2026-12-03
---

# First sign-in fails when the GitHub login matches an existing Linux user, and the message blames the allowlist

## Description

## Description

Report from a test user on a fresh v0.1.12 install (Ubuntu 24.04). Their
GitHub login is also the name of the SSH account they use to administer the
server. Setup completed and `host check` passed; their numeric GitHub ID was
the only entry in both `identities.admission` and `identities.administrators`.

On first sign-in the browser said "Your account may not have access to this
server" and suggested asking the administrator to allow it. The gateway
journal gave the actual reason:

```text
event=oauth_callback outcome=rejected reason=broker_denied
broker_operation=ensure broker_reason=name_collision
```

Refusing to reuse the existing Unix account is right (it is the SSH
administrator). The problem is that the person is told to change an
allowlist that was already correct, and there is no supported way forward.

The reporter suggests letting the operator pick an unused Unix name for that
GitHub identity, or allocating one from the numeric GitHub ID when the login
is taken, leaving the existing account untouched; at minimum an
operator-facing message that explains the collision and gives a supported
next step.

## Next action (maintainer 3.12.2026)

Think it through and investigate before deciding: how identities map to
Unix names today, what the options cost (operator-chosen name, ID-derived
name, clearer refusal only), what each means for the Unix-user boundary,
upgrades, renames and the person's visible identity. The decision is the
maintainer's.

## Decisions

### 2026-12-03T13:32:29Z · @jari

(via conductor) Maintainer 3.12.2026: the recommended work is approved. This issue delivers (a): a correct refusal for name_collision (and for temporary outages), an operator-facing journal line and next step, and the broker's name-only probe before the UID loop. (b), operator-declared account names, follows as account-names-declared.

## Acceptance Criteria

- [x] A taken account name gives its own browser notice (Finnish and English), not the allowlist hint; temporary outages get retry text.
- [x] The gateway journal line names the colliding account and the operator's next step, described in the operations guide.
- [x] The broker probes the name once before the UID loop and reports a full UID pool distinctly.
- [x] An existing account is never adopted or reused.
