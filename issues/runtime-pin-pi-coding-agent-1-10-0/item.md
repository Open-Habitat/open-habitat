---
created: 2026-12-12
updated: 2026-12-12
type: chore
reporter: runtime-pin-watch
status: done
priority: normal
labels: [runtime-pin]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin:@earendil-works/pi-coding-agent@1.10.0
lane: runtime-pins
preparation: pending
collision: [runtime/core/package-lock.json]
lane_seq: 76
closed: 2026-12-12
---

# Pi 1.10.0 with the Claude bridge prompt fix, bringing GPT-6.3 Astra

## Description

A newer stable upstream release of a runtime component that Open Habitat pins is available.

- Component: `@earendil-works/pi-coding-agent` (npm:@earendil-works/pi-coding-agent)
- Pinned on main: 1.9.0 in `runtime/core/package.json`
- New stable release: 1.10.0, published 2026-12-11
- Release: https://www.npmjs.com/package/@earendil-works/pi-coding-agent/v/1.10.0
- Supersedes the earlier finding for @earendil-works/pi-coding-agent@1.6.0, @earendil-works/pi-coding-agent@1.6.1, @earendil-works/pi-coding-agent@1.7.0, @earendil-works/pi-coding-agent@1.8.0, @earendil-works/pi-coding-agent@1.9.1.

A research run assesses this release before it is scheduled and writes its
findings and a verdict (safe-to-bump, needs-work or hold) to research.md in
this issue directory. A safe-to-bump release is raised automatically; anything
else stays here for the conductor.

## Acceptance Criteria

- [x] Pi 1.10.0 offers GPT-6.3 Astra with ChatGPT sign-in and retains Claude prompt capture and tool restrictions. See [qualification results](result.md).

## Comments

### 2026-12-12T01:30:22Z · @runtime-pin-watch

Research verdict: hold; this release stays for the conductor.

## Decisions

### 2026-12-12T07:29:19Z · @jari

(via conductor) 12.12.2026: GPT-6.3 Astra must be offered in Habitat now. It arrives with Pi 1.10.0 (pi-ai 1.10.0 lists gpt-6.3-astra for openai-codex, openai and azure; 1.9.0 does not). Lift the hold: bump Pi and fix the Claude bridge prompt-identity regression the research found, without weakening the bridge's fail-closed capture or tool approvals.
