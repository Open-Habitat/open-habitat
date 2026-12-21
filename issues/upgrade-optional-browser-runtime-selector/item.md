---
created: 2026-12-18
updated: 2026-12-21
type: bug
status: fixed
preparation: ready
priority: normal
provenance: other
provenance_detail: Observed during a named-release upgrade
source_ref: taskfleet:01ma5crd158nv7b7hsybcjv0d6/upgrade:optional-browser-runtime-selector
originating_run: 01ma5crd158nv7b7hsybcjv0d6
originating_run_kind: spinoff
commits:
- hash: 3af891d070d275135097e9fdb0c1790ccc476d31
  summary: 'fix(host): handle an optional browser runtime added by upgrade'
closed: 2026-12-21
---

# Upgrade stops after closing entry when successor adds a browser runtime

## Description

A named v0.1.20 → v0.1.21 upgrade closed product entry, switched `current`, then stopped at `activating` with `host_observation_unavailable` (owner exit 2). The same owner and approved plan reproduced the stop with entry still verified closed and no new gateway/broker start. This is separate from the iron site-key copy ownership problem: the refusal precedes the iron account and unit changes.

The published v0.1.20 browser profile is present but has no `browser/runtime`; v0.1.21 intentionally restores one to hold the optional Chromium shell, with production reads moving to host Chrome (`81f088995`). A file/process trace showed the owner find the authenticated successor `browser/runtime`, then get `ENOENT` looking for the predecessor `browser/runtime`. In `internal/host/upgrade_native_linux.go`, `switchUpgradeSelectors` unconditionally requires that old runtime whenever the successor has one. The installed browser selector can also still point at an earlier generation: publishing v0.1.20 skipped the absent profile runtime without clearing the historical link.

Handle a documented optional runtime addition in preview and selector activation, including absent, verified historical and already-selected successor cases. Distinguish authenticated absence from a missing/corrupt expected runtime; keep the existing refusal of unrelated or unsafe selector targets. Surface the profile and typed reason before quiescence if unsupported. Add a named-upgrade regression with v0.1.20's metadata-only browser profile and a successor browser runtime; exercise same-owner continuation and exact repeat after a stop. A fleet with a root-owned historical selector must not need a manual repair or interruption to discover this deterministic incompatibility.

On the affected host the pre-upgrade broker-tree digest, home metadata and quotas matched while fenced. The recovery changed only browser selection metadata: it preserved the historical link, selected the verified successor path and supplied a temporary empty, root-private directory for the owner's predecessor layout lookup. It used the authenticated owner and original plan, without changing package bytes, the preservation proof, or the ledger.
