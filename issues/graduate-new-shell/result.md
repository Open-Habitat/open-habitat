# Result

The new shell is the only shell. `/` opens the last conversation or an empty draft, and `/workspaces` contains what waits, the workspaces and their shared archive. Saved workspace URLs still open the workspace. Its archive link now opens the shared archive, filtered to that workspace. The plus opens a draft; no conversation is created before Send. Archiving the open conversation lands on the next waiting conversation or a new draft in that workspace.

## What changed for a person

Compared with v0.2.0 **with the switch on**, no intended shell surface was removed. The Refresh button was added to the new rail during this integration, not in that release; it and its Explain card are gone. The status bell still offers retry for incomplete data, and the connection notice offers reconnection. A detected journal gap recovers automatically. For a truly silent missed update on an otherwise healthy connection there is no general in-app Refresh button; use browser reload.

The old-shell front page, its separate rail workspace list (including filter, hidden and clone rows), and its per-workspace archive panel are gone. Open-conversation cards remain on the workspace page; hidden workspaces and archive are on Workspaces; clone jobs are on the new-workspace page and in onboarding. Helper traces are on the archived conversation, not in the shared list. The old phone home link is gone; the rail server name leads to arrival. These are differences from the old shell, not from v0.2.0 with the switch on.

- Opening Own Browser from the phone drawer closes the drawer. The title over the phone heading is the short arrival animation, not an ordinary explanation that outlives its row. It does not intercept input and clears by itself.
- Closing Search returns the caret to the draft, or returns focus to the control that opened Search if there was no focused draft. Closing reloaded Settings restores focus after arrival resolves. An interrupted restore now reports the failure beside the returned hidden workspace row.
- A first turn's live work is recovered when the journal has already advanced before the conversation window opens. It recovers retained live frames without rewinding the journal or clearing native-history recovery.
- The browser-request mark can still disappear on a full-document load. The daemon knows the browser window, not the conversation that asked for it. The host attribution proposal is in @amazingly-charming-amount; no new state or contract was added.
- The partial archive empty-state and the timing-sensitive first-send sign-in refusal are tracked separately in @totally-frequent-waste and @virtually-hysterical-move.

## Last browser cases, part 2

- A provider refusal can arrive after the first command is admitted but before native history supplies its words. The opening bubble stays visible until history can replace it. The composer takes the words from the matching opening send and leaves subsequent edits alone when the native reply appears. The browser regression withholds the history entries and checks the editable text and its persistence across reload.
- Workspaces shows the retry warning and any known archive rows when either source is incomplete. It says the archive is empty only when both sources are confirmed.
- A warm return reads the handoff once when no transition is underway. Native invalidations still refresh an offer, and unresolved transitions keep updating. Sharing and Usage read their own data on entry; the case still forbids rereading controlled status, history or recap and checks that the journal stays open.
- Picking a schedule model immediately writes the choice, so the schedule-specific Explain card now blocks both clicking and keyboard selection. The English settings-path journey now checks the graduated Usage and Rules entries.
- The Resources and Outputs tests verify the Places strip above the Settings breakpoint; below it, Settings reclaims that room. The night-sound test enters Explain before narrowing to 1440 and 390 pixels. The phone Back test now takes its view offer from a conversation that has sent a real first message to the synthetic host, not from an unstarted fixture.
- The three-repeat run of the six ordinary spec files passed 362 tests. The one failure was outside the assigned cases: an intermittent reader-scroll assertion, filed unlaned as @wholly-purring-friends. The two lab files passed 21 tests with three screenshot-only skips. Every assigned case passed three repeats on the final fixes, including the schedule card at desktop and phone width. The handoff suite's late-confirmation check now asserts the interim state before releasing the fixture; both widths passed all three repeats. Biome, TypeScript and the generated UI reference passed; Vitest passed 3,117 tests in 352 files.

## Site rules and saved choices

`new-shell` has no site rule of its own. Leaving it out of an `experiments` allow-list cannot disable the shell. A saved preference is ignored. A site declaration that includes `new-shell` still parses and drops it like other retired IDs; remaining experiments keep their own gates and prerequisites. The Settings card, search entry, catalog copy and Explain Refresh card are removed in every shipped language.

## Checks

- Whole-web Biome and TypeScript passed; the last whole Vitest run passed 3,115 tests in 352 files.
- Contract generation and validation passed (151 schemas, 245 fixtures and 56 scenarios). The regenerated UI-reference check passed. Project View failed on a stale link to the removed Pi model list, identically on `main`; filed @adequately-light-cracker without fixing it here.
- Go race checks: `experimental` builds (no test files); `siterules` 15 passed; `gateway` 420 passed; `host` 225 passed and 28 skipped (native environments or optional fixtures); daemon preferences and experiments 20 passed. Counts are top-level tests.
- Ordinary sweep (8 workers): 1,269 passed, 114 failed, 26 skipped, 8 interrupted and 84 not run at the time bound. Lab sweep (4 workers): 335 passed, 62 failed, 3 skipped, 4 interrupted and 19 not run at the time bound. Targeted reruns after fixture corrections: ordinary 185 passed, 26 failed, 3 skipped; lab 66 passed, 17 failed. Later focused checks cover individual fixes; these are not green whole-suite results.
- Arrival falls back to a draft if browser storage is denied, respects an explicit return to onboarding, and lets the first onboarding note finish or report failure before navigating. The phone waiting counter does not hide the current conversation’s question or the handoff opening. Settings reclaimed the rail width 76px sooner for the Places strip; all 25 Settings width sweeps passed.
- On `main` as well: idle handoff polling (@fairly-dependent-creator), dictation hover help (@supremely-null-fuel), schedule writes in Explain mode (@dreadfully-jolly-support), missing Explain cards (@needlessly-funny-gun), desktop activity help (@overly-cute-paste), focused workspace-header help (@somewhat-stupendous-language), tooltip accessibility (@essentially-righteous-fruit), the missing English Usage journey (@singularly-shiny-burst), and offer tooltip wrapping (@decidedly-deafening-sheet).
- The first-message layout lab still reports movement in three cases that passed on `main`; the compact title journey also fails a one-line geometry assertion that passed on `main`. Those assertions were not removed. The integration was not merged back or marked `testing`.
- The seven browser-conversation cases changed by the journal trigger patch passed together. Both workspace landing cases passed with the prepared placeholder selected before Send, and 22 focused goal/arrival unit tests passed.
- Six reference views were captured for the conductor: Workspaces, conversation and first view, each at 1280px and 390px.

The old `lab-adaptive-rail` and `workspace-count-rail` specs checked old-shell controls that no longer exist. The fixed place strip and rail are covered by `lab-rail-scroll-region`, `lab-phone-rail-lists` and `railAllocation.test.ts`; Workspaces rows, hidden workspaces and trash are covered by `lab-workspaces-page`, `lab-workspace-trash` and `workspace-archive`. Main's quick-picker tests supersede the old picker and its declutter spec. The refused-default draft now checks that the current picker omits the unusable model rather than showing a disabled radio, then still chooses another model and proves creation happens on Send exactly once.

Specs that previously pressed the removed rail Refresh control now use the synthetic host's normal journal invalidations, connection recovery, or a retry in the status bell. The catalog recovery test accepts a queued journal refresh dismissing Retry before the click, but still requires the correct notice, a recovered row and the original document. Reconnect tests separately hold the outage until the actual Retry click. The Own Browser phone regression no longer expects a failure.

The compact editor test keeps square targets, centred contents and containment, but no longer requires controls of different kinds to share identical dimensions. The server name is now text, not an icon. The phone uses its persistent waiting counter instead of the transient desktop footer. The desktop-only footer-height journey is not repeated against a hidden phone element; phone cases check the actual counter and that closing the hidden offer does not move the message. The synthetic unregistered-row test still checks retained space and a negative control independently of the exact spacer value used to close a normal offer. Clone tests now revisit or reload the clone page through Workspaces instead of testing a retired rail badge.

The already-open previous-version page through an upgrade remains a release check. Synthetic browser cases and screenshots do not prove it.

## Layout and header follow-up

- Settings keeps the rail and its account menu from 1400px. Narrower gutters around Settings, not an earlier rail cutoff, keep rows from stacking and then widening again. The default-model journey uses the plus in the rail header, above the list.
- Draft navigation leaves without moving the composer stack. A conversation opened empty grows down from the first message just like a deferred draft; the phone reserves room for the incoming title to wrap, and the bounded title fits in one line in the space no longer needed by Home. Early live work and the composer agree that a direct send is running even before its status reply.
- At 1280px the workspace actions use the wrapped row in the narrower Places-shell column; the side-column assertion still runs at 1600px. Activity retains its live phase and duration in the quick cue. The editor and workspace buttons link to the visible help, including the keyboard stop for a disabled button. Offer tests measure the actual padded name and check that it has one line.
- Usage has its own Settings destination card, rather than describing the absent rings from the account menu. The related links in Site rules use their destinations' Settings cards.
- After rebasing onto the integration branch with part two, one focused browser run passed 71 ordinary cases (3 skipped) and 53 lab cases, including all 25 Settings width sweeps, the four first-send measurements and the bilingual Settings Explain journeys. Biome, TypeScript, the generated UI reference and all 3,118 web unit/component tests passed. The five layout and header defects reproduced on `main` are now in `testing`; the shell issue remains `in-progress`.

## Changelog

The new shell is now the only shell: places stand beside the sidebar, Workspaces is the page for what waits, all workspaces and their shared archive, `/` opens where you were, and the old front page and rail workspace list are gone.
