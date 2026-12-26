---
created: 2026-12-26
updated: 2026-12-26
type: feature
reporter: jari
status: testing
priority: normal
related: ['@server-browser-hard-to-find', '@first-conversation-hard-to-find']
preparation: ready
lane: unlaned
lane_seq: 30
---

# The page of workspaces: what waits, the workspaces and one archive

Every choice of the maintainer about the shell is made (@server-browser-hard-to-find, @first-conversation-hard-to-find). The places live in a light strip at the sidebar's edge (*Kevyt*), and its first place, *Työtilat*, opens a page: what waits for the person across all workspaces, the workspaces, and under them one archive for all of them (*Alla*, round 6, 26.12.2026).

The specification is `design-system/prototypes/rounds/2026-12-26-tyotilojen-sivu-6`, version 1, with its `NOTES.md`; the strip is as in it and in `design-system/prototypes/rounds/2026-12-26-paikkojen-reuna-3`.

## Next action

Implement the browser's part, in landable pieces:

- One switch in experimental features for the whole new shell; @new-conversation-plus and @arrive-where-you-were use the same one. With it off nothing changes.
- The strip with the places, also on a phone and with the sidebar collapsed.
- The page: the rows that wait (a press opens the conversation, nothing is handled on the page), the workspaces with their state and plus, hidden ones, adding one.
- The archive below: by day, week and month, the workspace filter, the product's own search in the field, sixty rows at a time, coming back to the same place. Reading and *Palauta* are in the conversation. The workspace's own page has a link here with the workspace chosen in place of its archive.

A waiting row says the question, or the recap's next step; the beginning of the last reply comes with @waiting-row-reply-line. The recap line of an archived row is read only for rows in sight. *Agentti arkistoi*, conversations of a removed workspace and searching one workspace on the host are left out of this version. The notice after *Palauta* must not cover the reply's last line or the message field, as it does in the prototype.

## Acceptance Criteria

- [ ] All ten of ten waiting conversations are in sight at 1280 × 800 and 900 × 800.
- [ ] A conversation archived last week is found without remembering its workspace, by browsing and by a word.
- [ ] After *Palauta* one can write at once; going back shows the page where it was left.
- [ ] An archive that could not be read whole says so in the archive, and the rest of the page works.
- [ ] Four hundred archived conversations do not slow the page, and no read is made per conversation out of sight.
- [ ] 1440 and 390 px, light and dark, by keys and with a screen reader's names.
