---
created: 2026-12-28
updated: 2026-12-28
type: bug
reporter: jari
status: in-progress
priority: high
---

# The default model Habitat set at sign-in stays behind when a newer one comes

## Description

The maintainer (28.12.2026), on a server where every account had been given Opus 5.5 at its Claude sign-in: Opus 5.6 should be everyone's default, but 5.5 was still shown in all nine accounts after two upgrades that carried 5.6.

At the first Claude sign-in without a saved default, `initialize-claude` in `pi_models_helper.mjs` writes the newest Opus as Pi's `defaultModel`. From then on it looks like the person's own choice, and `claude-5-6-models` decided that saved choices stay. So nobody who signed in earlier moves on, although they never chose anything. An account without its own model list is not offered the newer model either.

## Next action

Tell apart a default Habitat set from one the person chose, without a second store of the model itself: for example a mark beside the setting that names the value Habitat wrote. When a release brings a newer model of the same family and the default is still that value, move it on and say so once, with a way back. A default the person chose stays, and the newer model is offered. Accounts from before the mark cannot be told apart by it: decide whether an old default equal to what Habitat then set is moved or only offered.

## Acceptance Criteria

- [ ] A default set by Habitat follows to the newer model of the family after an upgrade, with the thinking level kept, and the person is told once.
- [ ] A default the person chose is never changed; the newer model is offered.
- [ ] Existing conversations keep their model. Workspace defaults and schedules follow the same rule or are stated not to.
