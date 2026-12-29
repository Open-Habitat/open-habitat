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

Every offered card has a localized, fictional example: a folder copying to the
server, allowed and blocked Microsoft permissions, Antigravity in the agent
picker, a private Pi conversation with a one-time permission request, and two
scheduled runs grouped under one conversation. The examples stay legible when
the switch is off and accept no input. The component test reads the catalogue
and requires each landed feature to render its own recognizable elements rather
than an empty box or a shared placeholder.

## Verification

- `./scripts/test-web-fast.sh` passed after the final rebase: Biome check,
  TypeScript typecheck and all 362 test files (3218 tests), including the new
  catalogue-picture and withheld-search checks and all catalog parity checks.
  The generated UI reference check and `git diff --check` passed.
- Focused Go checks passed after the final rebase: the affected
  `internal/daemon` tests (show routes, experiment rules, account preferences),
  `internal/cli`, `internal/siterules` and `internal/gateway` experiment tests.
  Host contracts validated (157 schemas, 255 fixture files, 60 scenarios) and
  contract generation was clean.
- Focused browser specs `settings-experimental.spec.ts`,
  `settings-search.spec.ts`, `site-rules-experiments.spec.ts` and
  `agent-show.spec.ts` passed with two workers: 38 passed, 12 opt-in frame
  capture cases skipped.
- Pictures at 1280 and 390 px, light and dark, at device scale 2 were written by
  `web/lab/capture-experiment-cards.mjs` into
  `~/.local/state/oh-conductor/proto/experiment-cards/` (four PNGs with their
  inert HTML twins); the 1280 light and 390 dark captures were inspected.

## Real-example verification

- After rebasing onto `main`, `scripts/test-web-fast.sh` passed (362 files,
  3221 tests), including the catalogue checks. The generated UI reference and
  `git diff --check` were clean.
- Focused browser specs `settings-experimental.spec.ts` and
  `settings-search.spec.ts` passed with one worker (15 tests, including the
  Experiments page Axe check).
- `web/lab/capture-experiment-cards.mjs` captured and checked the whole
  synthetic settings page at 390, 900 and 1280 px in both themes with the
  switches off and on. All 12 device-scale-2 PNGs and their inert HTML twins
  are in `~/.local/state/oh-conductor/proto/experiment-cards-2/`. The pictures
  were reviewed in all 12 views; all five examples are visible and distinct.

## Changelog

- Settings › Experimental features no longer shows experiments this release
  withholds, and settings search, Explain cards and the administrator's rule
  choices no longer name them. Each offered card shows an example of what its
  experiment adds, even before you turn it on.
