# Settings search no longer offers IPRally while its switch is off

The Integrations row `iprally` in `web/src/app/settingsIndex.ts` now carries
`when: "the experimental IPRally switch is on"`, the condition
`IntegrationsSettings.tsx` draws it under. The index's `when` only documents
a conditional row, so the search itself also leaves the row out
(`Account.tsx`, the `listed` filter) while `iprally-connect` is off; a search
for "IPRally" or "patent" then finds the switch under Experimental features,
which is where the person can turn it on. The Experimental-features row
`iprally-connect` is unchanged.

## Verification

- `web/tests/settings-search.spec.ts` with `tests/iprally-connect.spec.ts`,
  `--repeat-each 3`, two workers, 0–60 ms reply jitter: 18/18 passed. The
  search journey gained one assertion: with the switch off, "iprally" offers
  `row-iprally-connect` and not `row-iprally`.
- `./scripts/test-focused.sh --area web` passed.

## Decisions for later review

- **The search hides the row, not only the index test.** Alternative: add
  the `when` alone, as Gitea and GitLab have, which makes the spec pass but
  leaves the search result that leads to a page without the row. The filter
  is one condition in `Account.tsx`; if more experimental rows appear, the
  index should carry the switch's id and the search read it.
