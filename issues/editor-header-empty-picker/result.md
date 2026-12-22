# Polku opens on a blank browser-editor launch

Open the editor from the conversation header. If no editor is already open,
CodeMirror shows the workspace files without choosing a file. Press Esc or
**Tiedostot / Files** to dismiss the picker, and use that control to reopen it.
A failed listing can be retried there. The header tooltip is **Avaa editori /
Open editor**; the keyboard shortcut is unchanged.

The host-backed Chromium checks at 1440 and 390 CSS pixels exercise the blank
launch, retry, dismissal, file choice and unsaved edits. At 390 px they also
return to the hidden editor from the conversation header without opening the
picker again or losing the buffer. This is synthetic evidence, not a check on
a pilot installation.

The [design round](../../design-system/prototypes/rounds/2026-12-14-tyhja-editori/NOTES.md)
compared Polku, Kansiot and Haku. Only Polku was implemented. A blank VS Code
pane is out of scope and unchanged.
