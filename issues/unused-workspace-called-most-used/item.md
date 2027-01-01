---
created: 2027-01-01
updated: 2027-01-01
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Read in the code while prototyping
source_ref: taskfleet:01mb9f35wfqt3qpt794121cqqc/unused-workspace-called-most-used
originating_run: 01mb9f35wfqt3qpt794121cqqc
originating_run_kind: spinoff
---

# A workspace nobody has used is called the most used one in a new conversation

## Description

Opening a new conversation from a workspace's plus on the Workspaces page can say *Käytät tätä eniten* ("You use this most") above the field, although that workspace has never been used.

Found by reading the code; not yet reproduced in a running installation. In `web/src/app/App.tsx`, `openNewConversation(workspaceId)` takes the reason from `resolvePlace(...)` when the named workspace is not the open one. `resolvePlace` returns the reason for the workspace it would itself suggest, and the result is then shown for the named one. Without a saved list that reason is `usual`.

To check: an account with two workspaces, `alpha` with conversations and `beta` with none, and no saved list of buttons. Open the Workspaces page and press the plus on `beta`. Expected: no claim about use. By the code: *Käytät tätä eniten*. With a saved list the line says the default, or nothing, by the same route.
