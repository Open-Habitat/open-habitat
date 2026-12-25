# Result: schedule fallback model, browser half

## What changed

- The schedule page has Model and Fallback rows in place of the single model
  button. Each opens the shared model picker for its choice; the fallback has
  a no-fallback option that clears it. The schedule's own model is disabled in
  the fallback picker and the current fallback is disabled in the own-model
  picker. Chat-only models stay greyed with their reason, a metered model says
  "pay per use" where it is chosen, on the rows and on the list row, and a
  fallback on the same subscription warns that the same quota may be gone.
- The schedule list row names the fallback; the done-by-fallback note appears
  there when it is the latest run. A model's route and billing stay together
  wherever a billed model is shown, falling back to the known route table when
  the server route read has not answered. A run done with the fallback says so
  and why on the schedule page (a callout with Open run) and on its run row. A
  failed run where the model attempts were what failed names both models and
  both reasons on the page notice and in the run row; its wording says the run
  failed on both models (true even when the fallback had started) and its
  advice points at both models and the fallback instead of only choosing
  another model. A fallback run stopped, interrupted or failed for a non-model
  reason keeps the ordinary failure notice and advice and still names the
  fallback that ran when the run had a conversation.
- The runs pane no longer treats a fallback run's checked own model as the
  model that did the work; a failed fallback run attributes provider evidence to
  the fallback only when the evidence names it, labels a reset with the model it
  belongs to, and the run button describes its fallback text to assistive
  technology. The settings facts include the fallback. A run that stopped after
  producing text still fails as today with today's text; the prototype's
  mid-run own-to-fallback model switch is not built.
- A schedule without a fallback, and one from a server without the new fields,
  keep working with an empty Fallback row. Explain mode has a card for the
  fallback row, and the existing save/choice cards now cover both rows.
- Browser fixture only: the synthetic Pi's scheduled-run prompt families now
  refuse the own model with provider evidence and either answer on the
  fallback, refuse both, or write partial text before failing.
- The `[Unreleased]` changelog, the prototype round and the server half were
  not touched.

## Proof

- New `web/tests/schedule-fallback.spec.ts` covers the three moments in
  Finnish and English at 1440 and 390 px, light and dark for 1440 Finnish:
  choosing a fallback from a failed run (own and chat-only disabled, metered
  notice, same-subscription hint, save), the schedule's rows and list row
  (including metered billing), and the morning with one run done by the
  fallback and one where neither worked (both named on the page notice and run
  row; the list row shows the done-by-fallback note as the prototype does).
  It also proves clearing the fallback, the own-model/fallback conflict in both
  pickers, that a run that produced text before failing uses no fallback, that
  an unknown failure after the fallback took over keeps today's failure text,
  that a failed model switch keeps the own model's quota evidence off the
  fallback's line and labels the reset with the own model, the run row's
  accessible description, and no horizontal overflow of the model rows or list
  row at 390 px.
- Unit tests in `web/src/app/scheduleWords.test.ts` cover the model-failure
  predicate and evidence attribution, including the launch-time
  `schedule_model_required` case that the browser fixture cannot steer
  preflight.
- Captures for every matrix case are written by `OH_FALLBACK_CAPTURES`; the
  three moments, the both-failed view and the prototype reference pictures
  are in the run's screenshot directory. Axe checks the model rows.
- Existing `web/tests/scheduled-runs.spec.ts` (including the empty Fallback row
  for an old schedule) and `scheduled-wake.spec.ts`, plus
  `model-picker-one-list.spec.ts` for the shared picker, pass with small
  worker counts.
- Temporary break check: changing the browser's `set_fallback_model` action
  in `web/src/app/schedules.ts` back to `set_model` made the focused 1440
  light Finnish browser case fail at the saved-fallback poll; restoring it
  made the spec pass.
- Independent review of the branch diff with Claude Fable 5.2 found the
  overbroad neither-model classification, the fallback/own evidence mix-up and
  the missing accessible description, plus test gaps; all four were confirmed
  locally and fixed, with the cases above added. A second Claude review of the
  final diff confirmed those fixes and found three smaller points, all fixed:
  wording true for a fallback that worked before a provider limit, the fallback
  name on an ordinary failed run that has a conversation, and billing without
  the live server route read (covered by a new `scheduleModelText.test.ts`).
- Focused checks run: web area (biome, typecheck and all Vitest files),
  `git diff --check`, catalog review, `schedule-fallback.spec.ts`,
  `scheduled-runs.spec.ts`, `scheduled-wake.spec.ts` and
  `model-picker-one-list.spec.ts`; the web area and the two schedule specs
  were rerun after the final rebase onto main. No Go package was changed; the
  browser-host fixture is Go and was rebuilt by the browser runner.

## Limits

- Browser tests use the synthetic Pi's prompt families for fallback runs, not
  a real model provider. The real Pi `set_model` path is covered by the server
  half's Go test; the browser only consumes the recorded run fields.
- A run that changed models in the middle is deliberately not built, as the
  maintainer chose for direction 1. The wire does not record whether a
  fallback run produced text before its provider failed, so such a run names
  both models as failed rather than claiming the run was never made; the
  own-to-fallback mid-run switch stays unbuilt and fails with today's text.
- The fallback reason shown for a done run is the recorded cause
  (`fallback_reason`); a provider's reset window is not present on a done run
  because the server records failure evidence only on failed runs, so a
  done-by-fallback callout says the cause without a reset time.
- Japanese, Simplified Chinese and Traditional Chinese received the new catalog
  messages and updated sources; their wording has not had a native review pass.
  The prototype round remains untouched for the conductor to remove after the
  maintainer has seen the feature.
- After the final rebase, `python3 scripts/generate-ui-reference.py --check`
  reports pre-existing drift from main's file-viewer commit in
  `components--BrowserEditor.tsx.md`, `components--FileViewer.tsx.md` and
  `index.md`. This branch's schedule references were regenerated and match;
  the unrelated drift is left untouched.

## Decisions for later review

- **Short row buttons with row-specific accessible names.** Choice: both rows
  use Change/Choose as visible text with an accessible name naming the row.
  Alternative: keep the old long "Change this schedule's model" button text.
  Why: the prototype puts the model and fallback side by side under their row
  labels; the row label already names the choice.
- **Legacy route names in schedule rows.** Choice: rows and run lines show
  metered models as "Sonnet 5.5, Anthropic API, pay per use", using the
  existing model-picker route names; the shared picker keeps its registry
  route headings. Alternative: use the registry presentation ("Anthropic") in
  both places. Why: matches the prototype and the model text's existing
  provider names; the billing suffix is what distinguishes the same model id
  on a subscription from an API key.
- **Same-subscription hint only for non-metered routes.** Choice: show the
  hint when the fallback shares the own model's provider and is not an API key.
  Alternative: show it for every same-provider pair. Why: the hint is about a
  subscription quota; an API key has usage billing, not a subscription quota.
- **The page shows both models' reasons only where the server records both.**
  Choice: a failed fallback run uses `fallback_reason` for the own model and
  failure evidence for the fallback only when that evidence names the fallback
  (or names no model); a switch failure says the fallback could not be used,
  and a done run shows the own model's cause from `fallback_reason`.
  Alternative: invent a reset time, infer a primary window, or attribute any
  evidence on a fallback run to the fallback. Why: the wire data does not carry
  a primary provider reset window on a done run, and the server keeps the own
  model's evidence when the fallback switch or validation fails.
- **Two-model failure wording only for model-caused failures.** Choice: a
  failed run keeps the both-model notice only for `model_unavailable`,
  `schedule_model_required`, or `turn_error` with provider evidence; a fallback
  run stopped, interrupted or failing for a non-model reason uses the ordinary
  notice and advice plus the fallback name when it ran. The both-model wording
  says the run failed on both models, not that it was never made, because the
  wire cannot distinguish an empty fallback refusal from a fallback that ran
  and then failed. Alternative: treat every failed run with `fallback_model` as
  a two-model failure, or claim no work started. Why: the server keeps the
  fallback record on runs a person stopped or that failed after the fallback
  took over, and a fallback that already did work must not be described as never
  run.
- **Metered billing without the server route read.** Choice: resolve a route
  missing from the live read through the static route table before deciding it
  is unmetered. Alternative: show no billing until the server answers. Why: a
  slow or failed server read must not make an API-key model look like a
  subscription model, even briefly.
