---
created: 2026-12-13
updated: 2026-12-14
type: feature
status: done
priority: normal
provenance: chat
source_ref: chat:conductor-1213/agent-set-title-1
originating_run: 01m9q21bnwe4pf8j3ew29xwdyg
originating_run_kind: technical-decision
lane: agent-titles
lane_seq: 1
preparation: ready
closed: 2026-12-14
closed_by: implementation
---

# agent title set command with a native source record so a person's rename wins

## Description

Implements ADR 0047 (docs/decisions/adr-0047-agent-sets-own-title.md), part 1: the command and the rule that a person's name wins.

- Add `open-habitat agent title set --current --title T --idempotency-key K --json` (schema first in `contracts/v1/`, then generated code). Replaces `title create`.
- Record who wrote a session name: append a `habitat-title-source` custom entry (`agent`|`person`) next to every name the daemon writes (live Pi RPC and `session_name_helper.mjs` for settled histories). First step: verify Pi can append such an entry; if not, use the ADR's conservative fallback (an existing name without an entry is the person's).
- `title set` succeeds on an unnamed conversation or over the agent's own unchanged title; otherwise `title_given` with the existing title, nothing written. Person's rename and `conversation update --title` write `person`.
- Add `--current` to `conversation update` if the agent needs it for the person-requested rename.
- Tests: person rename beats a later agent set, across a daemon restart; terminal `/name` counts as the person's; idempotent retry; no model call, works offline.

## Decisions

### 2026-12-14T09:22:17Z · @maintainer

Implement ADR 0047 as a per-person, default-off experiment. When on, agent naming replaces the generator and button. When off, retain existing behaviour. Defer permanent removal until graduation; never overwrite a personal title.

## Resolution

### 2026-12-14T09:49:35Z · @implementation

Implemented current-launch title set behind the default-off agent-titles switch. Synthetic tests exercise the real pinned Pi writer without provider access: same-key retry/conflict, stale launch, exact-entry protection against an identical terminal/native rename across restart and toggle, and persistence of both live and settled personal renames. The own-user socket and CLI validation and the race-enabled title tests pass.
