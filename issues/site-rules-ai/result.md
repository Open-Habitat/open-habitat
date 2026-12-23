# Result: AI routes and personal API keys

Two rules in the shared catalog. `ai.providers` is `"all"` or a set of route IDs, where a subscription and an API key of the same service are separate routes. `ai.own_keys` turns personal API keys off. Both can be declared in `site.json` or changed on the default-off Rules page. They pause and never delete.

New work on a paused route is refused with `capability_off`, the reason and a model the person can use now. This covers messages, new conversations, handoffs, manual compaction, scheduled runs, Taskfleet workers, recaps, icon suggestions and Antigravity. The browser's conversation Pi also checks before a run it starts itself, such as a finished process or a wake. A running turn finishes. A scheduled run is skipped and the schedule stays active. New sign-ins, personal keys and site key copies are refused; cancelling and removing stay possible.

The gateway holds one lock across an AI rule edit, the site key and the onboarding suggestion, and refuses a change in either direction that strands the other. When `site.json` causes the conflict, the key is not given out, the suggestion is dropped and both administrator pages say what to repair.

A snapshot from an earlier release stays readable, with the new rules at their defaults. A missing or invalid snapshot on a rules-aware site pauses AI use.

## Trial

1. Apply the candidate with the approved `host plan` and `host apply`, turn on **Rules settings page**, and open **Rules**. Check Finnish and English, light and dark, and a 390 px window.
2. As a second person with a Claude subscription, start a long turn. Allow only the OpenAI routes. The turn should finish and the next message should name an OpenAI model. Settings › AI should show Claude as paused. Restore the default and continue the same conversation without signing in.
3. Repeat with a schedule on a Claude model: the run is listed as skipped, and the next one after the rule is lifted runs.
4. With a background process running in a Claude conversation, narrow the list and let the process end. The conversation should say that the turn was not run.
5. Store a site AI key, then try a list without its service, and a site key outside the list. Both should be refused. Declare such a list in `site.json` and check the repair notice.
6. Turn personal keys off with the site key in use. The site key works; a personal key shows as paused and can be removed.

## Limits

- These are product rules. A native client in a shell, including a Pi the person starts in a terminal, is not stopped, and the key proxy still accepts the person's token from such a client.
- A message already queued in a running turn is part of that turn.
- A ChatGPT sign-in approved within two seconds of its route being excluded is stored, but paused.
- Without the key proxy, a site key copy from an earlier release counts as personal until the gateway has marked it. That takes up to a minute, or about ten minutes for a person it could not reach.
- A release that dropped a route ID would make a stored list invalid, so route IDs are not removed from the registry.

## Decisions for later review

- **The saved default model is not rewritten.** While a rule pauses it, Habitat shows and starts new conversations with a stand-in, chosen in the order used when a key is removed. Rewriting the default was the alternative; the person would not get their own choice back when the rule is lifted.
- **Plans that connect with a key count as subscriptions**, as Settings groups them. `ai.own_keys` concerns only keys billed by use. Such plans are limited with `ai.providers`.
- **All new input on a paused route is refused, steering included.** Steering could have counted as part of the running turn, but it is a new instruction to a paused model. Stop still works.
- **A skipped scheduled run does not pause the schedule.** Pausing it, as for chat-only models, would need the person to resume it after the rule is lifted.
- **Antigravity runs only when all routes are allowed.** It is not a registry route, so no list can name it.
- **A Claude Code worker counts as the Claude subscription** unless its endpoint is a registered plan. An unregistered endpoint is refused under any list.
- **The key proxy's configuration is unchanged.** Dropping paused keys from it would also stop native clients that use the token, but would need a proxy reload on every apply.

## Evidence

GPT-6 Astra raised five defects. An independent verifier, Claude Fable 5.2, confirmed those fixes and raised three more. All eight were real and are fixed; the first fix was later narrowed so that the answer to the gateway stays as it was; five have regression tests. The verifier did not see the last three fixes.

Race-enabled Go suites pass for the rules, broker, host, site key, gateway, CLI and integrations packages. The daemon package passes except `TestScheduleWillNotSendOnSubstitutedPiModel`, which fails the same way on main and is filed as @schedule-substitution-test-fixture. A test in the pinned Pi 1.11 shows that a paused run sends no model request and that a started one finishes. Contracts, the web suite and all 23 rules browser cases pass, in Finnish and US or UK English at 1440 and 390 px. Two cases per size and language cover AI routes and personal keys.

No installation was changed and no live trial has been run.
