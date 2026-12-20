# Investigation: links to files outside a workspace

The modal was intentional. The agent guide described the read-only behavior; it did not cause it. The decision was to change where those files open, not to make them editable.

## Why it happened

`fileRefs.ts` parses the path and line range. An absolute path below the known home is treated like its `~/` equivalent. `fileLinkPlaces.ts` maps a rooted path to the most specific known, present workspace or worktree that contains it. `WorkspaceEditor.tsx` sends a workspace-relative link, or one mapped that way, to the selected editor. A rooted link that matched no workspace went straight to `FileViewer`, without trying either editor. The viewer highlights the linked lines and reads as the person's Unix user; when permission is denied it shows an error without the contents.

The native VS Code extension is capable of opening an absolute file path and revealing a line without checking workspace membership. That does not make the file reachable from a conversation link: the daemon's `/api/v1/editor/open` contract takes a workspace ID and a relative path, and its resolver confines that path to the workspace before forwarding it to code-server. CodeMirror has its own workspace-confined file API, including writes. Changing either link path to open editable files outside workspaces changes a deliberate boundary, even though code-server already runs with the person's Unix permissions.

## Decision

**Recommendation: show the existing read-only viewer beside the conversation, in the editor pane, for links outside known workspaces.** This removes the modal interruption across both editor choices without making those files writable through another browser API. Keep the line selection and permission errors, and preserve any editor document already open.

If the requirement is to edit the linked file, approve a separate home-file link scope first. The narrower change is VS Code only: let the daemon accept explicit home-file links, verify that the target is a readable regular file whose resolved path stays in the person's home, and open it at the line in code-server. Keep paths outside the home and links on CodeMirror read-only; a denied read must return an error, not be retried through the editor. Editing those files in CodeMirror as well would additionally need a decision about its read and write authority; do not make the home a synthetic workspace to get it for free.

## Original reproduction

Chromium with synthetic hosts reproduced the modal, line marker, readable absolute path outside the home and unreadable-file refusal. The VS Code reproduction used the stand-in code-server; native extension capability was established from source. Focused Go tests for editor path confinement, the editor open route and the file viewer passed during investigation. The broader daemon run was stopped at the shell time limit.

## Implementation

`WorkspaceEditor` now shows `FileViewer` in the same slot as either editor. Opening the viewer does not start a cold editor. An open editor stays mounted, and **Back to the editor** reveals it without reopening the document. At phone widths the pane covers the conversation, and its normal close control returns to it. The read-only viewer still uses the same file APIs; no daemon, write path or contract changed. The agent guide still correctly describes other files as opening in a read-only viewer.

## Verification

- `scripts/test-focused.sh --area web` passed static checks and all 2,715 Vitest tests (312 suites), including the editor host, the file viewer, path placement and link parsing.
- Both Chromium specs passed `@file-view` with two workers, request jitter and three repetitions (9/9). CodeMirror covers the marked home link, readable absolute path outside home, permission denial without file contents, and switching back to workspace files. The VS Code fixture covers a cold open without a frame, no modal, and returning to the same frame and its unsaved text. The 390 px case checks that the pane covers the conversation and that Close returns to it. The desktop viewer also passed its scoped axe check.
- The full `workspace-editor.spec.ts` run passed 16 tests with two workers; the three native code-server cases were skipped as expected.
- These runs use synthetic homes and the VS Code stand-in, not native code-server or a live installation. The Explain cards were checked through the catalogs and matched to the panel and Back control in source; their rendered touch and desktop cards were not visually inspected. No clean-gate receipt was produced.

**Live trial for the conductor:** In both editor choices, open a workspace document, click a `~/…:line` link outside all workspaces, check the highlight in the editor pane, then use Back to verify the original document is still there.
