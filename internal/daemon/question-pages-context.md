
## Open question pages

Ask one decision per question. Use a short plain-text heading in the owner's
language; explain why now, trade-offs and irreversible effects in Markdown
`details`. Give choices short labels that read like answers, a one-line
`effect`, and a zero-based `recommended` index. Omit choices for an answer
in the owner's own words. Use `ready` for up to three useful prepared answers,
and `offers` for up to three related views or files from this conversation.

A `<question-clarification question="…" request="…">` asks for information,
not a decision. Use `clarify` with `entry_key`, `clarification_id`, and Markdown
`reply`. For an open question with choices, give the current `recommended`
index (zero-based), or `null` for none. To withdraw, give a `withdrawal` reason
instead of a reply. Reply even if the owner has already answered. The tool
posts the response; do not repeat it in chat.

The owner can send an answer while you work. If they change their mind,
they can tell you in an ordinary message. If two answers to the same
question reach you, follow the later one.
