---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
source_ref: taskfleet:01mavbrh4c6n1mqpk16efsg97b/browser-request-mark-reload
originating_run: 01mavbrh4c6n1mqpk16efsg97b
originating_run_kind: spinoff
---

# Reloading loses the conversation mark for a pending browser request

## Description

The sidebar's browser mark disappears when Habitat reloads during an agent's pending browser request. *Oma selain* still shows that the browser is waiting, but the sidebar no longer tells you which conversation asked. Someone resuming work after a reload may have to look through their conversations to find the request.

Reproduced on `v0.2.0` with `new-shell` enabled, using the synthetic host. Start the server browser, send a turn that uses it, and let the agent request control. Check that the requesting conversation's sidebar row shows the `ask` mark. While the request is still open, navigate to the project using a full-document load (the same state loss as a reload) and start another conversation. The first conversation's mark does not return. The same browser spec reaches the same failing assertion on the shell-graduation branch. In-app navigation without the reload is a separate case.
