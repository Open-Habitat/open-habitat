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

File names with spaces and letters of any script link too
(`docs/Kokous muistio.md:12`, `~/src/web/Pöytäkirja.md`), in backticks, in
prose (no spaces there) and as Markdown destinations, where `%20`,
percent-encoded letters and `<…>` destinations are decoded to the name. The
daemon's editor path check already accepted such names, so only the browser's
matcher changed. Unit tests in `fileRefs.test.ts`, `MarkdownRenderer.test.tsx`
and `fileLinkPlaces.test.ts`; `browser-editor.spec.ts` `@file-link-names` opens
one such file in the conversation's workspace and one in another.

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
- **Which backtick span with a space is one path.** It links only when the
  whole span is the path, it starts as a path (no space before its first
  slash, or a leading `./` or `~/`), no word followed by a space is a file
  name of its own (`src/a.ts and src/b.ts`, `scripts/build.sh --out a.txt`)
  and no word is an option (`-o`, `--out`). So `git add src/main.ts`,
  `cat notes.md` and a sentence stay code, and a top-level name with a space
  needs `./Kokous muistio.md`; the agent guide says so. Alternative: link any
  span that has a slash or ends in an extension. Rejected because commands
  with a path argument are far more common in replies than such names. What
  still links wrongly: a span like `src/components and src/app/` or
  `./bin/tool build main.go` reads as one name and the editor reports it
  missing. A Markdown destination is always one name, so there a space may
  be anywhere.
- **Characters in a name: letters, digits and combining marks of any script,
  `_.@+-`, and single spaces between words.** Parentheses, commas, `&`, `'`
  and `%` stay out (`Kopio (1).pdf` does not link), because they are also what
  ends a path in prose. The extension stays ASCII.
- **A Markdown destination is percent-decoded once before it is read**, so a
  file whose real name contains a literal `%20` cannot be linked that way.
