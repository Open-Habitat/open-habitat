---
created: 2027-01-02
updated: 2027-01-02
type: bug
reporter: jari
status: in-progress
priority: high
related: ['@unsent-question-answer-locked', '@answered-question-lingers', '@open-question-card-look']
lane: unlaned
preparation: ready
---

# An own answer that was delivered stays in the panel as unsent, and goes twice

## Description

On 0.8.1, 2027-01-02, a person answered an open question in their own words from its page. They had to open *More details* and scroll to reach the field. After *Send answer* the question did not go away. It stayed in the side panel, and then offered *Move to the message field*. They pressed it and sent the text from there.

The native history shows what happened: the answer had been delivered at the first press, with its tie to the question. 33 seconds later the same words arrived again as an ordinary message, while the agent was already carrying out the answer. So the panel said that text was unsent which had been delivered, and led the person to send it twice.

Likely place, not proven: an own answer is kept as a draft with a pending send until it is confirmed. When the question closes first, `BrowserConversation.tsx` lists the draft among `missingQuestions` as an unsent one, without looking at the pending send. The safe keeping of a draft that truly did not go (`unsent-question-answer-locked`) must survive.

The person, translated: "It could be possible to give one's own answer right there, without opening the details. I would like it to work faster and brisker: when you press the answer, it disappears from the right-hand panel and does not stay floating there."

## Decision

2027-01-02:

- The own answer is written on the question's card in the panel: the row *Own answer* is itself the field, one line that grows as one writes. The page with details keeps its field too, and the text is the same in both.
- A sent answer leaves the panel at the press, an own one like a chosen one. The panel moves on to the next question, or closes when there is none.
- It comes back only when it is known that it did not go. While that is not known, the conversation says so in its ordinary way; nothing offers to send it again.
- The answer and clarification fields need no lines that restate the labels,
  buttons, key behavior, or whether the question closes, including when an
  attachment is present. Keep warnings that prevent a mistake, such as an
  answer that looks like a question for the agent.

## Acceptance Criteria

- [ ] One can answer in one's own words from the card: press the row, write, send. No details, no scrolling, also on a phone with the keyboard open.
- [ ] After *Send* the question is gone in the next frame, idle or working, with a slow server and a slow history read, from the card and from the page.
- [ ] A delivered own answer is never offered as unsent, whichever of the closing of the question, the receipt and the history arrives first.
- [ ] An answer that was refused, lost or overtaken by another tab comes back with its text and attachments, once.

## Decisions

### 2027-01-02T08:21:34Z · @jari

(via conductor) 2.1.2027, translated: the line under the answer field ("The answer closes the question. Enter starts a new line.") is needless information and explanation. It goes, with its like.
