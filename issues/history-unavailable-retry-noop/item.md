---
created: 2026-11-29
updated: 2026-11-29
type: bug
reporter: jari
status: testing
priority: high
provenance: chat
source_ref: chat:conductor-2711/history-unavailable
lane: unlaned
preparation: ready
---

# A conversation stays at 'Historiaa ei saada' and the retry button does nothing

## Description

Jari 29.11.2026, on a pilot installation (v0.1.9): one conversation shows
"Historiaa ei saada" and its history never loads; the retry button does
nothing.

Conductor's first look (read-only): the native session file is intact (691
lines, 2.2 MB, every line valid JSON, no missing parents); `agent
conversation show` reports `native_history: present`. The daemon log shows
history reads for the account completing with 200 in 250–500 ms, many of
them `client_canceled` by the browser, in bursts of several per second —
the reread pattern analysed in `conversation-switch-slow`. Hypothesis to
check: the browser cancels this conversation's read before it completes
(or a page of it fails in the client), lands in the unavailable state, and
the retry is cancelled or ignored the same way.
