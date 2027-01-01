# Result

Prototype round `design-system/prototypes/rounds/2027-01-01-terminal-clone-1`: three places where a person meets a repository they have just cloned, in the production shell with production components. The decision is the maintainer's; no product code is written.

1. **Keskustelu**: a row of its own under the workspace buttons of a new conversation.
2. **Pääte**: one line above the terminal when the clone ends.
3. **Sivupalkki**: a row in the sidebar until the first conversation there.

Recommendation: **Sivupalkki**. The repository was looked for there, and the row turns into the conversation when one starts, which also shows what the sidebar lists. Its cost is that the sidebar holds something other than conversations for a while. `NOTES.md` has the costs, the rule for when the mark goes away and the implementation list.

The present product does not answer the question. By the code, a new conversation names an unused repository only when there are at most five workspaces and no saved list. The daemon does not watch `~/src`, so an open page learns of a clone only when something else makes it read the workspaces again. Every direction needs that repaired first. This was read in the code, not measured in a running host.

## Evidence

`build-round.mjs` and `check-round.mjs` pass. The round's own `check-view.mjs` opens the page in a sandboxed frame with Habitat's content policy, in light and dark at 390, 760, 900, 1280 and 1920 px: every moment in every direction, the way from the mark to a sent first message by keys, several clones, a typed and a played clone, and every visible control at 900 and 390 px. No console error, no request, no horizontal overflow. Checked in Chromium; not on a physical phone.

Filed on the way: `unused-workspace-called-most-used`.

## Changelog

None; a prototype only.
