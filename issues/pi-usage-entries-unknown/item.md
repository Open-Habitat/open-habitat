---
created: 2026-12-20
updated: 2026-12-20
type: bug
reporter: jari
status: testing
priority: normal
preparation: ready
lane: pi-usage-entries-unknown
---

# Pi cache-warming usage entries show as unknown events

## Description

Observed by the maintainer on a pilot installation (20.12.2026, v0.1.21): after a finished reply, the conversation shows two cards "Tuntematon tapahtuma · Sisältöä ei tueta · tuntematon / Agentin tapahtuma / Kopioi tiedot".

Cause (verified from the session file): the pinned Pi (1.9.0) has prompt cache warming. While a conversation on an Anthropic model sits idle, Pi may send one-token refresh requests when it expects them to pay off (at most 30 minutes idle) and appends each as a top-level session entry `{"type":"usage","kind":"cache_warm",...}`. Habitat's history does not know the `usage` entry type and renders each one as an unknown event. Pi's own interactive mode treats these entries as non-display.

Expected: `usage` entries never appear as unknown events in the timeline. They are not conversation content.

## Acceptance Criteria

- [x] History and live stream skip `usage` entries (all kinds) without breaking parent chains, unread counts, the "answer ready" state or snapshot cursors.
- [x] Regression test with a session containing `cache_warm` usage entries after a final reply.
- [x] Decisions for later review: whether their cost should count in Habitat's usage figures, and whether browser conversations should keep Pi's default cache warming.
