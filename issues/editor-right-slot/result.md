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

### Part 2: Polku

Replace the picker within the slot; do not build another split. CodeMirror
already uses the workspace file listing to navigate folders. Verify new-file
creation semantics and hiding the native VS Code Explorer against a real frame
before relying on either in the shared path bar.
