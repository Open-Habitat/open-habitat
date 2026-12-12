---
created: 2026-12-12
updated: 2026-12-12
type: bug
reporter: jari
status: fixed
priority: normal
related: ['@pi-feature-parity']
preparation: ready
provenance: chat
source_ref: chat:2026-12-12/pi-parity-picks
lane: unlaned
closed: 2026-12-12
---

# Answer a Pi extension's multiline editor request in the conversation

From `pi-feature-parity` (research.md, Extension UI): a Pi extension's `editor` request (a prefilled multiline text the person edits and returns) falls through to "unknown" in Habitat (`internal/daemon/pi_events_linux.go` switch on `q.Method`), so a workflow that asks for one cannot finish. The RPC already exists: reply with `value` or cancel by request id (`pi_rpc_linux.go:respondUI`).

Maintainer 12.12.2026: implement. Next action: a typed question in the conversation with a multiline editor, bounded prefill, title/placeholder from the request, Send and Cancel, timeouts and late replies handled like the existing select/confirm/input questions.
