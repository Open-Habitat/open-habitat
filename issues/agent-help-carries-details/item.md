---
created: 2026-12-25
updated: 2026-12-25
type: improvement
reporter: jari
status: testing
priority: normal
preparation: ready
lane: agent-guides
lane_seq: 10
---

# The agent commands' help carries the details of each act

The agent CLI's skill carries exact details of single commands (input fields, state values, what a refusal means, how to recover) because the commands' own help does not say them. A copy in a guide goes stale, and an agent in the middle of an act looks at `--help` first.

- [ ] Each command's help says what an agent needs to do that act and to read its reply: the fields of a JSON input, the values of a state in the reply and what each means, what a lost or partial reply leaves, and whether `--dry-run` previews or refuses.
- [ ] Help stays quick to read: a line on what the command is for, flags, an example, and the details under short headings after them.
- [ ] `section update` and `wake create` say the same as the guide about where a reply lands.
- [ ] One command lists the site's shared API services with what a caller needs, so that an agent need not talk to a socket by hand.
