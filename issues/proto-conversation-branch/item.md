---
created: 2026-12-12
updated: 2026-12-26
type: feature
reporter: jari
status: testing
priority: normal
related: ['@pi-feature-parity']
preparation: ready
provenance: chat
source_ref: chat:2026-12-12/pi-parity-packages
lane: unlaned
---

# Prototype: continue a conversation another way (fork from a message, copy)

From `pi-feature-parity` (research.md): Pi lets a terminal user fork a session from an earlier message (`/fork`), clone it at its current point (`/clone`) and navigate the session tree (`/tree`). Habitat can only go back within the same conversation ("Palaa tähän"). The maintainer (12.12.2026) asked which coherent features could be brought over; this is the first: trying another way without losing the current one.

Rounds 1 (`2026-12-12-jatka-erikseen-1`) and 2 (`2026-12-21-sivukysymys-1`) are built; `result.md` covers both. Next action: the maintainer answers when a detour becomes its own conversation (round 2, recommended direction 2 Sivukeskustelu) and whether round 1's Viestistä is built beside it.

The round's brief: one feature, "try another way": continue as a new conversation from an earlier message of mine (edit the message first), copy the conversation at its latest point (for example before switching model), how the two conversations show their relation in the rail and header, and how this relates to the existing "Palaa tähän" rewind and its file restore. Files in the workspace are shared, not copied: show how that is made clear.

## Decisions

### 2026-12-12T11:41:55Z · @jari

(via conductor) 12.12.2026: not now; round 1 (recommended direction 1 Viestistä) waits for a real need.

### 2026-12-12T20:20:17Z · @jari

(via conductor) 12.12.2026: laned. Next action: Jari chooses the direction from round 1 (recommended 1 Viestistä), then implementation.

### 2026-12-26T05:19:56Z · @conductor

Maintainer 26.12.2026: round 2 (sivukysymys-1), direction 1 Sivuvastaus is chosen: one question, one answer above the field, gone when closed. It starts from a visible 'Kysy sivussa' button above the field while the agent works and from the command '/sivu' (the conductor's proposal, which the question named as the recommendation; he did not object). It reads files and changes nothing, and the running turn is not touched. Round 1's Viestistä is not decided. Next action: implementation after v0.1.27, first finding out how a side answer is produced without a second conversation in the history.

## Comments

### 2026-12-16T10:00:42Z · @conductor

Feature comparison (December 2026): three of four comparable workspaces offer a lightweight side question next to running work, separate from a full branch. Bring this into the direction choice for this prototype as its own discussion point (maintainer 16.12.2026).

### 2026-12-21T21:22:22Z · @audit

Open choice: when does a detour deserve its own conversation? `jatka-erikseen-1` recommended Viestistä; the later 12 December decision asked for a choice, not implementation. The 16 December side question was not in that comparison.

Next round: from the same running conversation, compare a temporary side answer with starting a linked conversation. Show asking, the original continuing, reading and dismissing the answer versus returning to a saved branch. Use Viestistä as a reference, not a verdict. Keep the editable earlier message, latest-point copy and shared-file warning constant; distinguish rewind and file restore from both paths. Do not redesign the rail or imply the running session can already fork in place.

### 2026-12-22T12:44:07Z · @conductor

Jari 22.12.2026 on round sivukysymys-1: leaning to direction 1 Sivuvastaus, asked how the side question is started (own command?). Conductor proposal sent: the 'Kysy sivussa' button above the field while the agent works (as drawn) plus a '/sivu' command in the field; awaiting his answer before implementation.
