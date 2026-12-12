## Part 1

The existing right-hand split now serves the editor, HTML views, file offers,
the guide and the server browser. CodeMirror and VS Code use that same slot;
conversation links and **Avaa editorissa** open the selected file there. The
old left split is gone. The existing editor file picker stays for Part 2.

### Decisions for later review

- **One previous resident, not a tab list or a stack.** Back swaps the two
  residents. An explicit close clears the slot as before; switching back to
  the conversation on a phone only hides the slot. This lets a phone user
  open another item from the conversation without losing the Back destination.
- **Displacing the editor is not leaving its document.** The mounted editor
  keeps the live buffer; normal save-on-leave still handles file switches and
  actual CodeMirror closes. Closing the VS Code pane also preserves the frame
  until leaving the route or replacing its workspace or engine, because the
  app cannot tell whether there is an unsaved VS Code buffer. HTML views mint
  a fresh handoff on return and the server browser still gives back control
  before it can be displaced.
- **62% for the editor, the existing 50% for views.** The shared divider keeps
  room for the conversation and the editor width is remembered separately.
  The existing overlay cutoff measures the space left after the rail, not
  the window width. The existing engine choice and compact CodeMirror rule
  are independent of that cutoff.
- **The Back label names the editor, not a guessed file.** The VS Code frame
  can have several files open and does not report its active document here.

### Review and evidence

Self-review and a targeted independent review focused on buffer lifetime,
slot transitions and focus. The review caught VS Code frame lifetime on close
and an editor resident with no mounted content; both were fixed. A controlled
unit test holds a view handoff until after displacement and checks that Back
requests a fresh handoff.

The focused web suite passed (2,555 tests, plus static and type checks).
The focused browser runs passed 78 ordinary and 8 lab cases for the touched
specs and header integration, plus 39 ordinary and 2 lab neighbouring cases.
The synthetic journeys cover file links, **Avaa editorissa**, switching
files with the existing picker, both editor/view return directions and dirty
buffer retention. Additional focused coverage exercised offer and reply cards,
server browser and guide. Explain cards were checked visually in Finnish and
English at 1440 and 390 CSS pixels; paired synthetic evidence is outside git at
`/var/tmp/agent-keep/editor-right-slot/`. The desktop VS Code path used the
host-backed stand-in. Real code-server and a physical phone were not used.

### Part 2: Polku

The editor bar now shows the file's path. Press the workspace, a folder or
 the file name to browse one folder at a time; the up row returns to its
parent. **Uusi tiedosto tähän kansioon** creates and opens an empty file in
that folder. The same controls serve CodeMirror and VS Code. No file tree
occupies space alongside the document.

### Decisions for later review

- **Read the folder when it is visited.** The short-lived list uses the
  existing workspace listing and shows when it is incomplete. Unlike the
  interim tree, it does not poll while open or search previously visited
  folders. Reopening or navigating back sees native changes.
- **A name, not a second path.** The selected folder determines the destination.
  The existing authenticated file endpoint creates an empty file exclusively;
  it never overwrites an entry. A known file with the same name is opened
  normally. If the creation cannot be confirmed, the navigator does not
  retry; the next folder read shows what is on disk.
- **Close VS Code's primary sidebar once per window.** Its built-in command
  takes Explorer out of the initial layout without rewriting the person's
  preferences or disabling native controls. They can still show the sidebar
  again, for example to use Search or Source Control.
- **VS Code shows the last file opened through Habitat.** A native tab switch
  or Go to Definition does not update Polku. Making it follow those actions
  would need a new authenticated active-document signal; the bar does not
  guess the current tab by scraping the frame. CodeMirror follows its open
  document directly.

### Review

Focused self-review plus an independent finder and verifier covered browser
ordering and the new write on the existing authenticated workspace file
endpoint. No daemon read path or permission boundary changed. The review
led to clearing stale folder links, treating uncertain creation separately
from refusal, checking an occupied name before offering a normal open, and
checking that the new entry and its directory match before acknowledging a
durable create.

### Evidence

- Web static, type, unit and component checks passed (2,549 tests). The
  focused editor daemon and gateway tests and contract validation passed.
- The touched browser specs passed across the original and corrected runs:
  84 ordinary and 32 lab cases, excluding opt-in cases. The final Polku,
  slot return, folder retry and mutation, preview and Explain cases passed
  three times each (42 ordinary and 36 lab executions). Phone coverage is
  a 390-CSS-pixel Chromium viewport, not a physical phone.
- A separate run against pinned code-server 4.150.0 passed both Polku
  journeys, the native startup check (a visible editor with Explorer
  hidden), and the native Markdown resource/cache check.
- The replaced tree-filter and tree-focus assertions no longer describe the
  product. The directory tests now prove one-folder reads, retry, up, tab
  focus and seeing external file changes on a fresh visit, with dirty text
  intact. The native Explorer startup check replaces the Explorer watcher
  journey because Polku, not Explorer, now shows workspace entries by default.
- The four Polku Explain cards were checked in Finnish and English at 1440
  and 390 CSS pixels. Browsing stays usable in Explain mode; the create button
  and Enter in its form do not write. The synthetic visual evidence is outside
  git at `/var/tmp/agent-keep/editor-right-slot/polku-explain/`.
