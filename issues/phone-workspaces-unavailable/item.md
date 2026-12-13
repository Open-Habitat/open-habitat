---
created: 2026-12-13
updated: 2026-12-13
type: bug
reporter: conductor
status: untriaged
priority: high
provenance: chat
source_ref: chat:2026-12-13/phone-workspaces
---

# Phone cannot open a pilot installation: workspaces cannot be read

## Description

The maintainer, on a phone, cannot use a pilot installation (v0.1.16) this morning: the app shows that workspaces cannot be read (likely the rail's "Työtiloja ei voitu näyttää", listState error/unknown). The same account works on the desktop at the same time. Daemon log for the account: /api/v1/snapshot answers 200 in about 2.1–2.8 s (phases: taskfleet ~500 ms, git 330–1000 ms, processes ~200 ms) and every request is logged slow; several snapshot requests end client_canceled after about 2.1 s. No 4xx/5xx in the daemon log. Investigate why the phone client gets no workspace list: a client-side timeout or abort around snapshot, a reconnect loop, the service worker/cached bundle, or the gateway path.
