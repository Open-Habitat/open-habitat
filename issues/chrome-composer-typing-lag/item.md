---
created: 2026-12-14
updated: 2026-12-14
type: bug
status: open
priority: normal
provenance: chat
source_ref: chat:composer-typing-bursts
lane: composer-latency
lane_seq: 1
preparation: ready
---

# Chrome: text appears in bursts after a two to three second delay while typing

## Description

A browser user reports ordinary typing into an already open conversation composer appears in bursts two to three seconds late in Chrome. Not yet reproduced. Distinguish sustained input latency from switching conversations, a dead field after idle, and network send latency. Check short and tool-heavy writable conversations, streaming and idle, and what is attributable to browser main-thread work.

## Decisions

### 2026-12-14T14:06:09Z · @maintainer

Reproduction and diagnosis first. Do not assume a cause or claim a production fix without evidence.
