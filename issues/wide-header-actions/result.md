# Wide conversation header · Sanat

Explain and Archive share the right end of the reading row. They are words at 760 CSS px of conversation width and icons from 520 px. The Git chip names the branch at the wider threshold whether or not anything changed. Guide (when present), Details, Side by side and the terminal sit by the title. The pencil appears on hover or keyboard focus; it is part of the title button, not a second stop for the same action. There is no ⋯ menu in either desktop form.

The narrow column and phone still use Lukema and its ⋯ menu. The two retired entries are gone at every width: the recap still arrives automatically and has its own refresh, and only the manual generated-title entry was removed. Automatic naming and the host's title helper were not changed.

## Decisions for later review

- **One rename target.** The title and pencil are one button, so there is not a second tab stop. A separate pencil would either duplicate the title press or make the title stop acting as requested.
- **Stable rightmost archive slot.** Close and Restore use the same place and their own icon and label. During a turn, Archive keeps its space and the disabled button's hint can be reached with the keyboard. Hiding it would move Explain as the turn starts or stops.
- **Explain toggles from the direct button.** A second press leaves Explain mode, whose header button stays visibly pressed while the mode is on. The compact menu still enters the mode, and Stop and Escape still work everywhere.
- **Close as delivered (`done`).** The tracker reserves `fixed` for bugs; this issue keeps its original improvement type rather than being reclassified just to change the closing label.

## Verification

- Focused web checks on the final base: 300 files, 2,602 tests. The Storybook production build completed.
- Chromium repeats (`--repeat-each=3`, two workers): 15 ordinary and 30 lab cases passed. The wider focused runs also exercised archive restore and close, automatic title activity, and the optional guide. After integrating the model-chip and recap-stream changes, 17 targeted cases passed, including desktop and phone headers, Explain, Details, and the recap refresh. After the read-only scroll change landed, the two archive and Details cases for native history passed again. No whole browser suite or clean gate was run.
- An unrelated malformed-status banner assertion also failed on unchanged `main` with the same seed. It was filed unlaned as `moderately-military-governor`.
- Synthetic Chromium screenshots and paired HTML are in `/var/tmp/agent-keep/wide-header-actions/`. The captured views include 1600, 1280, 1000 and 860 px with the sidebar expanded, the column beside an open editor, a held agent turn, and 390/360 px phones, in light and dark. Nothing from a real installation was captured.
- Focused self-review and one independent review (GPT-6 Astra) covered layout, keyboard focus, archive availability, Explain protection and the recap refresh. The reviewer found that focus was lost when the focused action disappeared at the 520 px breakpoint. Focus now follows the replacement control without moving it from other parts of the page; the browser test crosses the boundary both ways.
- Automatic naming still has component and browser coverage. Browser tests that pressed the removed title-generation entry no longer describe a supported UI; the host operations and their tests were not changed.

## Live check

After deployment, open a conversation with the sidebar expanded. At 1600 and 1280 px, look for Explain and Archive as words and the branch name even when clean. At 1000 and 860 px, look for the same actions as icons with hints. Open the editor to narrow the conversation, and try a phone: ⋯ returns when the column is narrow, with neither a recap nor a generated-title entry. In a wide column, Tab to the title, check that the pencil appears, and press Enter to rename. While the agent is working, Tab to the disabled Archive action and check its wait hint. Try both themes. The recap's own refresh stays on the recap card.
