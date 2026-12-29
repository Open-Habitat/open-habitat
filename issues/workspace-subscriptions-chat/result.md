# Slice 1: workspace sign-ins

**Incomplete. Do not merge or enable.** The working branch has the narrower scope, v1 contract, withheld experiment, and tested checkout, record and transport components. It does not have a production assignment writer, sign-in flow, launch fence or UI. Nothing connects these components to live credentials or inference.

## Decision and routes to close

The conductor decided that Habitat transfers may keep working when both conversations use the same sign-in. Different sign-ins refuse in both directions. An unproved or superseded source cannot authorize a transfer. In particular:

- `sendAgentMessage` validates its source but the receiving Pi performs the turn. `follow-up` can start even a stopped recipient. Check both proven routes before inspecting quotes, admitting a message or starting its recipient. Test a running and a stopped personal recipient, and successful same-sign-in delivery.
- `arriveByLink` prepares a browser draft from a text link with no proof of its source conversation. The link needs verified provenance; its target or the current tab cannot stand in for the source. Keep a refused transfer out of the composer and outbox.
- Handoff, app/agent history copies, quoted replies, restored held messages and other Habitat actions carrying text need the same check before reading or copying inputs. Generic shell access to other files, environment and credentials by the same Unix user remains outside the promise.
- The installed nested `pi` wrapper loads the Claude bridge, model-key and Taskfleet extensions on ordinary starts. Do not inherit this unmodified in an assigned launch. The browser terminal's tmux path and Pi's shell tool need separate checks; the launcher environment alone is not proof of what either child sees.

## Evidence so far

- Contract inputs, refusals and generated fingerprints checked. The web static, type, unit and component checks passed (3,222 tests); this is not browser-path evidence.
- Focused Go cases distinguish a registered linked worktree from a second clone using the same remote; reject a redirected `commondir` and a replaced checkout. Private record tests distinguish personal from new workspaces and reject ambiguous/corrupt state. Transfer policy tests cover both directions and the same sign-in, not live recipients.
- The pinned native Pi `AuthStorage`, refresh helper and Codex SSE client sent A/B/A with B working during A's refresh. The checked path saw one refresh for A. Twelve serial repeats with loopback reply jitter passed; this did not exercise browser throttling. Wrong payer or principal did not overwrite the store; wrong reconnect, failed refresh, expiry, substituted bearer or destination and a redirect did not send a turn to another endpoint. Fixture verification is an independent synthetic token-to-identity map, not a claim about a real ChatGPT token or bill.

## Before enabling

The pinned device login's exposed account identifier alone does not qualify a real paying workspace and principal. Use the real attribution/refresh trial in the parent result, with provider permission. Do not treat decoding an access claim or a successful completion as payer verification.

**Operator note:** the supported upgrade path advances releases; there is no supported binary downgrade. Manually restarting an older binary against a home with saved assignments is unsafe: it ignores the new state and can freshly open the same workspace with the original login. Do not downgrade against an enrolled home. Keep the affected daemon stopped during recovery and restore a capable release before reopening it. Out-of-service steps are not a mechanical rollback fence. No real enrollment should be enabled on this work until an old daemon's refusal is proved independently of the new daemon.

Still to build and verify: browser → gateway → daemon → pinned Pi, per-workspace fencing of all managed senders, durable conversation provenance, draft and new-clone flow, nested native tools, and the settings/composer UI. No product screenshots or Astra/Fable acceptance review were produced.

## Changelog

None yet; this branch enables no user-facing feature.
