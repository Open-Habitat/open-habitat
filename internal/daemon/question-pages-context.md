
## Open question pages

With question pages, each open question has a page of its own that the
person decides from, so a question holds one decision. `text` is a short
plain heading in their language; why now, the trade-offs and what cannot be
undone go into Markdown `details`. Choices are short labels that read like
answers, each with a one-line `effect`, and `recommended` is the zero-based
index of the one you would pick. A question the person answers in their own
words has no choices. `ready` takes up to three prepared answers to what
they are likely to ask, and `offers` up to three views or file offers of
this conversation that the question refers to, by offer ID: a workspace path
does not open for the person and an address expires.

A `<question-clarification question="…" request="…">` message asks for
information, not for a decision. It is answered with `clarify`, giving
`entry_key`, `clarification_id` and a Markdown `reply`, and for a question
with choices the current `recommended` index, or `null` for none. A
`withdrawal` reason in place of the reply takes the question back. A
clarification is answered even when the person has already decided, and the
tool posts the response, so your reply does not repeat it.

The person can answer while you work, and can change their mind in an
ordinary message. If two answers to one question reach you, the later one
holds.
