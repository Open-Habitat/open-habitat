---
created: 2026-12-10
updated: 2026-12-26
type: feature
reporter: jari
status: in-progress
priority: normal
provenance: chat
source_ref: chat:pi-conductor/2026-12-10/status-marks
lane: unlaned
preparation: ready
---

# Prototype: one coherent set of conversation and agent status marks, multiplayer included

## Description

Maintainer 10.12.2026: design how every state a conversation and its agent can be in is shown, all at once, as one coherent set of status marks, including the new multiplayer states. Builds on step 8 round 2 (`design-system/prototypes/rounds/2026-12-10-lupa-palkissa-1`): direction 1 Merkki (a turn-coloured disc in the corner of the row's mark, key for permission/participant request, question mark for an agent question, bold title) is chosen, and its yellow is good.

## Decisions

### 2026-12-10T18:37:05Z · @jari

(via conductor) Jari 10.12.2026 on round 1 (tilamerkit-1): split into separate prototype rounds, run in order or in parallel as works: (A) 'Uusi vastaus', 'Worker odottaa sinua' and 'Luettu, ei vastattu' must coexist with the sub-agent count shown in the mark; (B) running processes must be shown in the mark itself, not as a separate dot elsewhere; (C) riff on bringing multiplayer-ness into the same mark; (D) scale for many sub-agents: beyond 6-7 the rotating dots turn into something like a wave, with distinct states up to at least 32, processes shown too, an elegant additive way to modulate the visual so more can be added. B is prototyped together with D (same visual system).

### 2026-12-10T18:59:54Z · @jari

(via conductor) Jari 10.12.2026, round A: direction 1 Kiertolaiset (the production rotating dots in their own colours) for sure. At larger counts it must also work: turn into a unified 'wave' that orbits the mark, and then more can be added: the wavelength grows, a second wave appears, etc. Next: combine Kiertolaiset with the round D scale as one wave system.

### 2026-12-10T19:03:55Z · @jari

(via conductor) Jari 10.12.2026, round D: direction 2 Kehät is the best; the processes need rethinking. He is very unhappy with how 'the agent waits for something' is shown today: the ball that bounces into the number, and the empty ring in the corner; both are annoying. New rounds: E processes in the mark, F the waiting state.

### 2026-12-10T19:06:08Z · @jari

(via conductor) Jari 10.12.2026, round C (multiplayer in the mark): not satisfied with any of Toinen kiekko, Toinen ovi, Kehä. Try something new -> round C2.

### 2026-12-10T19:17:20Z · @jari

(via conductor) Jari 10.12.2026, wave round (tilamerkit-aalto-1): direction 2 Sisäkkäin is the best. Correction: as workers increase the wavelength must get *shorter* (more crests), not longer: energy grows. Check the 8-12 step goes the right way. Next: fix this in a riff of Sisäkkäin.

### 2026-12-11T06:45:04Z · @jari

(via conductor) Jari 11.12.2026, round E (processes in the mark): direction 2 Kehrä (spindle around the resident) is nice; chosen over the recommended Ikkunat.

### 2026-12-11T06:51:36Z · @jari

(via conductor) Jari 11.12.2026, round F (waiting): perhaps direction 1 Hiljaa kotona, but rethink its colour: the yellow reads like a warning colour. Next round for F: Hiljaa kotona with calmer colour alternatives (not started yet; Jari asked for no new runs before the handoff).

### 2026-12-11T06:52:10Z · @jari

(via conductor) Jari 11.12.2026, round C2 (multiplayer on the row): direction 1 Kasvot. No extra rows (no second line, not even for new messages).

### 2026-12-11T07:00:17Z · @jari

(via conductor) Jari 11.12.2026, wave round 2: the recommendation, direction 2 Harjat ja korkeus (crests and amplitude rise with every step from 8 to 32).

### 2026-12-11T09:30:55Z · @jari

(via conductor) Jari 11.12.2026, wave round 3: direction 2 Sisärata (Kehrä keeps the inner orbit; the wave's third orbit yields while processes run).

### 2026-12-11T09:48:38Z · @jari

(via conductor) Jari 11.12.2026, round F3: direction 1 Indigo. The kiekko is the same colour as your-turn, told apart by form (accepted with the recommendation). The status-mark set is now decided; next: implementation.

### 2026-12-11T11:05:05Z · @jari

(via conductor) Jari 11.12.2026, round F4: Day: Syvä taivas (#2d5fe0) looks good. Night: indigo, but brighter; the night green (working/accent) also looks bright against black, and it may be toned down. Next: round F5 riffing Night's indigo brightness with a toned-down night green.

### 2026-12-11T11:17:04Z · @jari

(via conductor) Jari 11.12.2026, round F5: Night keeps today's values, I0 indigo #a99dff and G0 green. With F4: Day Syvä taivas #2d5fe0. Final waiting-family colours: Day #2d5fe0, Night #a99dff.

### 2026-12-22T12:38:20Z · @conductor

Jari 22.12.2026 on round 'agentti odottaa muuta kuin sinua' 1: direction 2 Merkissä (the centre of the mark shows what is awaited). Not yet settled: which kind the mark shows when the agent waits on several things at once; Jari wants a preference order designed together before implementation.

### 2026-12-26T05:20:18Z · @conductor

Maintainer 26.12.2026: when the agent waits for several things at once, the mark shows the first of these: the person, another person, a worker, a process, a wake. The rest are listed in the details. With round G's direction 2 Merkissä (22.12.) the design is settled. Next action: implementation after v0.1.27.

## Comments

### 2026-12-11T06:44:20Z · @jari

(via conductor) Jari 11.12.2026 on the wave round 2 page: it does not work, too many things spin at once and the page stutters. Rebuild the page so only one sample animates at a time.

### 2026-12-11T09:30:48Z · @jari

(via conductor) Jari 11.12.2026 on round F2: still reads yellow-brown; think of an entirely different colour. Next: round F3 without any amber on the page.

### 2026-12-11T09:49:56Z · @jari

(via conductor) Jari 11.12.2026 after F3: try an own hue per theme (e.g. Taivas in one of Day/Night). Round F4; the implementation keeps a waiting-family token whose two values this round may change.

### 2026-12-21T20:23:26Z · @conductor

Jari 21.12.2026: prototype rounds are always allowed; the prototype issues are ready for their next round.

### 2026-12-21T21:07:50Z · @agent

Round G (tilamerkit-muu-odotus-1) covers round F's unanswered questions 2 and 3: an agent that waits for its workers, a process, another person or a wake. Directions Sama merkki (recommended), Merkissä, Rivillä; questions in result.md. Waiting for Jari's choice.

### 2026-12-26T16:12:50Z · @agent

Round G direction 2 (Merkissä) implementation is tracked in @status-marks-waits-in-mark; another-person waiting has no snapshot rail fact and is stopped there.
