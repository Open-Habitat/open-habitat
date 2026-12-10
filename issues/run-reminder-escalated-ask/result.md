# Result

Turn-end reminders omit runs with an escalated `open_ask`. Taskfleet supplies that state in both `run list` and `run show`, separately from `awaiting_input`. The regression test exercises both read paths and checks that working runs and non-escalated asks remain eligible.

## Decisions for later review

- Suppress the reminder rather than replace it with a person-waiting notice: the escalation itself already surfaces the question. If the question expires while the conversation is idle, this change does not add a wake or reminder at expiry; the reminder is only evaluated at turn end.
- Keep ordinary (non-escalated) asks eligible so an agent can start a wait that returns with the question. Leave catch-up and idle handling unchanged.
