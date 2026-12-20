---
created: 2026-12-20
updated: 2026-12-20
type: bug
status: testing
priority: high
provenance: other
provenance_detail: live acceptance on a disposable installed lab
source_ref: taskfleet:01ma9m6431thx34z8604e197a3/live-defect:taskfleet-inactive-policy-probe
originating_run: 01ma9m6431thx34z8604e197a3
originating_run_kind: spinoff
lane: upgrade-taskfleet-inactive-policy-probe
preparation: ready
---

# Host upgrade rejects the bundled Taskfleet probe’s inactive policy

## Description

On a disposable Ubuntu 24.04 ARM64 installation, Open Habitat at `59b116dfd` planned a Taskfleet 0.28.1 → 0.29.1 host upgrade, then refused the approved execution with `upgrade_taskfleet_edge_unqualified`. The previous release stayed selected. The staged successor and retained predecessor executables matched the two pins in `upgrade.taskfleet_cutover`; both `version --json` commands exited successfully in the same clean root environment used by the upgrade owner. An operator cannot complete an otherwise qualified cutover in this state.

Reproduce on a disposable installed release with the bundled 0.28.1 predecessor: build the pinned 0.29.1 core and generate the Linux successor manifest with `scripts/successor-descriptors.py --rebuilt-core`. Run `host upgrade --dry-run --json`, then execute the approved plan. Alternatively, capture the pinned staged binary's `version --json` in a fresh root environment and pass that unmodified JSON to `qualifiedTaskfleetProbe` in `internal/host/upgrade_taskfleet_linux.go`, alongside a real predecessor response as a control.

The 0.29.1 binary legitimately emits `data.state_transition.active_policy: null` before a home is qualified. `qualifiedTaskfleetProbe` and `qualifiedTaskfleetTransition` run the site's `strictJSON` decoder, which rejects null anywhere. A focused test with the captured binaries' actual outputs accepted the predecessor, refused the authentic successor, and accepted an in-memory copy of the successor output with only the nullable field omitted. No binary or live probe output was modified. The qualification parser should accept that documented inactive value without weakening the checked transition fields, malformed JSON rejection or byte pins. Add a regression with the verbatim released probe shape, including `active_policy: null`.

## Comments

### 2026-12-20T13:01:32Z · @conductor

ARM64 Habitat lab (not the test server), 6aa1a3ebd: passed on the real Taskfleet 0.28.1 to 0.29.1 edge. The manifest-qualified approved host upgrade got through version-policy qualification and reached upgraded/completed with no probe refusal. Installed Taskfleet reports 0.29.1 with isolated-4 active; host check reports ready.
