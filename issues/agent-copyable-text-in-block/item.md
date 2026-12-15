---
created: 2026-12-15
updated: 2026-12-15
type: improvement
reporter: jari
status: testing
priority: normal
provenance: chat
preparation: ready
lane: unlaned
collision: [internal/daemon/host-context.md]
---

# Agent guidance: hand copyable text in a fenced block

# Agent guidance: hand copyable text in a fenced block

## Description

Jari 15.12.2026: replies render fenced code and other text blocks with a copy button, so a fenced block is the way to hand the person text to paste elsewhere (a command, a config snippet, a manifest, a one-line opening). The personal agent does not know this today and sometimes quotes such text inline or in a blockquote, which has no copy button. Add one short instruction to the agent's host guidance (`internal/daemon/host-context.md`, section on showing and handing over work): when the person is expected to copy text, put exactly that text alone in a fenced block, one block per thing to copy, and not secrets (those go to settings through the secret-file commands).
