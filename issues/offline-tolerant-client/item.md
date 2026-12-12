---
created: 2026-12-11
updated: 2026-12-12
type: feature
reporter: jari
status: done
priority: normal
provenance: chat
source_ref: chat:open-habitat-dev/2026-12-11/offline
preparation: pending
closed: 2026-12-12
closed_by: conductor
---

# Web client keeps working on an intermittent connection: offline outbox, cached shell, resumed stream

## Description

A customer who flies often works over in-flight Wi-Fi that comes and goes for minutes at a time. The web client should keep working through that, the way a chat app does: the person writes and sends messages while offline, they go out on their own when the connection returns, and what was already loaded stays readable.

Because the agent runs on the server, a message that gets through keeps working while the person is offline, and the result is waiting when they reconnect. That only helps if the client doesn't lose the message or the person's place when the connection drops.

What this probably covers (to be confirmed by analysis of the current client):
- an outbox: a message sent while offline is kept on the device (IndexedDB) and delivered in order, once, when the connection returns, with a visible "waiting to send" state;
- the client shell and recently opened conversations available offline (service worker / installable web app), so a reload on a bad connection doesn't leave a blank page;
- reconnect that resumes the event stream from where it was, instead of failing or reloading, over long and repeated outages and high latency.

A native app was raised as an alternative: the same web app wrapped in a native shell (Tauri, Capacitor, Electron). A wrapper does not by itself make the client work offline; the outbox and reconnect are the web client's work either way. A wrapper is worth its cost for things the browser cannot do, such as notifications (`native-app-notifications`), and can be decided separately.

## Investigation

Done; findings, recommendation, native-wrapper note and a proposed cut into issues are in [result.md](result.md). In short: stream resume and idempotent send already exist; the gaps are the outbox and the offline shell.

## Decisions

### 2026-12-11T09:55:15Z · @jari

(via conductor) Jari 11.12.2026: outbox and installable shell both accepted (@offline-outbox, then @installable-app-shell). Conversations are not cached on the device for now.

## Resolution

### 2026-12-12T09:12:01Z · @conductor

Triage 12.12.2026 (maintainer): done.
