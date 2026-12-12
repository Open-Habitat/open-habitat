A conversation folder link opens Polku in the editor slot. With no file open,
the linked folder stays in the bar after dismissing the list. An already open
file keeps its own path and buffer. The list reads the workspace directory
itself, not Git's view of it, so ignored directories work. Failed folder reads
show a message and a retry instead of an empty picker.

## Decisions for later review

- **Browse before starting VS Code.** Polku needs no editor process to list a
  folder. Starting one when the person only wants to look would make the list
  wait for unrelated work; picking a file uses the usual editor open path.
- **Keep the trailing slash as the folder signal.** Both backticks and Markdown
  links already recognise this form. Guessing from bare names would turn prose
  or relative web links into file lookups.
- **Show names only outside a workspace.** The existing read-only viewer lists
  one level; unlike Polku it does not offer navigation, editing or creation.
  The list uses the existing authenticated gateway and mapped Unix daemon, and
  the kernel decides whether the folder can be read. The daemon never opens
  the children to produce the list. A large or partially displayable folder
  is marked incomplete rather than scanned recursively.

## Review and verification

Focused self-review and an independent finder and verifier checked the new
read path and editor ordering. Neither reviewer found a permission or request
framing defect. The review found two problems in the first version: failed
VS Code startup stranded a queued file on Retry, and switching to CodeMirror
lost the folder destination. Both were fixed and covered by browser tests.
A controlled unit case also holds a file read while a later folder link wins
without saving the existing buffer.

Both touched Chromium specs passed (50 tests, two native code-server opt-ins
skipped), including five folder journeys that each passed twice more. Coverage
includes Markdown and backticked links, a nested Git-ignored folder, missing
folders, phone width, denied outside-workspace reads, and existing buffer
retention. The phone evidence uses a 390-CSS-pixel viewport, not a physical
phone; VS Code uses the host-backed stand-in. No live installation was changed.

Web static and type checks and all 2,568 unit/component tests passed. The
contract checks, the gateway package and the focused daemon file-view and
editor-file tests also passed. The broader daemon run was stopped; its two
observed credential test failures also reproduced on unmodified main and are
tracked separately as @immoderately-grateful-silver.

The outside-folder viewer and its Explain card were checked in Finnish and
English at 1440 and 390 CSS pixels; the viewer passed axe in all four cases.
Paired synthetic screenshots and HTML are at
`/var/tmp/agent-keep/pretty-wiggly-afternoon/`.
