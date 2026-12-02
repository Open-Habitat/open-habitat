# Result

A file link written as `~/src/<workspace>/path:12` (or `:12-14`, `#L12`), or as
an absolute path inside the person's home, opens in the editor like a
workspace-relative one, with its line range. The browser places the path in one
of the person's present workspaces or worktree places from the snapshot it
already holds and opens it through the existing workspace-scoped routes
(`workspace_id` + relative path), so the daemon resolves it inside that
workspace exactly as before; no gateway or daemon authorization changed. In the
browser editor the other workspace's files show with a quiet line naming it; a
link of the conversation's own workspace, closing the editor or going to another
workspace's conversation brings the conversation's files back. In VS Code the
same window opens the file. A home path in no workspace says beside the link
that it cannot open here, and no editor starts for it. The agent guide's
"Editor and shell" paragraph teaches the form.

Specs: `browser-editor.spec.ts` `@cross-workspace-link` (cross-workspace link
opens with its line range; refused `~/attachments/...` path);
`workspace-editor.spec.ts` file-link case extended for VS Code. Unit tests in
`fileLinkPlaces.test.ts` and `MarkdownRenderer.test.tsx`.

## Decisions for later review

- **Paths outside `~/src` workspaces (e.g. `~/attachments`, `~/cloud`) do not
  open.** They render as links and say "cannot open here". Alternative: a
  home-wide read route in the daemon. Rejected for now: every editor route is
  workspace-scoped, and serving arbitrary home files would be a new daemon
  surface (an architecture question for the maintainer), not part of this
  change.
- **Absolute paths outside the person's home stay plain text** (another
  person's home, `/etc/...`), so no link ever names them. The home is derived
  from a checkout path `<home>/src/<name>` in the snapshot; without one, only
  `~/src/<name>/…` links resolve (by workspace name).
- **Taskfleet-owned worktrees are not in the snapshot, so links into them are
  refused** like any path outside the workspaces.
- **Refusal is shown inline beside the link** rather than in the editor pane,
  so a refused link never starts VS Code just to decline.
- **A link to a workspace root (`~/src/web/`) is refused**; opening a whole
  workspace from a link was not asked for.
