# Accepted: one target, one maintenance window

[ADR 0053](../../docs/decisions/adr-0053-newest-release-and-doctor.md) replaces
0051 and amends target selection in 0029 and upgrade delivery in 0045. The
five route, repair-edge and withdrawal items are obsolete. No product or
release behaviour changed in this decision.

**v0.1.26 keeps the named predecessor.** Its only planned slice is an advisory
check, not a release gate. **v0.1.27 is the first planned direct release**,
conditional on qualification. If the trials miss that cut, keep the old
contract until the first candidate that passes. Do not promise support for
unknown state merely because it has an older version number.

The fixture command reports selector, iron ownership, Taskfleet, and
named-source evidence separately. The independent-pin trial changes nothing
an operator or person can encounter in v0.1.26: it is excluded from ordinary
builds, with no release or operator entrypoint, and an exact named predecessor
is still required. Its synthetic proof does not qualify any installed upgrade.

A site on v0.1.24 or v0.1.25 can stay there until that release. Its agent
finishes any recorded operation or pending admission with the original owner,
verifies the installed and newest bytes, previews and obtains outage and work
approval. Both sites install the same target directly, skipping v0.1.26.
Existing format-5 homes need verified routing, not another conversion.
For earlier installations the same target applies: test from v0.1.21 routinely;
older forms need supervised preflight, not an intermediate Habitat install.

## Implementation order

Proposed lane `newest-release`. Each item depends on the one above it. The
estimates are engineering days, excluding infrastructure waits and upstream
writer changes. They total **8–12 days**, down from 9½–17: reuse the existing
journal and checks and leave override reconciliation to the agent.

| Item | Days | What becomes possible |
|---|---:|---|
| @newest-release-fixtures | ½ | See selector, ownership and nullable reply regressions before the next cut. |
| @newest-release-pins | 1½–2 | Authenticate both ends without asking the target to name its source. |
| @newest-release-doctor | 1½–2½ | Diagnose and repair known state without bypassing the entry fence. |
| @newest-release-writers | 2½–4 | Continue old work and admit new runs safely across dormant homes. |
| @newest-release-cutover | 2–3 | Qualify both platforms and switch publication, delivery and guidance together. |

## Proof and limits

The [inventory](evidence.md) compares v0.1.5–24 and the source tree, not live
machines. An independent loss and lockout review led to pre-outage checks,
explicit ownership of interrupted repairs, per-home retry guidance and proof
of closure even when a service is inactive. The project-view validator, issue doctor and whitespace check cover
links, records and formatting only. Writer continuity, old imports, offline
handoff and crash recovery still require the trials above. No installed test,
release or deployment was performed.

## Decisions for later review

- Call doctor from upgrade rather than relying on a separate command. A missed
  command must not reopen an unusable host. Reuse the checks for explicit repair.
- Inspect admission at maintenance, not first login. Native workers can outlive
  the login. Isolate only new launches with proven continuation and retry; an
  older unfinished admission needs its own selected owner before another switch.
- Warn and fix forward rather than maintain a second release authority. A bad
  build stays installable until replaced, and a broken fenced operation may
  still need supervised recovery. Never restore an older identity ledger.
- Keep recognised repairs without age limits: time since last login says
  nothing about the format a returning person will present.
