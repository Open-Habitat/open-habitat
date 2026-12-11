---
created: 2026-12-11
updated: 2026-12-11
type: feature
reporter: jari
status: done
priority: normal
lane: offline-client
lane_seq: 1
preparation: ready
closed: 2026-12-11
---

# Offline outbox: messages written without a connection send themselves when it returns

Part 1 of `offline-tolerant-client` (investigation and cut in `issues/offline-tolerant-client/result.md`, items 1–3). Jari 11.12.2026 accepted it.

## Done criteria
- A plain message sent while the connection banner is up, or after a transport failure, is kept in local storage per web identity, shown in order as "odottaa lähetystä" (distinct from the host's held state), and sent in order with its own `command_id` once the connection returns, appearing as sent exactly once; reply-to is preserved; the person can edit or cancel a queued message before it is sent.
- A direct send that fails while the stream is up is retried with backoff under its own ID and ends in "sent" or a stable, worded state (result.md item 3).
- The stale "not sent" warning clears once the connection and status are current again, and says plainly that the message was not sent (item 2).
- Sign-in or identity change wipes the queue; a second tab is safe through the daemon's duplicate answer.
- Attachments, bash commands, answers to questions and Stop are not queued in this part.
- `web/AGENTS.md` updated where it says session storage keeps outstanding command markers. Browser specs for offline send, reconnect drain, edit/cancel, two tabs; full web unit suite green. No daemon change unless the investigation's assumption proves wrong (then say why).

## Resolution

### 2026-12-11T12:33:12Z · @issuectl

Built per the done criteria; see result.md.
