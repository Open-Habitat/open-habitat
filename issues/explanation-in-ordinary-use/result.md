# Result

Two landing pieces behind a new experimental switch,
`explain-in-ordinary-use` (off by default, in Settings › Kokeelliset
ominaisuudet):

- **The box at the pointer.** Resting on a control with an explanation shows
  its name after 250 ms and its explanation after 1100 ms. Leaving closes it
  (300 ms after the explanation, 100 ms after the name only); pressing, Esc,
  typing and scrolling of the area it belongs to close it too. Esc, a press,
  typing and scrolling leave that control quiet until the pointer goes
  elsewhere. The pointer must be still for 150 ms before the explanation; a
  control that scrolls or appears under the pointer does not start it.
  Approaching the box keeps it open, and a control on the way waits 120 ms.
  Keyboard focus names at once and explains on the same delay without moving
  focus into the box. `?` asks for the explanation, then steps into Explain
  mode at the same control; the production mode now takes a start control and
  ignores the first 32 px of pointer movement after the step. Read twice
  (at least a second each time) or pressed three times, a control falls
  silent while still naming itself; five unsolicited explanations skipped in
  under 0.7 s silence unsolicited explanations altogether. `Selitä muutkin
  kohdat` stays after Explain mode has been used three times only for an
  asked explanation. Hush memory lives in the tab's module state, not storage.
- **`PinnedNote` in the Nosto look.** The control and its explanation are one
  raised green surface, with the control visible and pressable through its
  hole. Placement is a pure geometry module (`pinnedPlace.ts`) with unit
  tests: side order by context (composer, list, tall, ordinary), avoiding
  other controls and weighing text fields and primary buttons threefold,
  choosing inside for a thing that fills the screen, and lowering/scrolling
  when no side fits. The box follows its control in a frame loop, rechooses a
  side only when the box would leave the screen or sizes change, and keeps
  the chosen side while scrolling. Less than half in sight lets it go. It
  closes by its button, Esc, pressing its control (the control still acts),
  sending a message, a page/conversation change, or a tap elsewhere on a
  phone; writing does not close it. Esc goes menu → held explanation → agent
  stop. The control gets `aria-details`, the note is `role="note"`, and a
  live status announces `Selitys avattu. Nimi: … Esc sulkee.` Closing by
  keyboard returns focus to where it came from. `holdExplanation(cardId, el?)`
  is the browser's own entry point for @agent-shows-a-place; only one is held
  at a time, in this tab only, and it replaces an earlier one. The phone gets
  the alarivin Sulje and a large touch target; `Näytä loput` opens a long text
  from six lines up to fourteen before scrolling. A composer button's box
  makes room for the conversation above the field.
- **The two prototype faults put right.** The raised mark is clipped to the
  part of a rail row not covered by the fixed `.ah-rail-beyond` quick chips,
  so it no longer draws across them. The 220 ms raise now clips from the
  control's own box measured against the layer, not from the screen's edges.
  Reduced motion removes the growth, raise and fade but keeps the timings.

The experiment's own texts are in Finnish and English, with Japanese,
Simplified Chinese and Traditional Chinese catalogues; the settings index has
its row. Catalog stories (`PinnedNote.stories.tsx`) show small, large, half
and green controls. The generated UI reference was refreshed.

## Proof

- **Unit, fails without the fix:** `OrdinaryExplanations.test.tsx` covers the
  250 ms name, 1100 ms explanation, still-pointer hold, leaving, replacing on
  the next control, Esc passing through and staying quiet, press doing the
  button's own action, per-control silence and `?` asking, stepping into
  Explain mode at the same control, and text fields staying silent.
  `pinnedPlace.test.ts` covers visible-part clipping (including the fixed
  quick-button strip and less-than-half), side orders, avoidance and weights,
  inside placement, no-fit fallback and the raised surface shapes.
  `PinnedNote.test.tsx` covers `aria-details`, focus return, the 220 ms clip
  starting at the control's box (192 px, 1132 px, 656 px, 192 px at the test
  viewport), reduced motion drawing no animation, less-than-half release, and
  no mark across the rail's quick buttons. `OrdinaryExplanations.test.tsx`
  also covers one held note at a time, menu-first Esc, press/send/page
  release.
- **Browser:** new `lab-ordinary-explanations.spec.ts` passed with two
  workers (clock-driven 250/1100 ms, leave close, `?` step and return, switch
  off by default). Touched `settings-experimental.spec.ts` (5 tests) and
  `lab-explain-mode.spec.ts` (22 tests) passed with two workers.
- **Web checks:** before rebasing onto main, `scripts/test-focused.sh --area
  web` passed (biome, typecheck, 339 files / 2998 tests), and
  `scripts/test-focused.sh --area contracts` passed, including the shared
  experimental catalog validation. Targeted daemon Go tests
  (`AgentExperimentalPreferences`, `AccountPreferencesHTTPBoundary`,
  `AccountPreferencesMergeOneChange`, `ExperimentRuleMasksSavedChoices`)
  passed; the whole `./internal/daemon` package run hit the 20-minute timeout
  without a result and is disclosed in the run report.
- **After rebasing onto main (a2b4213b4):** `npm run check` and `npm run
  typecheck` passed, and the targeted web tests (our three suites plus
  `settingsIndex.test.ts`, `catalogs.test.ts`, `finnishScan.test.ts`,
  `catalog-locales.test.mjs`, `ExplainMode.test.tsx`) passed: 8 files / 322
  tests. The full focused web run failed in 10 files / 28 tests because
  main's new `read.changed` event schema references
  `read-position.schema.json` without registering it in the browser
  validators; the same break stops the browser app from loading. It is filed
  separately as `@downright-assorted-doctor` and was not fixed here. The new
  browser spec passed before the rebase (4 tests with pictures); after the
  rebase it cannot load the workspace list because of that main break.
- **Pictures:** kept under
  `~/.local/state/oh-conductor/shots/explanation-in-ordinary-use/`: the hover
  box at 1440 and 390 px, Finnish and English, light and dark (PNG and static
  HTML pair), and the four PinnedNote catalog states (small, large, half,
  green) at the same widths, languages and themes. I looked at
  representative captures of both pieces.

## Limits

- No live installation or real phone was used; the browser evidence is
  Chromium against the synthetic host. No real screen reader, Safari or
  Firefox was exercised.
- Production PinnedNote was not re-shot on all 37 kinds of place from round 4
  in the product views; its generic placement and clipping are covered by the
  pure unit tests, and the four catalog states were captured in both themes
  and widths. The round 4 sheet remains the source list for a later
  live/visual pass.
- The phone's own long press for the pointer box was not added: round 2 notes
  that production has no custom long press yet, and links, messages and fields
  keep the phone's own behaviour.
- The hover box on another control while a PinnedNote is held does not yet
  search its free space beside the pinned box; it suppresses itself only when
  it is the same control, so the pinned note stays the answer there.
- The full daemon Go package run timed out at 20 minutes; the catalog-related
  daemon tests and the contract catalog validator passed.

## Decisions for later review

- **Separate switch, id `explain-in-ordinary-use`.** Choice: a new
  experimental feature in the shared catalog, off by default; both pieces read
  it. Alternative: reuse the graduated `explain-mode` switch. Why: the brief
  asks for its own switch, and people already rely on Explain mode being
  available.
- **Hover memory is in memory.** Choice: per-tab module state for seen,
  pressed, hasty and mode-use counts, reset on reload. Alternative: persistence
  in localStorage or account preferences. Why: round 2 treats it as a small
  tab-local warmth; a version that must follow the person can move it later
  without changing the rules.
- **Start control is carried in the mode state.** Choice: `startAt(el, point)`
  hands the control and pointer point to `explainModeState`; the mode resolves
  the same part card and ignores the first 32 px. Alternative: synthetic
  pointer events on the control. Why: production's own hit test could miss
  while the box is on top, and the mode should not depend on an untrusted
  event to know its first target.
- **Quick buttons are a clip, not a z-index change.** Choice: the visible
  part of the control is intersected with the region the rail's fixed
  `.ah-rail-beyond` chips leave free. Alternative: lower the entire note's
  z-index under the rail or leave it. Why: lowering the note hides its box
  too, while clipping keeps the band off the chips and still lets a row drop
  out when less than half is seen.
- **Esc belongs to the menu unless it holds the target.** Choice: an open
  menu/listbox/dialog takes Esc first, except a menu that contains the held
  control (which was opened to show it). Alternative: always close the note
  first. Why: the round 3 rule and the phone's own drawer/menu behaviour.
- **Review level: self-review.** No contract, daemon, authority or data
  boundary changed; the change is browser UI state, geometry and tests.

## Trial follow-up: aligned explanations that leave dialogs operable

The grown name starts at the same left edge as the explanation. The Editor
case failed before the fix with a 185.5 px difference. The narrow dialog
case also failed: Cancel's explanation intersected Archive anyway. The
emulated touch-only case and the matching pointer unit case both got a
box when they should not have. All focused browser cases passed three times
after rebasing. Finnish and English captures at 1440 and 390 px show the
mouse behavior; the touch-only case separately verifies there is no box.

**Decisions for later review:** Move the name with the box instead of
preserving its absolute pointer position when the box expands left. In a
dialog prefer a box outside its bounds, or no box if space is unavailable,
rather than letting help cover another action or animate across it. Check
the dialog fallback and input-mode transitions first; these rules apply to
ordinary help, not to pinned cards or explicitly requested Explain mode.
