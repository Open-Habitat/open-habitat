---
created: 2026-12-11
updated: 2026-12-11
type: feature
reporter: jari
status: done
priority: normal
lane: offline-client
lane_seq: 2
blocked_by: ['@offline-outbox']
preparation: ready
closed: 2026-12-11
---

# Installable app shell that opens without a connection

Part 2 of `offline-tolerant-client` (result.md item 4). Jari 11.12.2026 accepted it.

## Done criteria
- A web app manifest and a root service worker that precaches only hashed static build files; the shell loads network-first with the cached copy as fallback; the worker never sees `/api`, `/auth` or the event stream, and view origins and the editor are untouched.
- An offline reload shows the app with its connection banner, the outbox and drafts (last identity kept locally as "last seen", never as proof; sign-in or identity change wipes it), and recovers by itself when the network returns.
- `bundleRelease` still detects a newer bundle and the worker's update uses the existing "newer bundle" banner.
- The app can be installed from the browser (desktop and phone); browser specs with the worker enabled for the offline cases; existing specs unaffected.

## Resolution

### 2026-12-11T13:03:33Z · @issuectl

Built per the done criteria; see result.md.
