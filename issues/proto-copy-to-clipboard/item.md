---
created: 2026-12-12
updated: 2026-12-15
type: task
reporter: jari
status: wontfix
priority: normal
lane: proto-copy-to-clipboard
preparation: pending
closed: 2026-12-15
---

# Prototype: the agent hands the person text to copy

Jari 12.12.2026: when the agent needs the person to paste text somewhere else (a manifest, a command, a config snippet), the person has to select it from the message. Habitat needs a way for the agent to hand over text with a copy-to-clipboard button: today only a fenced code block in a reply has one. Prototype how an agent offers copyable text (a copy card the agent creates with a CLI command, like a notice or view offer; copy buttons on any quoted block; a "copy" action on agent offers), including long texts and secrets (never in conversation history).

## Decisions

### 2026-12-15T08:15:56Z · @maintainer

Refine the three directions in 2026-12-15-kopiointi-aefa8j: keep the copy icon alone without adjacent button text. Prototype only; no direction selected for implementation.

### 2026-12-15T15:26:23Z · @jari

15.12.2026 (via conductor): not needed. Replies already render fenced code and other text blocks in a viewer with a copy button; the agent hands over copyable text by putting it in such a block. Closed without implementation.
