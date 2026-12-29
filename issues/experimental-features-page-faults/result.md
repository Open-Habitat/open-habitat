# Result: withheld experiments stay hidden and every shown card has its picture

The Experimental features page now shows only features this release offers
(`landed: true`). A withheld feature is omitted from its card list, from Settings
search in every language, and from the Explain-mode cards and part mapping (the
side-answer explanations and `/sivu` card are gone while it is withheld). The
catalogue, daemon and gateway checks and the administrator's rules still parse
and enforce withheld ids as before; the Rules page keeps the full member list
on the server but draws choices only for offered experiments and reads saved
values without naming withheld ones. When no experiment can be shown, the page
says so in one line and an empty Experiments section is omitted from the
settings list and search.

Continuing schedules landed as an offered experiment on `main` while this work
ran; its card, picture, settings search row and Explain cards are kept, so only
a feature whose catalogue entry is `landed: false` is hidden. `Agentti näyttää`
(`agent-show`) graduated in @graduate-agent-show, so it no longer appears here.
`Palvelimen tila` (`server-resources`) is graduated by the parallel Server
state worker; this branch leaves it alone and is rebased onto that change.

Every card that can be shown has a drawn example. `microsoft-folder-pin` was
missing one and now has the same small ghost-and-caption drawing as the other
cards; a unit test reads the catalogue and fails any landed feature without a
picture, and browser checks keep the example present.

## Verification

- Web unit/component checks: `ExperimentalFeatures.test.tsx`,
  `settingsIndex.test.ts`, `SiteRulesSettings.test.tsx`,
  `accountPreferences.test.ts`, `ExplainMode.test.tsx`,
  `OrdinaryExplanations.test.tsx`, `catalogs.test.ts`, `finnishScan.test.ts`,
  `catalog-review.test.mjs` and `catalog-locales.test.mjs` passed.
- `npx tsc --noEmit`, Biome check on the changed web files, the generated UI
  reference check and `git diff --check` passed.
- Focused Go runs passed: `internal/siterules` experiment rules and the affected
  `internal/daemon` tests (show routes, experiment rules, account preferences).
- Focused browser specs: `settings-experimental.spec.ts`,
  `settings-search.spec.ts` and `agent-show.spec.ts` passed (34 passed, 12
  skipped), and `site-rules-experiments.spec.ts` passed 4/4 after the
  off-state picture contrast fix, with two workers each.
- Pictures at 1280 and 390 px, light and dark, at device scale 2 are written by
  `web/lab/capture-experiment-cards.mjs` into
  `~/.local/state/oh-conductor/proto/experiment-cards/`.

## Changelog

- Settings › Experimental features no longer shows experiments this release
  withholds, and settings search, Explain cards and the administrator's rule
  choices no longer name them. Every shown card has its example picture.
