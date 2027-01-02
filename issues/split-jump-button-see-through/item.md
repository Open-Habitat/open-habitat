---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: testing
priority: normal
preparation: ready
---

# The two-part jump button lets the text show through

At the bottom of a conversation, the two-part button *Seuraava lukematon · n | Loppuun* (next unread, to the end) has no background of its own: the reply's text shows through it, and neither the button nor the text can be read (maintainer, 2.1.2027, v0.8.0, dark theme, with a screenshot).

Cause: the single button is drawn with `presentation="floating"`, which gives it an opaque ground. The two halves in `.ah-conversation-split` (`web/src/components/Conversation.tsx`, `components.css`) are not, and the split itself sets only a radius and a shadow.

Expected: the button is opaque in every theme and in every state (rest, hover, pressed, focus), like the single one, and looks like one control.
