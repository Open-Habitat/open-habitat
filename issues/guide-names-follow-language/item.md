---
created: 2026-12-25
updated: 2026-12-25
type: bug
reporter: jari
status: fixed
priority: normal
preparation: ready
provenance: chat
source_ref: chat:2026-12-25/guide-names-follow-language
closed: 2026-12-25
---

# Agents name the rail's sections in Finnish whatever the person's language

The guide every agent gets at launch names the rail's sections and some controls in Finnish (*Sinun vuorosi*, *Hiljaiset*, *Nosta*), whatever language the person uses. The daemon knows the person's language but does not tell the agent. An agent serving a Japanese or English person can then name a section the person does not have on their screen.

## Next action

- The shipped agent guides (the environment guide, the agent skill, its companions, command help) use the English names with the command values (`yours`, `running`, `quiet`).
- At launch the daemon adds one short part, *The person's interface*: the language and what the three sections are called in it. The names are the web interface's own; a test fails if the two differ, in every shipped language.
- Without a stored language, the part says it is not known.
- A language changed during a conversation takes effect at the next launch of Pi.

It is built together with the rewritten guides, not before them.

## Acceptance Criteria

- [x] For each shipped language the launch text names the sections as the interface does.
- [x] No Finnish interface names remain in the shipped English guides, apart from words the agent has to recognise in what a person says.
