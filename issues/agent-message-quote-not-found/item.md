---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
preparation: ready
lane: unlaned
closed: 2026-12-24
---

# Quoting a sent agent message is refused with quote_not_found

## Report

From a production deployment, anonymized. An agent sent a message to another conversation with `agent message create --delivery follow-up`; the reply was `agent_message_sent`, state `pending`. A few minutes later it sent a second message there with `--quote` set to the first reply's `message_id`.

**Expected:** the second message quotes the first, as the agent guide says.

**Observed:** `quote_not_found` with "daemon refused personal operation; inspect input and native state; do not replay uncertain work". The same message without `--quote` was accepted. Whether the first message had been delivered was not checked.

## What the code says

Read from the code, not reproduced. Delivery does not matter: `sentAgentMessageResult` accepts `pending` and `held`. `agentQuote` (`internal/daemon/agent_message_linux.go`) looks the ID up only in what the sender's own bash results printed, on the current branch, and refuses when it cannot read the typed result there:

- the command filtered the result (`jq`, `head`, `grep`), so the full object is not in the history;
- the command printed another JSON object before it. Only the first object in the output is decoded, so a second send, or any `--json` command before the send, hides the message;
- bash cut the output, or the send is on a branch that was left.

The first two are the likeliest; the report does not include the command. The same reader makes the message card in the browser, so the card is missing in the same cases.

## Acceptance Criteria

- [x] A sent message is found also when the command printed other text or JSON objects before or after it, and when one command sent several messages: each can be quoted.
- [x] The browser draws the message in those cases too, by the same reader.
- [x] `quote_not_found` has an error text of its own: nothing was sent, the ID was not found among the messages this conversation sent or received, a filtered result is the usual cause, and the message can be sent without `--quote` with the same key.
- [x] The agent guide and skill say that a waiting message can be quoted and that the result must be printed whole.
- [x] An ID the conversation did not send or receive is still refused.
