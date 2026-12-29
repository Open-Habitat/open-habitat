# Result: Agent can show places is an ordinary feature

`agent-show` (*Agentti näyttää*) is on for everyone without a switch. The
catalogue entry, Settings card, search entry and experimental texts in every
language are removed. Saved choices remain readable and ignored, and the id is
retired so an old site rule naming it is accepted and dropped.

The daemon no longer gates the show, presence or history routes; the browser
always requests offers for the open conversation when its transcript is
present; the CLI no longer has an `experiment_off` refusal, its help no longer
names that refusal, and the agent guide/reference no longer carries the switch
or says to look at one. The existing owner-turn, foreground-bash and read-only
preview boundaries are unchanged.

## Verification

- `npx tsc --noEmit`, Biome check, the generated UI reference check
  (`scripts/generate-ui-reference.py --check`) and `git diff --check` passed.
- Go: the affected `internal/daemon` tests (show routes/history/offers,
  experiment rules, account preferences), `internal/siterules` experiment rule
  tests and `internal/cli` experimental/help tests passed.
- Web: `accountPreferences.test.ts`, `settingsIndex.test.ts`,
  `catalogs.test.ts`, `catalog-review.test.mjs` and `catalog-locales.test.mjs`
  passed.
- Focused browser specs `agent-show.spec.ts` and
  `settings-experimental.spec.ts` (saved retired choices, no card or switch)
  passed, along with `settings-search.spec.ts` and `site-rules-experiments.spec.ts`.

## Changelog

- Agent can show places is now an ordinary feature, without an experimental
  switch; saved old choices and site rules stay readable and are ignored.
