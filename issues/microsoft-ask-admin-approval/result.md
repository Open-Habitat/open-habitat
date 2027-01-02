# The agent handles the administrator's approval: prototype round 2

Waiting for the maintainer's choice. Round: `design-system/prototypes/rounds/2027-01-02-ask-admin-2/`. Its `NOTES.md` has the comparison, the implementation list and what the agent's guide must say. Round 1 (`2027-01-01-ask-admin-1`) gave the person a message to send; its *Koodin alla* is here as the comparison.

The axis is where the agent comes in and where the matter goes on from there:

1. **Ikkunasta** (recommended): a button under the sign-in code hands the matter to an agent in a new conversation. When the account is connected, that agent tells the conversation where the work stopped.
2. **Keskustelussa**: the agent that needs the account gives the code, handles the request and goes on, all in one conversation.
3. **Kortilla**: the unfinished connection is a card in Settings that carries the agent's question and shows when it returns.

Recommended because people get stuck in the sign-in dialog, and only direction 1 offers help there. Direction 2 needs the same guide and command, so build those first and add the button on top.

Every direction asks who the administrator is once, shows the whole message before asking to send it, and sends nothing without the person's answer. All also cover no connected mailbox, no reply, a question back, a narrower level, a refusal, the person being the administrator, sending it oneself, and no agent available.

## What the directions assume of the host

- Exists: an agent's device-code sign-in at a chosen level, saving a mail draft, open questions, wakes, messages between conversations.
- Missing for all: a command that gives the agent a level's approval link, application ID and permissions in words; a message box in replies that wraps prose and copies it whole.
- Missing for 1: the button, which cancels the browser's sign-in before it starts the conversation.
- Missing for 3: the unfinished connection stored on the server, with a state the agent keeps up to date.
- Habitat cannot see that approval was given. The agent knows it from the reply or the person; the sign-in is the proof.

## Questions for the maintainer

1. Which direction? Recommended: Ikkunasta, built on the shared agent parts.
2. Is a sign-in code in a conversation acceptable? Directions 1 and 2 need it, and it resembles a known phishing trick. Direction 3 keeps the code in Habitat's own dialog.

## Checks

The shared build and round check pass (76 captures). The round's own check passes in a sandboxed frame with Habitat's content policy: every moment and each direction by hand at 390 and 900 px in both themes and at 760, 1280 and 1920 px in one, the other courses by hand at 390 and 900 px, keyboard and focus, and every visible control in eleven moments. Nothing was tried with a real Microsoft organisation, so the first acceptance criterion stays open. No product code changed.

## Changelog

None for the prototype.
