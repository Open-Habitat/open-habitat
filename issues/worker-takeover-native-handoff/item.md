---
created: 2026-12-02
updated: 2026-12-09
type: bug
status: wontfix
priority: normal
provenance: other
provenance_detail: Remaining acceptance gap confirmed while checking conversation-worker-takeover
source_ref: taskfleet:01m8w4d1syzzm8426dyesb40fg/acceptance-gap:native-handoff
originating_run: 01m8w4d1syzzm8426dyesb40fg
originating_run_kind: spinoff
closed: 2026-12-09
---

# Worker takeover leaves the old conductor's waits and answers active

## Description

`open-habitat agent run update --current --run RUN_ID --json` moves a worker into the new conversation's Habitat list, but does not stop the old conductor's existing Taskfleet waits or its ability to answer the worker. A handoff between two still-running conversations can therefore leave both deciding for one worker. This is the remaining part of @conversation-worker-takeover, not a request for a browser takeover UI.

## Evidence

Checked source revision `14b0ae471ff1defdd0f9a59528ade3df643b0292`:

- `internal/daemon/run_owners_linux.go`, `takeOverRuns`, reads Taskfleet inventory, writes Habitat's `run-owners.json`, and invalidates both conversations. It neither changes Taskfleet's creator/session state nor transfers or cancels an existing wait, nor resolves/transfers an open ask in Taskfleet.
- `internal/daemon/process-extension.mjs`, `readSpinoffs` and `ownRun`, route Habitat catch-up summaries to the adopted conversation. This is not reassignment of the old Pi process's running `taskfleet run wait` tool.
- `internal/daemon/resident_linux.go`, `resolveWaitOperands`, still accepts explicit full run ids independent of their current conversation owner. Helpers' Habitat rows and round-report summaries use the adopted owner, but their existing native waits are not moved.
- `internal/cli/agent/SKILL.md`, “Taking over another conversation's workers”, explicitly requires a fresh wait and warns that the old agent can still operate Taskfleet against the runs; it asks the new agent to tell the old one.

The earlier issue result already recorded this limitation and mentioned an upstream tracker without a durable issue reference. This follow-up preserves the product acceptance gap without claiming that upstream work was verified.

## Reproduction

Synthetic scenario for acceptance: conductor A starts a worker and a waking `taskfleet run wait`. Conductor B takes its full run id over through `agent run update`. Let the worker ask a question or finish. The takeover handler has not stopped/reassigned A's tool, and A's direct Taskfleet commands are unaffected. B must establish a separate wait. Code-path confirmation only in this check; no new live two-conductor experiment was performed.

## Expected outcome

After takeover, pending questions and completion/round-report delivery belong to B; A's previous automatic wait/wake path no longer drives decisions for the worker. An open question keeps its id, deadline and unanswered state. Resident helpers follow the same handoff. Preserve immutable creation provenance if a separate responsible-session mechanism is needed.

This needs an agreed Taskfleet/Habitat responsibility and delivery contract, not another local ownership field or a claim that same-UID conversations are security boundaries. Decide that design before implementation.

## Quick Test

Use synthetic A/B conversations, one ordinary worker and one resident helper. Transfer with an open ask and active waits; prove only B receives subsequent actionable delivery, A cannot accidentally answer through the old workflow, and B can answer and receive completion. Include takeover retry and interruption behavior.

## Acceptance Criteria

- [ ] Agree and implement responsibility/delivery handoff across the native Taskfleet and Habitat boundary.
- [ ] Verify open asks, completion waits and resident round reports in a synthetic two-conductor test.
- [ ] Replace the guide's manual old-conductor warning only when the behavior actually changes.

## Decisions

### 2026-12-09T20:39:34Z · @jari

(via conductor) Jari 9.12.: agreed design. Handing a worker between two still-running conversations is not an intended use, and nothing complicated is built to prevent it.
