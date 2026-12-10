# Model picker close-to-apply

Closing the conversation model picker or the workspace default picker applies a changed, eligible model and thinking level. Escape, outside dismissal and explicit close use the same guarded path. A failed workspace save is visible by the tile while closed and in the dialog when reopened. Pi's personal default is not changed.

## Decisions for later review

- Kept **Valitse** as an explicit close-and-apply action rather than removing it. Closing already applies the pick, but the familiar button is still a discoverable way to finish, including by keyboard.
- Kept the existing workspace save error and also show it beside the tile while the dialog is closed, rather than reopening the dialog or requiring the person to reopen it to learn that the save failed.

## Review and checks

Focused self-review covered the close paths, guard reuse, focus and error visibility. Only picker interaction changed; the existing preference write, session, wire contract and daemon behavior are unchanged.

Focused web checks passed (2,485 tests). Both changed Playwright specs passed three focused runs with two ordinary workers and one lab worker, including axe checks, Escape, outside click, trigger close, workspace persistence and workspace save failure. Twelve additional focused browser regression cases that drive the existing explicit model choice also passed.
