---
created: 2026-12-13
updated: 2026-12-13
type: bug
reporter: conductor
status: fixed
priority: high
provenance: chat
source_ref: chat:2026-12-13/phone-workspaces
closed: 2026-12-13
commits:
- hash: 721b1e996
  summary: Keep tool and shell delta frames within the snapshot event contract
---

# Phone cannot open a pilot installation: workspaces cannot be read

## Description

The maintainer, on a phone, cannot use a pilot installation (v0.1.16) this morning: the app shows that workspaces cannot be read (likely the rail's "Työtiloja ei voitu näyttää", listState error/unknown). The same account works on the desktop at the same time. Daemon log for the account: /api/v1/snapshot answers 200 in about 2.1–2.8 s (phases: taskfleet ~500 ms, git 330–1000 ms, processes ~200 ms) and every request is logged slow; several snapshot requests end client_canceled after about 2.1 s. No 4xx/5xx in the daemon log. Investigate why the phone client gets no workspace list: a client-side timeout or abort around snapshot, a reconnect loop, the service worker/cached bundle, or the gateway path.

## Acceptance Criteria

- [x] Reproduce the reported landing error in a phone-sized lab with the prior snapshot producer.
- [x] Keep tool-call and shell-output fragments within the event contract without dropping or reordering text.
- [x] Verify that the fresh phone-sized page opens its workspace list while the synthetic tool call is still running.

## Resolution

### 2026-12-13T08:06:29Z · @issuectl

The phone-sized lab reproduces the reported landing error using the prior daemon, and the same scenario passes after the snapshot live-tail fix. The original pilot body was not captured; a physical-phone check follows deployment.
