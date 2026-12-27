# Result

The six features are ordinary features: `subscription-usage`, `line-review`,
`worktree-cleanup-rule`, `site-text`, `site-rules` and `site-api-keys` are on
without a personal switch. Their catalog entries, Settings cards, Settings
search entries and experimental texts are removed. No preference migration is
needed: saved choices remain readable and ignored, and an account that had one
on sees the same feature behaviour after the upgrade.

## Decisions for later review

- **The three administrator pages stay administrator-only.** The Rules settings
  page, the site-text editor and site API key administration remain behind
  administrator role checks in the gateway and are absent from an ordinary
  person's navigation and Settings search; ordinary people still have their own
  site API use and the public site-text read/acknowledgement flow.
- **Missing prerequisites show no dead control or empty place.** A person with
  no connected subscription sees no Usage menu item, Settings section, empty
  message or initial error. A connected person whose refresh fails keeps the
  known section with an error and retry, without stale figures. The site API key
  page still reports the service unavailable where the host does not provide it.
- **The worktree rule still needs its own opt-in in Storage.** Graduation does
  not enable a policy, and the advisory rule still never removes anything by
  itself. Stopping the rule replaces the old experimental toggle's consent
  reset.
- **The `experiments` site rule no longer reaches these features.** A stored
  rule naming them still parses and reads; those IDs are dropped from the
  effective list. They are recorded as retired in `internal/experimental`, so
  an existing `site.json` declaration naming one is accepted and dropped at
  the next apply. The six features then have no site rule of their own:
  `subscription-usage`, `line-review`, `worktree-cleanup-rule`, `site-text`,
  `site-rules` and `site-api-keys`. `RulesPageExperiment` is gone from
  `internal/siterules/experiments.go`.
- **Open pages from the previous version keep working.** The daemon, gateway
  and CLI routes and response shapes are unchanged; only the personal gates and
  the site-rule experiment checks are removed. Saved true choices remain
  visible in the preferences reply to an old page.
- **No change of behaviour beyond the switch.** Administrator authorization,
  site rules other than `experiments`, the worktree rule's opt-in and
  observation-only behaviour, subscription/Claude sign-in prerequisites and the
  host's site API key service requirement are unchanged.

## Independent review

GPT-6 Astra reviewed the diff through the `review-quality.py` flow (call
`87532e7348dd4e768990009794d04c9e`, receipt
`2026-12-27-llm-review-graduate-usage-review-admin`), asked about administrator
checks. It found no administrator-access regression and reported two P2
defects, both confirmed and fixed:

1. A failed subscription refresh hid already-known subscriptions and removed
   retry. Session-known subscriptions now keep an error state and retry while
   someone with no subscriptions still sees nothing.
2. Reopening the site-text editor through Settings search after choosing
   another onboarding step did nothing because the hash stayed unchanged.
   Leaving the step now clears the search hash so the result opens the editor
   again.

## Verification

- Focused Go runs passed after the final rebase: `internal/siterules`, full
  `internal/gateway` and focused `internal/daemon` suites (experiment rules,
  account preferences, subscription usage, worktree rule, Claude usage) under
  `-race`. Contract generation and `scripts/validate-contracts.py` passed (151
  schemas, 245 fixture files, 56 scenarios).
- Whole web unit/component suite and static checks passed: Biome check,
  TypeScript typecheck, 353 files / 3118 tests. `generate-ui-reference.py
  --check` passed.
- Browser specs of the six features passed with the lab cases (6 lab + 102
  ordinary passed across the feature and Settings/paused suites). One
  unrelated Settings search Escape case now fails because a closed
  quick-model dialog swallows Escape; it is filed unlaned as
  `settings-search-quick-panel-escape` and not changed here.
- Removed switched-off assertions only where that path is gone; the remaining
  specs cover administrator boundaries, own site API use, retired choices, the
  worktree opt-in and refresh failure/retry. `validate-project-view.py` still
  reports the pre-existing unindexed ADR 0056 error.

## Changelog

- Subscription usage, line review, worktree cleanup rule, the Rules settings
  page, site text and site API keys are now ordinary features; administrator
  permissions, the worktree rule's opt-in and usage prerequisites still apply.
