---
created: 2026-12-29
updated: 2026-12-29
type: improvement
reporter: jari
status: in-progress
priority: normal
provenance: conductor
source_ref: taskfleet:01mazzvw6q06md174snm0te850/graduate-agent-show
originating_run: 01mazzvw6q06md174snm0te850
originating_run_kind: spinoff
---

# Make Agent can show places an ordinary feature

## Description

# Make Agent can show places an ordinary feature

The maintainer decided on 29.12.2026 that `agent-show` (*Agentti näyttää*) becomes an ordinary feature. An agent can bring the Browser into view or explain a named control for an owner turn; the reply keeps the *Näytä* button when the person is elsewhere. The existing owner-turn, foreground-bash and read-only-preview boundaries stay in force.

## Next action

Graduate it the way @graduate-usage-review-admin did: on for everyone without a switch, the card and catalog entry removed, the path that ran while the switch was off removed with its tests and texts, saved choices still readable and ignored. The site rule `experiments` no longer reaches it; the boundaries the feature has of its own stay in force. The agent's guide must no longer tell to look at a switch first.

## Acceptance Criteria

- [ ] An account that never turned it on has it after the upgrade, and an account that had it on sees no change.
- [ ] No switch, card, settings search entry, agent text, guide or documentation calls it experimental, in any language.
- [ ] Where a prerequisite is missing (not an owner turn, not foreground bash, another person on the server), the person meets no dead control and no error, in the same way as with the switch on today.
- [ ] A site that had left it out with the rule `experiments` still starts and reads its rules; `result.md` says which features then have no rule of their own.
- [ ] A page of the previous version, still open through the upgrade, keeps working.
