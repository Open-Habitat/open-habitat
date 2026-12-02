# Result

A file link written as `~/src/<workspace>/path:12` (or `:12-14`, `#L12`), or as
an absolute path inside a workspace, opens in the editor like a
workspace-relative one, with its line range. The browser places the path in one
of the person's present workspaces or worktree places from the snapshot it
already holds and opens it through the existing workspace-scoped routes
(`workspace_id` + relative path), so the daemon resolves it inside that
workspace exactly as before. In the browser editor the other workspace's files
show with a quiet line naming it; a link of the conversation's own workspace,
closing the editor or going to another workspace's conversation brings the
conversation's files back. In VS Code the same window opens the file.

Any other file the person's Unix user may read opens too, read-only (Jari
2.12.2026): a link to `~/attachments/report.txt:3`, `/etc/app.conf` or another
absolute path in none of the workspaces opens a viewer with its path, the
linked lines marked and scrolled to, and the text or image. It reads through a
new daemon route, `GET /api/v1/files/view|image?path=<absolute or ~/ path>`
(`internal/daemon/file_view_linux.go`, contract
`contracts/v1/file-view.schema.json`), which opens the path as the person
under the kernel's permission check; the gateway only checks the session and
the request's shape and relays it. A file the person may not read, a missing
file, a folder or a file that is no text or image says so in the viewer
without any content. Absolute paths anywhere in a reply now become links.
The agent guide's "Editor and shell" paragraph teaches both forms.

Specs: `browser-editor.spec.ts` `@cross-workspace-link @file-view`
(cross-workspace link opens with its line range; `~/attachments/...` and a
file outside the home open in the read-only viewer with the linked line marked;
a mode-0 file says it cannot be read and shows nothing of it);
`workspace-editor.spec.ts` file-link case for VS Code. Daemon tests
`TestFileView*` (regular file by absolute and `~/` path, a world-readable file
outside the home, unreadable file, unreadable directory, symlink to an
unreadable target, readable symlink, FIFO, directory, `/dev/null`, `/proc`,
`/sys`, oversized file, image and text routes, malformed paths, untrusted
peer); gateway `TestFileViewRelayIsSessionBoundAndShaped`. Unit tests in
`FileViewer.test.tsx`, `fileLinkPlaces.test.ts`, `fileRefs.test.ts` and
`MarkdownRenderer.test.tsx`.

File names with spaces and letters of any script link too
(`docs/Kokous muistio.md:12`, `~/src/web/Pöytäkirja.md`), in backticks, in
prose (no spaces there) and as Markdown destinations, where `%20`,
percent-encoded letters and `<…>` destinations are decoded to the name. The
daemon's editor path check already accepted such names, so only the browser's
matcher changed. Unit tests in `fileRefs.test.ts`, `MarkdownRenderer.test.tsx`
and `fileLinkPlaces.test.ts`; `browser-editor.spec.ts` `@file-link-names` opens
one such file in the conversation's workspace and one in another.

## Decisions for later review

- **The boundary is the kernel's permission check under the person's UID.**
  The daemon opens the path itself (`openat2` from the filesystem root), so
  whatever their shell could read, the viewer shows, including world-readable
  files of other accounts and system files; nothing else. The daemon unit has
  the person's own groups, `ProtectSystem=full` (read-only, still readable)
  and a private `/tmp` and `/var/tmp`, so a link to `/tmp/x` reads the daemon's
  `/tmp`, not the terminal's; the agent guide says so.
- **Size caps: text 1 MiB, images 32 MiB**, the editor's own limits, checked
  against the file's size before reading and again while reading. Text must be
  UTF-8 without NUL (the editor's rule); unlike the editor, the viewer shows
  any newline convention (CRLF and lone CR as LF) and drops a BOM, because
  nothing is saved. Images are the editor's raster formats by signature;
  SVG and other files show as text when they are text.
- **Only regular files, never opened unless they are.** An `O_PATH` lookup
  pins the inode without opening content; only a regular file is then
  reopened for reading through `/proc/self/fd/<n>`, where the kernel checks
  read permission on that same inode. So FIFOs, sockets, devices and
  directories are refused (415) without ever being opened, and no open can
  block or trigger a device's side effects.
- **Refused pseudo-filesystems** (by `statfs` type): proc, sysfs, debugfs,
  tracefs, securityfs, selinuxfs, smackfs, apparmorfs, cgroup and cgroup2,
  bpf, efivarfs, pstore, devpts, binfmt_misc, resctrl, openprom, xenfs, nsfs,
  pidfs, anon-inode, sockfs, pipefs, binderfs, usbdevfs, devmem, secretmem,
  hugetlbfs, configfs, fusectl, mqueue, nfsd and rpc_pipefs. Alternative: an allowlist of disk and
  network filesystems; rejected because an unlisted real filesystem would
  silently refuse ordinary files. FUSE and network filesystems (cloud mounts)
  are allowed: a lookup or read there can stall on the remote side and cannot
  be cancelled, so the route has its own pool of two concurrent reads,
  separate from the editor's; a stalled read keeps its slot until the kernel
  returns while the request answers `file_busy` within five seconds. Two
  stalled reads leave the viewer busy until the mount recovers; refusing such
  mounts would contradict "whatever the shell can read".
- **Symlinks are followed** as any program the person runs would follow them,
  each step under the same permission checks, so a link to an unreadable
  target says it cannot be read. `/proc` magic links are not followed
  (`RESOLVE_NO_MAGICLINKS`). The reply names the path as linked, not the
  target.
- **Paths are written out**: absolute or `~/`, no empty, `.` or `..`
  component, no control character, no trailing slash, at most 4096 bytes.
  `~user/` is not expanded. A link to a folder outside the workspaces shows
  "cannot be shown"; there is no directory listing.
- **Absolute paths anywhere link**, in backticks, prose and Markdown
  destinations, when they read as a file (an extension, optionally a line).
  Only a Markdown destination below the home may lack an extension
  (a profile link targeting `~/.profile`); an absolute one without an extension stays the
  app's own address (a help link targeting `/help` keeps navigating), so `/etc/hosts`
  cannot be linked. Alternative: link every rooted destination; rejected
  because same-origin app links in replies are kept on purpose.
  So an absolute URL path in prose such as `/docs/index.html` also links and
  opens the viewer (which says the file is missing); a Markdown link to such
  a same-origin path no longer navigates. Rejected alternative: link only the
  home's paths; the decision is that any readable file can be linked.
- **The viewer is a dialog over the conversation**, not the editor pane, so it
  works the same beside VS Code, the browser editor and on a phone, and never
  replaces or saves an open document. It also works where no editor is
  offered (VS Code chosen but not running, no editor origin): home and
  absolute links stay links and open read-only, while workspace-relative
  links stay plain code there. The text is rendered as a few text nodes
  without wrapping (long lines scroll sideways) so a 1 MiB file of short
  lines stays responsive; the linked lines are one marked span.
- **Error codes**: 403 `file_not_readable` (EACCES/EPERM anywhere on the
  path), 404 `file_missing`, 415 `file_unsupported`, 413 `file_too_large`.
  The viewer tells "may not read" apart from "not found"; both are true for
  the person's own shell too, so this reveals nothing the person's account
  could not learn.
- **Taskfleet-owned worktrees are not in the snapshot**, so links into them
  open read-only in the viewer like any path outside the workspaces.
- **A link to a workspace root (`~/src/web/`) does not open the workspace**;
  it reaches the viewer, which says a folder cannot be shown.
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
