# Result

The `new-shell` experiment is gone: its catalog entry, Settings card, settings
search row and text in every shipped language are removed, and the shell no
longer reads a switch. A saved choice stays in the preferences file and is
ignored. The integration branch also removes the old rail's Refresh button;
connection and incomplete-data notices retain their own retry actions.

## Places only the old shell reached, and what happened to each

- **Old front page (`HomeWorkspaces` on `/workspaces`)**: removed. `/workspaces`
  is now the Workspaces page; the old front page's open-conversation cards
  remain only on a workspace's own page (`HomeConversationGrid`). `/` is arrival
  (last open conversation or an empty new conversation).
- **Old `/` → `/workspaces` redirect**: removed; `/` is arrival and the old
  address `/workspaces` is the Workspaces page.
- **Old rail workspace list, single-workspace row, filter, `ArchivedWorkspaces`
  group and workspace-create/start rows**: removed. Workspaces, hidden
  workspaces, archive and per-workspace start/new buttons live on the Workspaces
  page. The old rail's icon-per-workspace row has no counterpart there; the
  workspace icon picker, heading icon and conversation-row icons remain.
- **Old rail clone block (`RailClones`)**: removed. Clone jobs remain reachable
  on `/workspaces/new` and in onboarding; the global rail badge has no
  counterpart in the new shell.
- **Old rail home link (desktop and phone)**: removed. The rail's server name
  leads to arrival (`/`); the phone's old home link is gone.
- **Old workspace-page archive panel (`WorkspaceArchive`, `.ah-workspace-archive`
  summary/panel)**: removed. The workspace page now links to the shared archive
  on the Workspaces page (`workspace-archive-link`). Helper/worker traces on
  archived rows are no longer in the shared archive list; they remain on the
  archived conversation's foot (`ArchivedFoot`/`ArchivedHelpers`).
- **Old workspace list/archived/clones/search/pages branches inside
  `WorkspaceRail`/`WorkspaceRailView`**: removed; pages and places are always the
  new-shell strip/drawer rows. The desktop adaptive places markup stays only as
  the hidden layout measurement input while it remains needed.
- **Old shell's immediate workspace-create / conversation-start flow**: gone;
  the plus/start opens `?conversation=new` and creates on first message.
- **Old archive departure to `/workspaces/<id>`**: the conversation archive now
  lands on the next waiting conversation or an empty new conversation in that
  workspace, as with the switch on.
- **Old empty-creation redirect, old homes' front-page notices, old phone
  home-link and old `GuestArrival` condition**: removed; shell notices are
  always in the status bell and `GuestArrival` always runs in `pi_required`.
- **Old shell settings card/search/texts**: removed from catalog, Settings, all
  locales and `experimentalFeatures`.

## Removed specifications

- `lab-adaptive-rail.spec.ts`: its subject was the old rail's adaptive
  places steps and workspace list; the new shell's fixed place strip and
  conversation rail are covered by `lab-rail-scroll-region`,
  `lab-phone-rail-lists` and `railAllocation.test.ts`.
- `workspace-count-rail.spec.ts`: its subject was the old rail's
  one/many-workspace layout, filter and hidden group; the Workspaces page's
  rows, hidden section and trash flow are covered by `lab-workspaces-page`,
  `lab-workspace-trash` and `workspace-archive`.
- The classic-shell variants in `first-message-close.spec.ts` are gone with
  immediate creation on Plus. The remaining cases cover ownership and recovery
  across tabs through the new draft, and `browser-conversation` still covers
  first sends into an already-created empty controller.

## Site rules

`new-shell` is no longer a catalog experiment, so the `experiments` rule no
longer gates it: `new-shell` has no rule of its own any more. A site that left
it out of an `experiments` list still starts and reads its rules; a stored list
that once named `new-shell` drops the unknown ID on parse. Other features keep
their own gates and prerequisites.

## Automated checks

### Group (c)

- The combined group run passed: 129 ordinary cases (including the two
  expected failures below) and 28 lab cases. The opt-in retained-switch
  timing capture was not run.
- TypeScript, Biome on the App and group (c) specs, and the web unit suite
  (354 files, 3,127 tests) passed. The experiment catalog, site rules, gateway
  and daemon preferences/experiment-rule checks passed. The worktree-wide
  Biome check still reports migration files outside group (c); regenerate the
  UI reference after the source changes from all groups have landed.
- Captured the signed-in first view, a conversation with a reply and Workspaces
  at 1280 and 390 px, using the synthetic host. The screenshots are not committed.
- Closing reloaded Settings had restored focus on the transient `/` route
  before arrival resolved and lost it on the next render. The account spec
  passed on v0.2.0 with the switch on and exposed the regression on this
  branch. Focus now returns to the account control after arrival resolves.
- Running the same scenarios on v0.2.0 with the switch on verified three
  pre-existing defects: a full-document load can lose the rail's browser
  request mark, clicking Search can lose the draft caret on Escape, and the
  phone drawer can stay over the browser it opened. The server-browser spec
  uses in-app navigation to preserve its original request-attribution journey.
  The Search and phone drawer assertions remain as known failures at their
  failing steps, with keyboard caret restoration and panel restoration still
  checked. The missing Workspaces restore failure message was filed separately.

### Group (a): archive, rail and explain

- The group passes in one run: 88 ordinary archive/rail cases (one screenshot
  case skipped by its own guard) and 44 lab explain/Workspaces cases (one
  skipped by its own guard), including `lab-explain-coverage`.
- TypeScript, Biome on the touched files, the targeted component unit tests and
  the UI-reference generation check pass. The full suites are left to the
  conductor.
- Product fix exposed by `server-browser-rail-phone`: `NewShellPlaces` buttons
  now close the phone drawer before opening their panel, as the old rail rows
  did.
- Explain cards: Workspaces, its archive search and workspace filter, the
  shared archive, hidden workspaces and restore, conversation rows, and the
  Workspaces place now describe the new shell in Finnish, English, Japanese
  and both Chinese variants. Unreachable cards S20, S41, E02 and T45 and their
  selectors are gone; S16/T42 split the workspace filter from search.
- Old-shell cleanup: removed the unused workspace archive panel, home-card and
  archive-list CSS and text keys, the dead archive list helpers and their unit
  tests (behaviour is covered by the Workspaces page browser specs and
  `HelperArchiveFlow`). The UI reference was regenerated.

### Last visible changes

- Removed the rail-header Refresh control and Explain card S17 in every
  language. Tests that need a fresh catalog in the same document can have the
  synthetic host emit its normal snapshot invalidation; they do not call a
  test-only page API. A truly silent update missed on an otherwise healthy
  stream has no general in-app Refresh button now: browser reload remains
  available, while a detected journal gap triggers automatic recovery.
- The 390 px title box is the phone's arrival cue (`.ah-rail-flight`), not
  ordinary hover help. It appears when a conversation asks for attention with
  the drawer already closed, doesn't take pointer input and clears by itself.
  The compact heading needs no tooltip change.
- Clicking Search with a draft focused preserves its caret; Search without
  an editor returns focus to the door, including the phone drawer. An
  interrupted restore now reports the failure beside the returned hidden row.
  The Own Browser phone regression assertion no longer expects a failure.

## Remaining checks and decisions

- The first-message and `browser-conversation` spec work is separate. Specs
  intercepting `POST /api/v1/conversations` should still create on first Send.
- The pending browser-request mark still needs an attribution decision. The
  existing status knows the window, not the originating conversation; the
  optional host-side attribution proposal is in @amazingly-charming-amount.
- The already-open previous-version page through an upgrade remains a release
  check, not something the focused browser specs or screenshots prove.

## Changelog

The new shell is now the only shell: places stand beside the sidebar, Workspaces is the page for what waits, all workspaces and their shared archive, `/` opens where you were, and the old front page and rail workspace list are gone.

## Group (b): conversation and turn

- All 38 selected specs ran together against the synthetic host: 249 ordinary
  cases passed, 14 were skipped by their own guards, and all 72 lab cases
  passed. TypeScript, Biome on the group files, the UI-reference check and all
  3,125 web unit tests passed.
- The first message from the real draft exposed missing live work on both
  desktop and phone. The tab's journal had already advanced when the
  conversation window took its first snapshot, so the window could draw the
  interim reply from history but not the running tool. A later snapshot that
  covers the window's cursor now restores the retained live frames; it does
  not rewind the journal or clear the separate native-history recovery. The
  stall-until-tool-output scenario alone already passed before the fix: the
  failure was the stream getting ahead of the window, not a slow connection
  inherently dropping the earlier work.
- `lab-turn-stages` and the real-controller and typed-fragment journeys in
  `lab-conversation` now send from the actual draft. The delayed-stream spec
  confirms the host already recorded the tool start and output before it lets
  the event connection through, then checks the interim reply, running tool
  and its output without reloading. The existing refused-default cases still
  select a usable model before sending the first message.
- Creation, workspace cards, archive and arrival journeys now use the
  graduated shell's controls and destinations. Catalog notices and their
  refresh action remain in the status bell, as with the v0.2.0 switch on;
  the handover's temporary duplicate notices on Workspaces were removed.
- The Workspaces archive already showed contradictory empty-state wording
  when it could not verify all its sources, even with the v0.2.0 switch on.
  Filed `@totally-frequent-waste` unlaned instead of changing that behavior.
  A separate, timing-sensitive provider sign-in refusal after the first send
  left its text out of the composer once (`@virtually-hysterical-move`). The
  original ready-conversation sign-in and draft assertions remain in place.
