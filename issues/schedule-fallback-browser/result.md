# Result: schedule fallback model, browser half

## What changed

- The schedule page has Model and Fallback rows in place of the single model
  button. Each opens the shared model picker for its choice; the fallback has
  a no-fallback option that clears it. The schedule's own model is disabled in
  the fallback picker and the current fallback is disabled in the own-model
  picker. Chat-only models stay greyed with their reason, a metered model says
  "pay per use" where it is chosen, on the rows and on the list row, and a
  fallback on the same subscription warns that the same quota may be gone.
- The schedule list row names the fallback. A model's route and billing stay
  together wherever a billed model is shown. A run done with the fallback says
  so and why on the schedule page (a callout with Open run), on its run row,
  and on the schedule list row when it is the latest run. A failed run where
  neither model worked names both models and both reasons on the page notice
  and in the run row; its advice now points at both models and the fallback
  instead of only choosing another model.
- The runs pane no longer treats a fallback run's checked own model as the
  model that did the work, and the settings facts include the fallback.
  A run that stopped after producing text still fails as today with today's
  text; the prototype's mid-run model switch is not built.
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
  fallback and one where neither worked (both named on page, run row and list
  row). It also proves clearing the fallback, the own-model/fallback conflict
  in both pickers, and that a run that produced text before failing uses no
  fallback and keeps today's failure text.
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
- Focused checks run: web area (biome, typecheck and all Vitest files),
  `git diff --check`, `python3 scripts/generate-ui-reference.py --check`,
  catalog review and the screenshot spec above. No Go package was changed;
  the browser-host fixture is Go and was rebuilt by the browser runner.

## Limits

- Browser tests use the synthetic Pi's prompt families for fallback runs, not
  a real model provider. The real Pi `set_model` path is covered by the server
  half's Go test; the browser only consumes the recorded run fields.
- A run that changed models in the middle is deliberately not built, as the
  maintainer chose for direction 1.
- The fallback reason shown for a done run is the recorded cause
  (`fallback_reason`); a provider's reset window is not present on a done run
  because the server records failure evidence only on failed runs, so a
  done-by-fallback callout says the cause without a reset time.
- Japanese, Simplified Chinese and Traditional Chinese received the new catalog
  messages and updated sources; their wording has not had a native review pass.
  The prototype round remains untouched for the conductor to remove after the
  maintainer has seen the feature.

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
  failure evidence (or the start reason) for the fallback; a done run shows the
  own model's cause from `fallback_reason`. Alternative: invent a reset time or
  infer a primary window that the server did not record. Why: the wire data
  does not carry a primary provider reset window on a done run.
