---
created: 2026-12-27
updated: 2026-12-27
type: improvement
reporter: jari
status: testing
priority: normal
lane: graduate-experimental
preparation: ready
---

# Make usage, line review, worktree rule and administrator pages ordinary features

The maintainer decided on 27.12.2026 that fourteen experiments become ordinary features in the next release, in four issues: @graduate-new-shell, @graduate-models-and-explanations, @graduate-conversation-features and @graduate-usage-review-admin.

The features are `subscription-usage` (*Tilauksen käyttö*), `line-review` (*Muutosten katselmointi*), `worktree-cleanup-rule` (*Worktreiden siivoussääntö*), `site-text` (*Palvelimen säännöt*), `site-rules` (*Säännöt-asetussivu*) and `site-api-keys` (*Palveluavaimet*). The administrator pages show only to administrators, as today. The worktree rule stays off until the person turns it on in Storage; it never removes anything by itself.

## Next action

Graduate them the way `@graduate-three-experimental` and `@graduate-four-experimental` did: on for everyone without a switch, the cards and catalog entries removed, the path that ran while the switch was off removed with its tests and texts, saved choices still readable and ignored. The site rule `experiments` no longer reaches them; the rules, administrator permissions and prerequisites each feature has of its own stay in force.

## Acceptance Criteria

- [ ] An account that never turned them on has them after the upgrade, and an account that had them on sees no change.
- [ ] No switch, card, settings search entry, agent text, guide or documentation calls them experimental, in any language.
- [ ] Where a prerequisite is missing (permission, administrator setting, sign-in, another person on the server), the person meets no dead control and no error, in the same way as with the switch on today.
- [ ] A site that had left one out with the rule `experiments` still starts and reads its rules; `result.md` says which features then have no rule of their own.
- [ ] A page of the previous version, still open through the upgrade, keeps working.
