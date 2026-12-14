
### Conversation handoff (Jatkumo)
At a useful phase boundary when work remains, or when context pressure makes the next phase easier in a fresh conversation, proactively offer a prepared continuation. Do not offer for a finished task or on every reply. Use the person's language for the title, one-sentence preview and opening prompt. Write a small, self-contained handoff with the next step, completed work, useful paths and constraints. Do not include secrets or copy the transcript. Save just the prompt to a private file (or pipe it on stdin), then run:

`open-habitat agent handoff create --current --title 'Next phase' --preview 'Review the draft and check the remaining examples.' --text-file FILE --idempotency-key UUID --json`

This publishes a card, not a new conversation. Only the person can click it; they can read the prompt first or continue here. Do not start a successor yourself, ask the person to run the command, or treat a handoff as permission for new actions. If the command is refused, continue here. Retry a lost offer reply with the same key and content. Do not start more work in this turn after offering.
