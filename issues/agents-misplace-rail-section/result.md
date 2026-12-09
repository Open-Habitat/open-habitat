# Implementation result

Implemented option 1 from the [analysis](analysis.md). A settled reply defaults to **Käynnissä** when the daemon can verify its own live wake-on-exit wait. When the wait ends or cannot be verified, the normal **Sinun vuorosi** default applies. The agent's explicit choice and the person's marks remain in control. No reply text is inspected.

## Decisions for later review

- **First slice:** infer from a verified waking wait, not every owned live Taskfleet run. Run ownership is useful for attribution, but it doesn't promise a follow-up. This leaves uncovered workers and some older ordinary jobs on the current rule.
- **Real questions:** preserve native question precedence and use the existing `yours` choice for prose requests instead of classifying text or requiring a tag on every turn. That reduces routine agent work but cannot guarantee that an unmarked prose question remains in **Sinun vuorosi**. Reassess coverage before widening the default.
- **Location:** derive from existing observations and apply in the rail projection rather than persisting a second kind of section choice. Distinguish an unavailable observation (normal default) from a snapshot that crossed settlement and has not yet sampled the reply (wait for the next snapshot), to avoid announcing a progress reply prematurely.
- **Exit notification:** require a wake on both success and failure instead of counting one-sided notifications. Keep verified Taskfleet waits across turns; ordinary jobs from earlier turns do not count as positive evidence.

## Checks and review

Focused daemon (including the pinned Pi bridge/wake and host-context tests), CLI, web and contract checks passed. The host-backed `agent-section.spec.ts` journey covers a held progress reply and the reply after the wait wakes the agent. The initial wider daemon run was stopped in favor of a focused rerun on the revised code. No production session or installation was changed.

Routine independent review and finding assessment covered the daemon observation, snapshot contract and rail state. The findings about settlement ordering, Nosta, and positive wake evidence were addressed in this change. No issue was filed.
