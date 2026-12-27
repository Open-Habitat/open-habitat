# Result

The new shell is the only shell. `/` opens the last conversation or an empty draft. `/workspaces` contains what waits, the workspaces and their shared archive. Saved workspace links still open their workspace; an old workspace archive link opens the shared archive filtered to that workspace. The plus opens a draft without creating a conversation until Send. Archiving an open conversation moves to the next waiting conversation or a new draft in that workspace.

## What changed for a person

- The old front page, its separate rail workspace list and its per-workspace archive panel are gone. Open-conversation cards remain on the workspace page; hidden workspaces and archived conversations are on Workspaces; clone jobs are on the new-workspace page and in onboarding. Helper traces are on their archived conversation. The rail's server name leads to the arrival page instead of the old phone Home button.
- The status bell retries incomplete data; the connection notice reconnects. A detected gap recovers automatically. There is no separate Refresh control; browser reload is still available. A snapshot arriving ahead of a live stream cannot skip a transient notice or share sent to an open conversation. Handoff links read on entry and native change; only an unresolved handoff needs repeated reads.
- Opening Own Browser closes the phone drawer. Closing Search returns the caret to the draft or focus to Search's opener. Closing reloaded Settings restores focus after arrival resolves. Settings keeps the rail and its account menu from 1400px, with narrower gutters rather than a narrower content column at those widths.
- A first send keeps its composer and opening message in place, including when a short phone title grows to two lines. A refusal returns the first message to the composer even if native history has not yet supplied it, without overwriting subsequent edits. Compaction sits between the transcript and composer at the normal row spacing. A phone handoff paints the successor's opening in the place it keeps.
- Incomplete archive reads show Retry and any known rows, not a false empty archive. Explain leaves the schedule model choice unchanged. Keyboard and pointer help is available on the editor and workspace controls; conversation rows announce their own facts, not the repeated help text.

## Site rules and saved choices

`new-shell` has no site rule of its own. An `experiments` allow-list that left it out does not disable the shell; one that included it still parses and drops it like other retired IDs. Saved experimental choices are ignored. Other experiments keep their own gates and prerequisites. The Settings card, search entry, catalog copy and Refresh Explain card are removed in every shipped language.

## Verified

- Biome, TypeScript and the generated UI reference are current. Vitest passed 3,119 tests in 352 files.
- The nine reported ordinary cases passed five consecutive repeats each. The touch variant of the rail case also passed five repeats: 50 passes in all. The compaction and phone handoff geometry and the rail's exact accessible description were kept as assertions.
- The warm return still reads neither status nor history; the late handoff cases, compact title geometry, editor and Settings cases, and all 20 targeted lab cases passed. The lab cases include all four first-send layout measurements and the desktop and compact help controls.
- An idle open conversation receives a notice, a created wake, questions from a turn prompted in another tab, and a letter from another conversation. The view and file cases also exercise live delivery without a refresh. The journal unit test covers a transient notice that a snapshot overtakes.
- The full ordinary run passed 1,471 cases and skipped 29. Its only failures were two fixture races: the narrow-header and English view cases shared before the receiving page was open. Both specs now wait for the open conversation before sending the transient offer, without changing the product assertions. Each passed all ten repeats after the fix. The release gate reruns the full ordinary suite on the final commit.
- The synthetic account and site checks cover arriving with no previous choice, a saved retired off choice, and a site allow-list without the shell. The shell reads neither saved switch value. Guest arrival without AI and controls for site-disabled tools were also exercised.

## Release check

The synthetic checks do not prove that a page of the previous release, still open across an upgrade, keeps working. The separate browser-request origin mark can still disappear on a full-document load; the daemon knows the browser window, not the conversation that asked for it (@amazingly-charming-amount).

## Changelog

The new shell is now the only shell: places stand beside the sidebar, Workspaces is the page for what waits, all workspaces and their shared archive, `/` opens where you were, and the old front page and rail workspace list are gone.
