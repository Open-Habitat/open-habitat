---
created: 2026-11-29
updated: 2026-11-29
type: improvement
status: testing
priority: normal
provenance: ai-review
source_ref: taskfleet:01m8jvseqzq3es3xxynkav1nw4/review-finding:sha1:3a690b3cafb268b742bf77f1ab2da8dd3e5d01b1
review_source: ai-review
originating_run: 01m8jvseqzq3es3xxynkav1nw4
originating_run_kind: spinoff
labels:
- ai-review-model:claude-fable-5-2
assessment_classification: CONFIRMED
assessment_outcome: DISCUSS
review_confidence: MED
review_severity: should-fix
review_target: 94833ccfb..9bca19352
lane: unlaned
preparation: ready
---

# Taskfleet worker Pi runs guarded Microsoft calls (sends, deletes, sharing) without the permission question

## Description

# Taskfleet worker Pi runs guarded Microsoft calls without the permission question

## Problem

Habitat's Microsoft permission hook (`internal/daemon/microsoft-permission.mjs`)
asks the person in the browser before a Microsoft call that sends mail, sends a
Teams message, deletes, or shares. The daemon installs it only for browser
conversations (`internal/daemon/microsoft_permission_linux.go`, loaded through
the conversation's Pi arguments).

A Taskfleet worker's Pi is started by `runtime/core/agent-bin/pi`, whose
extension loop loads only the Taskfleet, web-search, page-reader and Claude
bridge extensions. The worker still reads the person's
`~/.pi/agent/mcp.json`, so it gets the `ms-*` area entries and their relay to
the person's Microsoft process. The mux checks area membership and what the
native server offers, nothing else, so `send-mail`, `send-draft-message`,
`reply-*`, `forward-*`, `delete-*`, `share-drive-item`,
`create-drive-item-share-link`, and since the Teams messages change
`send-chat-message`, `send-channel-message` and `reply-to-channel-message`,
run in a worker without the question.

## When it happens

A browser-conversation agent hands a Microsoft task ("reply to Maija in
Teams", "send the offer by mail") to a Taskfleet worker on an account whose
level allows sending (Täysi). The worker sends at once.

## Impact

The level stays the boundary (a read-level grant still cannot send), and the
hook is documented as guarding against mistakes rather than against the
person. But the person's "every send asks" expectation does not hold on this
path, and agents are told to delegate through Taskfleet.

## Evidence

- `runtime/core/agent-bin/pi`: `for extension in "$runtime/taskfleet/extension.mjs" "$runtime/web-search/extension.mjs" "$runtime/page-reader/extension.mjs" "$runtime/node_modules/pi-claude-bridge/src/index.ts"`.
- `internal/daemon/microsoft_permission_linux.go`: "Pi sessions the person starts themselves load neither".
- Found in an AI review of the Teams messages change; the gap predates it
  (mail sends behave the same).

## Direction (a product decision first)

Either workers count as sessions the person started (document it), or the
worker launcher loads the hook too, which then blocks guarded calls with its
`noApiReason` because no browser can answer (the hook file would have to ship
in the runtime payload).

## Decisions

### 2026-11-29T19:21:54Z · @jari

(via conductor) Jari 29.11.2026: a call that needs the person's approval must not succeed in a worker. Fix: guarded Microsoft calls fail closed in Taskfleet workers with an error telling the agent the person must approve it in a conversation.
