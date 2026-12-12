# Pi reload in a Habitat conversation

`/reload` is a localized browser command in the composer. It refuses to interrupt a turn, asks before stopping native background jobs, and leaves them running if cancelled. Once Pi reloads, the composer reads Pi's new command inventory; the conversation stays in the same process and session.

The daemon rechecks the managed launch decision using the held working directory and current saved trust. A saved denial or an unreadable store cannot authorize reload. The companion also verifies the effective native session and working directory before using `ctx.reload()`. It retains the launch-only membership record inside Pi without passing it to tools, and a reload is not reported as done until the approval runtime is restored. Confirmed job stops are recorded by native identity and start time so a later restart does not wake work the person stopped.

## Decisions for later review

- **Conductor decision: managed launches only.** Outside that policy, Pi's native `project_trust` hooks can veto even a saved `true`. Reload skips those hooks, so Habitat refuses there and directs the person to a new conversation. Re-running user extensions just to decide whether to reload would change the authority check; changing Pi or overriding the normal launch decision was not needed.
- **Only reload a running child.** If a conversation rests, wake it normally first. Starting a child on behalf of `/reload` would be a different operation and does not preserve a live runtime.
- **Confirm only native jobs that reload stops.** Taskfleet workers are separate processes and are not stopped. Confirming authorizes the stop even if Pi later fails to finish rebuilding. A lost reload acknowledgement is uncertain and is never retried automatically.

## Evidence

- Pinned Pi 1.10.0 device suite: 21 passed. Its production-command probe writes a skill while Pi is open, exercises refusal/cancel conditions with a real pi-processes job, then sees the new skill and invokes its body through the same session. Separate turns check nested per-call approvals, a full-rights revocation whose message was lost after reload, and catch-up before the first turn of a resumed conversation.
- Focused race-enabled Go checks cover the real Pi permission path, fresh distrust and an invalid trust file, held-message delivery on the same child, and branch handling of confirmed job stops. Focused gateway and contract checks also passed.
- Web static/unit/component checks passed. The host-backed browser spec passed three repetitions with two workers: busy refusal, the job confirmation and cancel path, a fresh menu in the same conversation, and Explain mode blocking the lasting action. The Explain card was inspected in Finnish and English at 1440 and 390 CSS pixels.
- Critical independent review (Claude Fable 5.2 and GPT-6 Astra) and assessment: five findings fixed, none deferred. The full daemon package run was stopped in favor of the scoped race checks. No clean gate, production deployment, or live installation was used.

Logs, the review and assessment, and the synthetic Explain screenshot/HTML pairs are under `/var/tmp/agent-keep/habitat-pi-reload/`.
