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

## Proposed contract change

The existing browser status identifies the requested window, not the conversation. The tab can infer the owner from a live tool result or opened history, but those are not available for every pending request on a cold load, particularly after the requesting turn ends. Carry an optional conversation ID on the browser host's existing live request and expose it in the browser app's status. Resolve and validate the originating conversation when the agent command is accepted; requests from outside a conversation should stay unattributed. Clear the ID with the request. This lets a fresh tab render the mark without storing a second mapping or scanning unrelated histories. Verify the requesting row (not the currently open row) after a reload and verify that the mark clears with the request.
