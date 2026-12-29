---
created: 2026-12-29
updated: 2026-12-29
type: feature
reporter: jari
status: testing
priority: high
provenance: maintainer
source_ref: taskfleet:01mb014jmycp450p6ha2yvsxnt/question-look
originating_run: 01mb014jmycp450p6ha2yvsxnt
originating_run_kind: spinoff
preparation: ready
---

# Answers on an open question's card read as answers, not as a wall of boxes

## Description

An open question's card is a column of boxes that look nearly the same: a boxed link to a view with a second loose arrow beside it, every answer as a full-width box with a grey line of effect, the recommended one with a green edge and a green word, and a boxed *More information* button. What opens something, what answers for good and what only tells more look alike, and an answer is as wide as the column however short it is. The maintainer asked on 29.12.2026 whether this is the best the card can be and wanted its look prototyped.

The design built in `open-question-page-and-thread` stays: the question's own page and thread, one press answers, the effect line, the recommendation, the order and place of the answers, and answering in one's own words. Only the look and shape are open.

## Acceptance Criteria

- [x] A prototype round shows three different directions for the answers in the production shell, on the card and on the question's own page, with today's look to compare with.
- [x] Every direction handles few, many, long and missing answers, missing effects, no recommendation, linked views, several questions, an answered question and an unsent own answer, on desktop and phone, light and dark, and by keyboard.
- [x] The maintainer has chosen a direction.
- [x] The chosen look is built for the card and the page.
- [x] The question page puts the explanation beside the answers from 760 px of panel width, and the answers below the text and clarifications at narrower widths.
- [x] The answer field uses the same writing tools as the conversation, without commands or turn controls; unanswered drafts and attachments remain accessible.

## Decisions

### Yksi lista · 2026-12-29 · @jari

Direction 1, *Yksi lista*: answers are rows of one card surface, separated by a thin line, with the reply arrow at the end of the row. The views' links and *Lisätietoa* may be light links under the question before the answers.

### Answer motion · 2026-12-29 · @jari

In direction 1, keep the transition animations: the pointer row and pressed row are marked as in the round's video, the chosen answer takes its place with its check mark while the card settles to its smaller height and the cards below follow, and a refused answer opens the list again in the same way.

### Kaksi puolta · 2026-12-29 · @jari

Choose page 2, *Kaksi puolta*: the explanation and answers sit side by side in a wide panel. On the phone, put the answers at the end of the text.

### Sama kirjoittaminen · 2026-12-29 · @jari

Choose field 2, *Sama kirjoittaminen*: keep the conversation's writing tools, not its agent controls. The page and field together are the second round's page 2 and field 2.
