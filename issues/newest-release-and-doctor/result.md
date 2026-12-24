# Proposal ready for decision

[ADR 0053](../../docs/decisions/adr-0053-newest-release-and-doctor.md) proposes
one verified target and maintenance window. [Evidence](evidence.md) separates
observed stops from hazards, names the checks to retain and the source-coupled
code to replace, and budgets the proposed release gate. The issue opens with
the operator cases, decisions and delivery slices. No code, release policy,
accepted ADR or schedule changed.

## Proof and limits

Compared tags 0.1.5–24 and main, read historical incident records and current
operator and writer checks. The independent critical reading led to explicit
writer retention outside rotating payloads, verification from trusted pins,
old-gate retry before the site edit, and shutdown and native-4 trial coverage.
The project-view validator, issue doctor and whitespace check cover the text
and metadata only. The optional installed trial was not run: the component
container labs do not supply a complete installed host with boot and volume
gates. The compatibility writer, pre-floor import, offline handoff, dormant
home retry and timings are proposals, not measured or qualified results.

## Decisions for later review

- Use the target's operator and explicit maintenance repairs, not a series of
  Habitat releases or arbitrary startup scripts. Two stopped services and a
  broker attribution proof cannot be coordinated by a personal daemon.
- Keep native format-specific writers rather than teach Habitat to rewrite
  runs. Persist absolute paths, not just equal bytes. An old pending gate
  blocks switching; a new one may isolate a home while its owner is current.
- Prefer a higher fixed release and a warning over a status branch. This gives
  up enforced withdrawal. Do not trade a stranded site's identity proof for
  automatic rollback or a different journal owner.
- Retain recognised forms until demonstrably unreachable or an explicit
  support break, not a calendar deadline: a home may sleep across every cut.

Await product approval and implementation. This intake is not a tested fix.
