# ADR 0046: Check the model that will do the work

**Status:** Accepted. **Date:** 2026-12-13. **Decider:** Jari.

Chosen prototype directions: Seuraukset (round 1), Keskustelussa (round 2)
and Viestissä (round 3).

## What it has to achieve

A person can talk to a model through Kimi Code or Qwen Token Plan but
cannot put that plan to work unattended. They might also have a different
plan for a daily report. Changing the chat model must neither stop that
report nor quietly move it to a paid account.

## Decision

Ask one question at each start: **does the selected route allow this use?**
Use the Pi provider ID to look up `interactive_only` in
[the route registry](../../runtime/core/providerregistry/routes.json).
The same model name can be sold on different terms. A direct conversation
is allowed; a scheduled run, delegated worker, resident round or automatic
helper is unattended, even when someone clicks **Run now**. Keep the shared
site key exclusion. There is no per-feature permissions table or saved
eligibility bit. The browser previews the rule from the same route metadata.

Resolve the effective provider and model first. Launch exactly that pair,
not a second lookup of a mutable default. If native selection is ambiguous
or cannot be resolved, ask for an explicit model before starting; do not
claim a plan restriction without identifying the route. An unavailable
credential remains a different error. Never treat refusal as permission to
try the next provider, profile or default.

### Where to check

- **Schedules.** The daemon resolves the schedule's explicit model, otherwise
  the target workspace default, otherwise Pi's native choice in that workspace.
  Check on creation (including `open-habitat agent schedule create`), changes
  to the selection or workspace, and resume. Keep a default selection dynamic.
  Check again before starting each new conversation, including manual runs.
  If the route is now restricted, start nothing, record the refusal and actual
  model in run history, and pause the schedule. Show why on its row. Keep its
  prompt and cadence editable. After correction, require explicit resume at
  the next normal occurrence; do not replay missed runs.
- **Workers and residents.** The agent invokes native Taskfleet directly.
  The selected profile's model wins over a compatible `--model-fallback`
  from the target workspace's `model_fallback`. If neither supplies a Pi
  model, the resolver reads the target workspace's current default, then Pi's
  native choice in the launch directory. Checking the workspace row alone or
  watching the worker pill is insufficient.
  Taskfleet needs a generic pre-launch check for Habitat-originated work:
  pass the selected harness and model arguments in the launch directory to
  a same-user Habitat resolver, and use its concrete selection or return its
  refusal. Habitat resolves native defaults and reads the registry; Taskfleet
  needs no plan list. Carry the check through child launches, retries and
  every resident round, including resumed session choices. Check the actual
  recorded selection, not the parent's current settings. If the check cannot
  run, do not launch. Return a refusal on create or resume and retain it on
  an existing run for the pill. A prompt alone cannot enforce this.
- **Titles, recaps and icons.** Use the registry-derived rule in the shared
  background selector. Use an explicit recap choice if set; otherwise start
  with the conversation route. Check that route *before* ranking candidates.
  On refusal, skip the helper and record why instead of searching other
  accounts. An independently chosen eligible recap model still works. For an automatic
  choice without a conversation (such as an icon), consider only eligible
  candidates. With none, keep the plain title or existing icon and omit the
  recap as applicable. Report the reason at the helper, not as a failed chat.

Switching the parent conversation changes its next turn, not an existing
worker's model or lifetime. Do not cancel or migrate running work. A new
worker can still start on an eligible profile even if the chat is restricted;
conversely, an eligible chat cannot rescue a restricted worker default.

### One refusal

For example, with a synthetic model ID:

```json
{"code":"model_interactive_only","message":"kimi-coding/example is for interactive chat only; choose a model that supports scheduled runs."}
```

Use the same code and one localized sentence naming the actual pair and
required use in the agent error, browser and recorded outcome. Preserve it
through Taskfleet and schedule history rather than collapsing it to a launch
failure. The agent branches on the code, says what did not start and asks
for a suitable choice. It must not promise the work or change defaults.

In AI Settings and the chat picker, mark the plan **Chat only** before
selection and explain which background uses it rules out. Keep it selectable
for chat. In the schedule dialog show what **Default** resolves to and where
it comes from. Explain disabled choices inline and block saving an ineligible
selection, offering an eligible model for this schedule alone or a link to
AI Settings if none is connected. The daemon still checks a stale dialog.

## Questions for the prototype round

- Settings: can someone see the limit before connecting a plan and understand
  what happens if they make it their default?
- Model picker: does the label distinguish changing this chat from changing
  the workspace default without implying that running workers will stop?
- Schedule dialog: can someone spot a restricted inherited choice, repair a
  paused schedule and resume it without changing chat?
- Worker pill: where does a refusal appear if no worker ever started, and can
  someone distinguish a blocked next round from a lost resident?
- Agent message: does it say which model prevented which action, what still
  runs and which choice needs the person's consent, without exposing raw JSON?
