---
created: 2026-12-16
updated: 2026-12-16
type: bug
reporter: jari
status: testing
priority: normal
provenance: chat
preparation: ready
lane: context-window-0120
lane_seq: 1
---

# Context meter says the model's window is unknown again on 0.1.20

# Context meter says the model's window is unknown again on 0.1.20

## Description

Jari 16.12.2026, after the v0.1.20 upgrade on the maintainer's pilot: the conversation header's context meter shows tokens with "Mallin kontekstin kokoa ei tiedetä" instead of a percentage. The same symptom on 0.1.17 (`context-ring-known-window-fallback`, fixed 13.12.) came with New Conversation being unable to start, because a new field in the browser model catalog made it unusable. On the pilot the daemon's own catalog (`open-habitat agent model list --json`) is `native_cached` with 41 models and windows for every claude-bridge and openai-codex model (for example claude-opus-5-5 1000000, gpt-6.3-astra 272000), so the daemon has the data; the browser path is where it is lost.

Expected: known windows show percentages after reload and conversation switch, and New Conversation starts with a catalog model. Find the actual cause on the 0.1.20 tree (a field or shape the browser catalog parser now rejects, a provider/model matching change, or a regression from today's panel, handoff or typing changes) and fix it, with a regression that would have failed on 0.1.20.
