# Result

Quick model choice (*Mallin pikavalinta*) and explanations in ordinary use
(*Selitys tavallisessa käytössä*) are ordinary features. Their catalog entries,
Settings cards and settings-search rows are gone in every language; saved
switches in account preferences remain readable and are ignored. The earlier
model pickers (`ModelListPicker`, `PiModelList`, `ComposerModelPicker`) and
their tests and stories are removed. The quick panel and the ordinary
explanation box and held notes are always active.

The feature rules that are their own stay in force:

- The model list is still read from and written to Pi's own settings through
  the authenticated `/api/v1/pi/model-list` route. Provider sign-in, Claude
  sign-in, catalog availability and an administrator's AI limits still decide
  which models can be chosen. A new account with no saved list receives the
  starting basic list from the catalog at once.
- Ordinary explanations need no prerequisite. The separate `agent-show`
  switch still controls the agent's show offers and command; a held note is
  part of ordinary explanations and is always available. The first visit on a
  touch-only screen opens no explanation box by itself.

## Site rule and upgrade

`experiments` no longer reaches `quick-model-choice` or
`explain-in-ordinary-use`; those are the two features that now have no rule
of their own. Their prerequisites and administrator permissions stay as
above. A site whose rule still names either ID parses and reads its rules
unchanged: an ID the catalog no longer has is dropped rather than refused, so
the site starts and its other experiment rules still apply.

No contract, wire shape or daemon authority changed, so a page of the
previous version still open through the upgrade keeps working against the
new host.

## Changelog

Quick model choice and explanations in ordinary use are available to
everyone; the earlier model pickers have been removed.

## Evidence

- Web: biome check and TypeScript passed; the full Vitest suite passed on its
  clean rerun after the rebase (353 files, 3,118 tests; an earlier run hit one
  timing timeout). The generated UI reference check passed. Contracts
  generation and validation passed (151 schemas).
- Go: `internal/siterules`, `internal/experimental`, `internal/gateway` and
  `internal/cli` passed; the affected `internal/daemon` tests (account
  preferences, experiment rules, Pi model list, basic model list rule and
  schedule thinking level) passed.
- Browser: lab specs for quick model choice (including first-use with nothing
  saved, one provider and several, in composer/schedule/workspace default),
  ordinary explanations (including the first visit by touch), Explain mode,
  all switches, conversation, sidebar default, worktree agent and phone
  header passed. Ordinary specs for settings-experimental, scheduled runs,
  schedule fallback, settings model picker, model choice across routes,
  worker refusals, workspace model dialog, new-conversation placeholder,
  recaps, AI connections, context ring/view, browser conversation and account
  settings passed. Logs are under
  `/var/tmp/agent-keep/graduate-models-and-explanations/`.

## Fixes made while graduating

- The ordinary help box now forgets the control it last hovered while Explain
  mode owns the pointer, so leaving Explain mode restores hover help at once
  (found by `lab-explain-mode.spec.ts`).
- At a 360px phone width the quick model chip is clamped to the composer row
  so it cannot cover Send (found by `lab-phone-header.spec.ts`). The quick
  level heading is a level-2 heading inside the picker dialog, keeping its
  heading order valid in the conversation composer (found by
  `browser-conversation.spec.ts`).

## Decisions for later review

- The old picker components and their stories/tests were removed rather than
  left unused, because the quick panel replaces every surface they served.
  The route-name text module stays because the quick panel still shows the
  same established provider names.
- Browser specs of the removed picker were deleted or moved to the quick
  panel; stale Explain-mode cards for the removed picker were left untouched
  outside the two graduated features.
