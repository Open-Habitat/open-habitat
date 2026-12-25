---
created: 2026-12-25
updated: 2026-12-25
type: feature
reporter: jari
status: testing
priority: normal
related: ['@schedule-fallback-model']
preparation: ready
lane: schedule-fallback
lane_seq: 20
---

# A schedule stores a fallback model and starts with it when its own cannot be used

The chosen direction of @schedule-fallback-model: each schedule may have one fallback model, chosen under its own model. This is the server half.

- The schedule stores an optional fallback, separate from its model. It is checked like the model: known, able to do scheduled runs, allowed by the site's rules, and not the schedule's own model.
- `open-habitat agent schedule create` and `update` can set and clear it, and `show` and `list` print it.
- The run uses the fallback when its own model cannot be used at the start for a recognised reason: the model is missing, its sign-in has ended, or the provider refuses the very first request because of the allowance, a rate limit or denied access. An empty allowance shows only as that refusal, so this is the main case. It counts as the start only when the agent has produced nothing and called no tool.
- The run records both models and the reason. When neither works, the run fails as today and names both. One run in the history, not two, and one failure towards the pause after three.
- A fallback that is removed or becomes unusable later does not stop the schedule.

Out of scope by the maintainer's decision: a model that stops in the middle of a run, after the agent has said or done something. That run fails as today.
