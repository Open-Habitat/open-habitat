---
created: 2027-01-02
updated: 2027-01-02
type: improvement
reporter: jari
status: testing
priority: normal
lane: unlaned
preparation: ready
---

# Arrow up in an empty field takes a waiting message back for editing

## Description

The person, 2027-01-02, translated: "If there is a message in steering, then arrow up should bring it back as something one can edit."

Today arrow up in an empty field recalls earlier messages as copies. While a message waits in the queue above the field, that is the one a person means, and a copy of it is a trap: sending the corrected copy sends both. Taking it back exists as a button on the queue card.

## Decision

2027-01-02: while messages of the person's own wait in the queue, arrow up in an empty field does what the queue card's button does. All of them come back, in order, as the button does it and as Pi's own terminal does. With nothing waiting, arrow up recalls earlier messages as before.

## Acceptance Criteria

- [x] Arrow up in an empty field takes waiting messages back with their attachments and the question they answer; the card goes, and Enter sends the corrected text once.
- [x] A message that the agent has just received is not offered as if it still waited: nothing is sent twice, and arrow up does not put its copy in the field in the same press.
- [x] With text in the field, in an open list, while composing and with modifier keys nothing changes.
