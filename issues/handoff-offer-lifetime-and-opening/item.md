---
created: 2026-12-15
updated: 2026-12-15
type: bug
reporter: jari
status: testing
priority: normal
provenance: chat
preparation: ready
lane: handoff-polish
lane_seq: 1
collision: [internal/daemon/conversation_handoff_linux.go, internal/daemon/process-extension.mjs]
---

# Jatkumo: offer survives Pi stop, card and successor opening look designed

# Jatkumo: offer survives Pi stop, card and successor opening look designed

## Description

Jari tried Jatkumo (conversation handoff experiment, v0.1.19 on a pilot installation) in a real conversation on 15.12.2026 and hit several problems in one journey.

1. **The offer disappears when Pi stops, and its idempotency with it.** The agent offered a card at 14:06 (`handoff create` ok, key K). Jari came back at 14:19, about 13 minutes later, after the idle stop, and saw no card. The offer and the spent keys live only in the in-memory session (`s.handoff`, `s.handoffKeys` in `internal/daemon/conversation_handoff_linux.go`), so a restarted Pi has neither. The agent then reused key K with title `x` and preview `x` as a probe; with no memory of K this was accepted as a new offer, and the person saw a card titled "x" / "x". The next real offer in the same turn was refused with `handoff_already_offered`. Expected: an offer stays visible until the person acts on it or the agent's next offer replaces it, across Pi idle stop and restart; a key once used is never accepted with different content (`idempotency_conflict`) across restarts. Verify which events today legitimately retire an offer (new person message?) and keep that rule consistent and documented in the agent guidance.
2. **The agent cannot see whether its card is visible.** There is no `handoff list/show`, so the agent described a card that no longer existed and then probed with a real create. Add a read (e.g. `open-habitat agent handoff show --current --json`, current offer or none, and why) and mention it in `internal/daemon/handoff-context.md`; make the `handoff_already_offered` and `handoff_stale` messages say what the person currently sees.
3. **Card look.** On render, "Näytä aloitusviesti" carries a bright green focus ring although nobody focused it (focus should not be moved there, or the ring should be `:focus-visible` only). The title and preview render as two lines with no hierarchy. Compare with the selected prototype `design-system/prototypes/rounds/2026-12-14-vaihda-keskustelua-2`.
4. **Successor opening.** The new conversation shows the opening as "Laajennuksen viesti" in a monospace box, including the English model-only preamble from `process-extension.mjs` ("[Open Habitat] The person chose to open a fresh conversation…"). In the prototype the opening is a readable start message, marked as written by the previous agent. Expected: the person sees the prepared opening text (prompt) in normal message typography with a Finnish/English label such as "Edellisen keskustelun agentin aloitusviesti" and the link to the previous conversation. The preamble still reaches the model but is not shown. Also: a large empty area above the opening; the status line "Tarkistetaan, että aloitusviesti tallentui ennen edellisen keskustelun arkistointia." stays visible after the successor is already working; and a stray "═ Joni" row under "Näytä työ" (identify what it is: it may be an unrelated process/rail label leaking).

Screenshots: Jari's attachments 631b8b6c (card) and 726d8348 (successor), not in the repository.

## Comments

### 2026-12-15T15:10:38Z · @taskfleet

Synthetic regression checks cover Pi stop/restart and durable key conflicts, provider system entries before the opening, timeout and daemon restart without a second dispatch, and a manual source archive clearing the successor status. All nine targeted Chromium journeys, focused Go race tests, contract checks, web typecheck and lint passed.
