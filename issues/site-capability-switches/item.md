---
created: 2026-12-17
updated: 2026-12-17
type: feature
reporter: jari
status: done
priority: normal
preparation: reviewing
lane: site-capability-switches
closed: 2026-12-17
---

# Site switches for mail and calendar accounts, own machines, read_page, Microsoft level and AI providers

_Source: review_

## Description

Several capabilities are available on every site with no way for the administrator to turn them off or narrow them:

- IMAP, CalDAV and CardDAV accounts;
- own machines (the availability check only looks for the binaries; `tailscaled` runs without `--no-logs-no-support`);
- the agent's `read_page` browser tool;
- the Microsoft access level (no way to offer only read or drafts);
- which AI providers a person may connect (no allowlist).

## Plan

Design the administrator's switches first, with a prototype; implement after a direction is chosen. Leave room in the design for broader site rules that may come later (per-site policies on what people and agents may do), so the switches do not need to be redone.

## Acceptance Criteria

- [x] Design note and prototype round with a recommendation.
- [x] Direction chosen.
- [x] Implementation issue(s) scoped.

## Comments

### 2026-12-17T08:01:45Z · @agent-nk3rmg

Prototype round 2026-12-17-sivuston-kytkimet-nk3rmg: three directions on where the rules live and how a change takes effect — 1 Säännöt (one page, immediate per-row change with consequences inline), 2 Paikallaan (each switch beside its capability's setup, Rajoitukset summary), 3 Sääntöjoukko (named set edited as a draft with presets, one review). Recommendation: 1. Model and decisions 1–9 with recommendations in design.md; directions and assumed host facts in result.md.

### 2026-12-17T10:03:01Z · @conductor

Round 1: Jari chose Säännöt as the starting point; round 2 puts it in the real settings list and covers every capability the site can control, with an inventory (17.12.2026).

### 2026-12-17T10:15:58Z · @agent

Round 2 2026-12-17-saannot-2-yqhcrj: inventory of 36 controllable capabilities in inventory.md (31 missed by round 1); Säännöt mounted in the real Palvelimen ylläpito list with all of them. Directions on grouping and limit display: 1 Aiheittain (by subject, value + Muuta opens the ladder), 2 Toimijoittain (by who acts, full ladder as a segmented choice in the row), 3 Sivuittain (by the person's own settings page, status chip + dropdown, summary and filter). Recommendation: 1 with 3's summary and filter. Details and questions in result.md.

### 2026-12-17T10:33:14Z · @conductor

Round 2: Jari chose direction 2, Toimijoittain (17.12.2026). Next: ADR and implementation issues.
