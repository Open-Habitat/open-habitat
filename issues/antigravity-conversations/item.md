---
created: 2026-12-18
updated: 2026-12-21
type: feature
reporter: conductor
status: testing
preparation: ready
priority: normal
related: ['@antigravity-acp-fit', '@google-ai-subscription']
lane: harness-adapters
---

# Antigravity conversations: Google's own agent as an experimental conversation runtime

## Description

Jari (18.12.2026) wants support for Google's own agent harness quickly, as an experimental feature. Basis: `@antigravity-acp-fit` (`research.md`, `result.md`): run the unmodified `agy acp` as a second native conversation runtime owned by the person's daemon, not as a Pi model provider; Pi stays the default.

## First slice (approved next action)

Owner-only, off by default behind its own Settings › Experimental features card. A person who has turned it on can start a conversation whose runtime is Antigravity (chosen where the model is chosen for a new conversation). In that conversation: streamed replies, thinking when emitted, tool cards from ACP tool calls, approvals as once/deny bound to owner, session and request, cancel, model and thinking choice from the session's own config options, and history after reload or restart from native `session/load` (no second transcript store). One supervised `agy acp` child per active conversation under the person's own Unix user, launched from an absolute binary path in the conversation's workspace, with a sanitized environment.

Habitat never handles Google credentials: the person signs in with `agy` itself. When `agy` is missing or signed out, the conversation says so with the exact next step instead of failing silently.

Off in this slice (refused or hidden in Antigravity conversations): other participants, Taskfleet workers, recap, rewind, Jatkumo, Habitat agent CLI commands and messages, scheduled runs, attachments other than images and text files. These are later decisions, not omissions to fix silently.

Terms: personal sign-in on a shared server is not cleared for general use (see research). The experiment is for the person's own account on their own installation; do not enable it for pilots or document it as a supported subscription route.

