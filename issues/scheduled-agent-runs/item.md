---
created: 2026-11-19
updated: 2026-12-09
type: feature
reporter: jari
status: done
priority: normal
provenance: chat
source_ref: chat:2026-11-19/scheduled-agent-runs
lane: scheduled-runs
lane_seq: 1
preparation: pending
closed: 2026-12-09
---

# Scheduled agent runs: work an agent does on a recurring schedule

## Description

Jari 19.11.2026: Open Habitat should have scheduled agent runs. A person sets up work that an agent does on a schedule without anyone starting it, for example a weekly pass that checks whether a project's README and screenshots still match the product and updates them.

This is a neighbour of `scheduled-wake`, where an agent schedules one later wake of its own conversation. Here the schedule recurs and belongs to the person: it should be visible, changeable and stoppable by them, not only something an agent arranged.

Nothing is designed yet. Questions the design has to answer: whether a run is a new conversation each time or a turn in one standing conversation; where the person sees, pauses and removes schedules; what a run may do unattended and how its result reaches the person (Your turn, a notice); what happens to a run that falls during a restart, an upgrade or an exhausted model quota; whether the daemon keeps the timer or a native mechanism (a systemd user timer) does, which the person would also see over SSH; and how much of the host mechanism is shared with `scheduled-wake`.

Next action: discuss with Jari and agree the design before anything is built.

### 2026-11-28 · @jari (via conductor)

Design the concept first (how scheduled runs are managed, where they are listed, who owns them, what a run looks like), then prototype from it.

### 2026-11-29 · @jari (via conductor)

Jari 29.11.2026: A, an Ajastukset place in the rail. The agent must be able to create schedules (agents make them, not people); decide how (Vaaralliset toiminnot switch per the research, or ordinary). A new conversation per run; it may reference earlier runs' conversations, and the open-habitat CLI must list schedules and runs since the UI shows them. Next: round 2 + design update.

## Decisions

### 2026-11-29T19:14:03Z · @jari

(via conductor) Jari 29.11.2026 (round 2): A, Lista ja ajot, is clearly best. The single run's record is confusing: riff it in round 3. The no-switch decision and schedules.json were not commented on.

### 2026-11-29T19:40:07Z · @jari

(via conductor) Jari 29.11.2026: no Vaaralliset toiminnot switch (agent creation is an ordinary capability, protected by visibility, the administrator's site switch and the per-person maximum) and storage in schedules.json with the shared wake timer, as recommended. Implement them.

### 2026-11-29T20:17:14Z · @jari

(via conductor) Jari 29.11.2026 (round 3): all three directions are weak. The record's centre must be the prompt and when it runs; the other details are looked at on demand or shown compactly, perhaps with icons. The top-right button (an odd corner glyph plus three dots) is wrong: use our standard component. Redo as round 4.

### 2026-12-01T05:58:03Z · @jari

(via conductor) Jari 1.12.2026 (round 4): direction 2 Avattavat. The side stripe on the prompt block is forbidden by the design rules (design.md: no widened border-left or inset side stripe). Next: round 5 riffing Avattavat within the rules.

### 2026-12-01T06:39:38Z · @jari

(via conductor) Jari 1.12.2026 (round 5): direction 2 Viestinä, but the message's speaker should have a name of its own. Font sizes are off: the text is large compared with the rest of the interface. Riff a round 6.

### 2026-12-01T06:59:55Z · @jari

(via conductor) Jari 1.12.2026 (round 6): speaker 2 Ajastin. With the earlier decisions (A, Lista ja ajot; agents create schedules, no Vaaralliset toiminnot switch; schedules.json + the shared wake timer; a new conversation per run; record as Viestinä/Avattavat), the design is settled. Next: implementation.

## Agent Runs

### 2026-12-01T08:04:57Z · @claude-agent

Implemented as the experimental Ajastetut ajot (host, CLI, contract, browser place, skill text); review fixes applied; live check in result.md. Change-line follow-up filed as massively-melodic-toys.

## Resolution

### 2026-12-09T20:07:13Z · @issuectl

Verified on a test installation 2026-12-04.
