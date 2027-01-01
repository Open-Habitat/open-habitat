---
created: 2027-01-01
updated: 2027-01-01
type: improvement
reporter: jari
status: in-progress
priority: normal
related: ['@server-browser-hard-to-find', '@browser-card-loses-its-button', '@shown-place-goes-unnoticed']
preparation: ready
lane: unlaned
---

# The browser's button shows when the agent waits for the person there

## Description

When the agent needs the person in the server browser, it writes something like "go to the browser panel and sign in". Users at a pilot installation ask what the browser panel is (31.12.2026). The button in the strip of places looks the same whether the agent is waiting there or not.

The person who passed this on suggested that the icon could pulse while the agent waits. The maintainer agreed: a movement that says that something here needs you.

Two neighbouring things exist and do not cover this. The card in the conversation has a button that opens the browser (`browser-card-loses-its-button`), but the person may be looking elsewhere. The agent can point out a place when it is asked where something is (`shown-place-goes-unnoticed`), but that is one moment and not a state that lasts as long as the wait.

## Next action

A prototype round on how the browser's button shows that the agent is waiting for the person there, on a wide screen and on a phone, where the strip may not be in view.

## Constraints

- The signal is on only while the agent really waits for the person in the browser, and ends when they have done it or the agent goes on. A signal that stays on teaches people to ignore it.
- It works without movement too: with reduced motion, and for somebody who cannot see the movement, the state is still shown and named.
- Pressing it leads to the page that waits.
- Agent texts use the name that the button has in the person's own language.

## Acceptance Criteria

- [ ] The maintainer has chosen a direction from a prototype.
- [ ] While the agent waits for the person in the browser, the way there stands out in the strip and on a phone, and returns to normal when the wait ends.
- [ ] The state is readable with reduced motion and by a screen reader.
