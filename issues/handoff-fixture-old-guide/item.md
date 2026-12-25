---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: testing
priority: high
provenance: other
provenance_detail: Observed while running focused browser specs in this run
source_ref: taskfleet:01map86sbr929e5fhcc6tkpjen/unrelated-defect:handoff-browser-fixture-guide-match
originating_run: 01map86sbr929e5fhcc6tkpjen
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Browser handoff fixture no longer matches the shipped handoff guide

## Description

# Browser handoff fixture no longer matches the shipped handoff guide

## Description

`test/browser-host/conversation_handoff.go` (`syntheticHandoffOffer`) only
creates a synthetic handoff offer when the Pi `host-context.mjs` extension
contains the literal command `open-habitat agent handoff create --current`.
The rewritten `internal/daemon/handoff-context.md` now tells agents to read
`open-habitat agent handoff create --help` instead and no longer contains that
literal, so every `web/tests/conversation-handoff.spec.ts` offer case fails
with `handoff-start` not found (24 of 33 in a focused run together with
`archive-processes.spec.ts`; all 9 archive-processes cases passed).

## Expected

The synthetic browser host recognizes the current handoff guide (or matches the
command it actually contains) so the handoff browser specs run again.

## Evidence

```
scripts/test-focused.sh --area browser --spec archive-processes.spec.ts --spec conversation-handoff.spec.ts
# 9 passed, 24 failed; failing cases wait for getByTestId('handoff-start') not found
```

The fixture check is in `test/browser-host/conversation_handoff.go:27-34`;
`internal/daemon/handoff-context.md` was rewritten in commit `f498ef422`.
