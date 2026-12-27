---
created: 2026-12-27
updated: 2026-12-27
type: improvement
reporter: jari
status: in-progress
priority: normal
lane: graduate-experimental
preparation: ready
---

# Make the new shell the only shell

The maintainer decided on 27.12.2026 that fourteen experiments become ordinary features in the next release, in four issues: @graduate-new-shell, @graduate-models-and-explanations, @graduate-conversation-features and @graduate-usage-review-admin.

The feature is `new-shell` (*Uusi kuori*). The narrow strip of places, the *Workspaces* page and the empty conversation from the plus become the only shell. The old front page, the old workspace archive entry points and the rest of what only the old shell reaches go away; their addresses lead to the matching new place, so saved links and notifications still work.

## Next action

Graduate them the way `@graduate-three-experimental` and `@graduate-four-experimental` did: on for everyone without a switch, the cards and catalog entries removed, the path that ran while the switch was off removed with its tests and texts, saved choices still readable and ignored. The site rule `experiments` no longer reaches them; the rules, administrator permissions and prerequisites each feature has of its own stay in force.

## Acceptance Criteria

- [ ] An account that never turned them on has them after the upgrade, and an account that had them on sees no change.
- [x] No switch, card, settings search entry, agent text, guide or documentation calls them experimental, in any language.
- [ ] Where a prerequisite is missing (permission, administrator setting, sign-in, another person on the server), the person meets no dead control and no error, in the same way as with the switch on today.
- [x] A site that had left one out with the rule `experiments` still starts and reads its rules; `result.md` says which features then have no rule of their own.
- [ ] A page of the previous version, still open through the upgrade, keeps working.
