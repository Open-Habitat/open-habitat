# Result

After a daemon crash, both views show a participant’s waiting message as **Not delivered**. The writer can send it under its original ID, edit it in the message field, or remove it. Starting the agent or writing another message leaves it alone. A planned restart still carries on with messages that were waiting to be delivered.

The daemon claims a resend once and uses the writer’s grant at that press, without carrying forward any rights revoked before delivery. If a crashed write might have reached Pi, the daemon checks native history before it can give back or resend the text. Older pages keep reading shared state without the new row state until refreshed. No experiment switch changed.

## Proof

- 55 focused daemon tests passed across the participant queue, guest routes, shared rules and unsent recovery, including native Pi cases. Four recovery tests also passed with the race detector. The full gateway suite passed.
- Contract validation, all 3,130 web unit/component tests, TypeScript and the generated UI reference checks passed.
- `web/tests/lab-participant-crash.spec.ts` passed. It sends `SIGKILL` to the process containing the synthetic gateway and daemons, reopens both views on the same files, checks Edit and Remove, and starts the agent with the owner’s next message. It presses Send from two writer windows and drops the successful reply; both views end with exactly one copy under the original ID. The lab uses a fake Pi and one Unix UID, not an installed host.
- Astra review confirmed two risks involving uncertain batches and an old-page schema incompatibility. All three were fixed and checked. Verified assessment: `2026-12-27-llm-review-participant-message-waits-after-crash`.

This change covers daemon crashes. It does not change how a Pi-only exit is handled while the daemon stays up. The separate Project View check is blocked on main by an unindexed ADR; filed as `@entirely-fair-join`.

## Changelog

- After a server crash, a participant’s waiting message in a shared conversation is marked Not delivered. Only its writer can send, edit, or remove it.
