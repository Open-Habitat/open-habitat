---
created: 2026-12-12
updated: 2026-12-29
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

Rounds 1 (`2026-12-12-jatka-erikseen-1`) and 2 (`2026-12-21-sivukysymys-1`) are built; `result.md` covers both. Round 2's chosen direction, Sivuvastaus, is withheld from v0.2.0. Round 1's Viestistä remains undecided.

The round's brief: one feature, "try another way": continue as a new conversation from an earlier message of mine (edit the message first), copy the conversation at its latest point (for example before switching model), how the two conversations show their relation in the rail and header, and how this relates to the existing "Palaa tähän" rewind and its file restore. Files in the workspace are shared, not copied: show how that is made clear.

## Before Sivuvastaus can ship

The second review found that an isolated side run could leave the person signed out in their other conversations and schedules. The replacement addresses the blockers below. `result.md` records the synthetic proof and the remaining native Claude renewal trial.

- [x] **F1 — Persist credentials in one place.** A replacement write can leave a newly refreshed credential in the temporary side directory. Delayed copy-back can lose it on a crash or overwrite a concurrent sign-in. Verify the pinned Claude writer's behavior; do not rely on the current copy-back even if one native writer happens to follow the link.
- [x] **F2 — Agree on one lock lifetime.** Pi's synchronous credential reader can deem an in-progress asynchronous refresh lock stale before its owner renews it. Align the lock policy in the pinned runtime used by every caller.
- [x] **F3 — Let refresh persistence finish on cancellation.** Closing the card can force termination before Pi saves a rotated credential. Allow credential writes to drain and make persistence atomic at the canonical destination so a killed process cannot leave it partially written.
- [x] **F4 — Guard ignore-file reads too.** Reading `.gitignore` must obey the same file and size checks as explicit reads, including not blocking on a non-regular file.
- [x] **F5 — Keep provider configuration data-only.** Pi can execute commands while resolving credentials or provider/model headers. Side runs must use a supported non-executing path or decline such configuration.
- [x] **F6 — Apply the web-tool policy to multiplayer providers.** The multiplayer extension still declares provider-native web search. Honor the side-run policy and check the outgoing provider request.
- [x] **F7 — Bound grep memory.** Reject binary input from a small prefix and stream matches rather than allocating for a whole file before applying the output limit.

Normal conversations, schedules and side runs need to refresh, reread and save through one canonical credential store under one shared native lock. That boundary must be independent of temporary transcripts and settings. Another copy-back or cleanup patch is not sufficient. Independently review and verify the replacement before re-enabling the experiment.

## Decisions

### 2026-12-12T11:41:55Z · @jari

(via conductor) 12.12.2026: not now; round 1 (recommended direction 1 Viestistä) waits for a real need.

### 2026-12-12T20:20:17Z · @jari

(via conductor) 12.12.2026: laned. Next action: Jari chooses the direction from round 1 (recommended 1 Viestistä), then implementation.

### 2026-12-26T05:19:56Z · @conductor

Maintainer 26.12.2026: round 2 (sivukysymys-1), direction 1 Sivuvastaus is chosen: one question, one answer above the field, gone when closed. It starts from a visible 'Kysy sivussa' button above the field while the agent works and from the command '/sivu' (the conductor's proposal, which the question named as the recommendation; he did not object). It reads files and changes nothing, and the running turn is not touched. Round 1's Viestistä is not decided. Next action: implementation after v0.1.27, first finding out how a side answer is produced without a second conversation in the history.

### 2026-12-29T04:13:05Z · @jari

29.12.2026: repair the sign-in handling of Sivuvastaus and open it.

## Comments

### 2026-12-16T10:00:42Z · @conductor

Feature comparison (December 2026): three of four comparable workspaces offer a lightweight side question next to running work, separate from a full branch. Bring this into the direction choice for this prototype as its own discussion point (maintainer 16.12.2026).

### 2026-12-21T21:22:22Z · @audit

Open choice: when does a detour deserve its own conversation? `jatka-erikseen-1` recommended Viestistä; the later 12 December decision asked for a choice, not implementation. The 16 December side question was not in that comparison.

Next round: from the same running conversation, compare a temporary side answer with starting a linked conversation. Show asking, the original continuing, reading and dismissing the answer versus returning to a saved branch. Use Viestistä as a reference, not a verdict. Keep the editable earlier message, latest-point copy and shared-file warning constant; distinguish rewind and file restore from both paths. Do not redesign the rail or imply the running session can already fork in place.

### 2026-12-22T12:44:07Z · @conductor

Jari 22.12.2026 on round sivukysymys-1: leaning to direction 1 Sivuvastaus, asked how the side question is started (own command?). Conductor proposal sent: the 'Kysy sivussa' button above the field while the agent works (as drawn) plus a '/sivu' command in the field; awaiting his answer before implementation.
