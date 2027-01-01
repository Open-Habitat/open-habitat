# Result: archive this conversation after the reply

`open-habitat agent conversation update --current --archived true --after-turn --json` requests an archive from the live foreground conversation. Habitat waits for Pi to settle and checks that the finished reply is in native history. It then uses the existing archive path without permission to end work, sharing, or wakes. A new input or dialog supersedes the request; an open native question also blocks the archive. Schedule-time refusals include the affected processes, workers, participants and wakes where known. The conversation remains open on failure and shows a reason.

## Proof

The synthetic Pi cases cover waiting for the saved reply, an ordinary Taskfleet wait, both orderings of a competing message and the archive fence, a native open question, named process and wake refusals, changes in work and wakes before archiving, and visible loss after a daemon crash. Contract generation and CLI help checks cover the additive surface. Astra found no additional actionable archive problem.

## Decisions for later review

- Keep the existing `conversation update` verb. The new form requires verified `--current` launch context and cannot carry agreement flags. The skill requires an instruction from the person; the daemon proves context, not what the person meant in prose.
- Keep an archive receipt in the existing conversation annotation. A daemon restart leaves a visible interruption instead of replaying an effect whose original turn it can no longer prove. A manual archive or a later successful request clears the notice.
- Ask for no extra agreement for a plain Taskfleet run wait. Refuse actual running work, sharing and pending wakes; recheck them at archive time. The notice goes in the conversation that stays in the rail, not in a second queue or a new control. Older browser clients receive the unchanged snapshot unless they opt in.
