# Investigation: links to files outside a workspace

The modal is intentional today. The agent guide describes the behavior; it does not cause it. No editor scope or guide text changed. The issue stays open for a decision on whether the file needs to be editable or just visible beside the conversation.

## Why it happens

`fileRefs.ts` parses the path and line range. An absolute path below the known home is treated like its `~/` equivalent. `fileLinkPlaces.ts` maps a rooted path to the most specific known, present workspace or worktree that contains it. `WorkspaceEditor.tsx` sends a workspace-relative link, or one mapped that way, to the selected editor. A rooted link that matches no workspace goes straight to `FileViewer`, without trying either editor. The viewer highlights the linked lines and reads as the person's Unix user; when permission is denied it shows an error without the contents.

The native VS Code extension is capable of opening an absolute file path and revealing a line without checking workspace membership. That does not make the file reachable from a conversation link: the daemon's `/api/v1/editor/open` contract takes a workspace ID and a relative path, and its resolver confines that path to the workspace before forwarding it to code-server. CodeMirror has its own workspace-confined file API, including writes. Changing either link path to open editable files outside workspaces changes a deliberate boundary, even though code-server already runs with the person's Unix permissions.

## Decision

**Recommendation: show the existing read-only viewer beside the conversation, in the editor pane, for links outside known workspaces.** This removes the modal interruption across both editor choices without making those files writable through another browser API. Keep the line selection and permission errors, and preserve any editor document already open.

If the requirement is to edit the linked file, approve a separate home-file link scope first. The narrower change is VS Code only: let the daemon accept explicit home-file links, verify that the target is a readable regular file whose resolved path stays in the person's home, and open it at the line in code-server. Keep paths outside the home and links on CodeMirror read-only; a denied read must return an error, not be retried through the editor. Editing those files in CodeMirror as well would additionally need a decision about its read and write authority; do not make the home a synthetic workspace to get it for free.

## Reproduction

Focused Chromium specs against synthetic hosts passed. `browser-editor.spec.ts` (`@file-view`) covers the home-path modal and line marker, a readable absolute path outside the home, an unreadable file and the return to a workspace-relative document. `workspace-editor.spec.ts` covers line delivery for relative and `~/` workspace links with the VS Code adapter. A temporary extension of that spec also reproduced the modal and unreadable-file refusal with VS Code selected, while leaving its open document unchanged. That check used the stand-in code-server; native extension capability was established from source, not a native run. The temporary spec changes were removed. Full web checks and Vitest passed, as did the focused Go tests for editor path confinement, the editor open route and the file viewer. The broader daemon run exceeded the shell time budget and was stopped; no Go changed.
