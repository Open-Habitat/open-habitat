# The look of the open question card

## Round 1 and decision

`design-system/prototypes/rounds/2026-12-29-question-card-look-1/` compares three ways to make the answers read as answers: **Yksi lista** (rows of one surface), **Sanan mittaiset** (buttons as wide as their words, the effect below) and **Suositus edellä** (the recommended answer is a full action in its own place). `NOTES.md` there has the costs, the height of every case against today's, the calls that open any state and what the implementation needs.

Recommendation: **Yksi lista**. Its shape holds for two short answers and for three that wrap, and nothing moves when the recommendation changes. For the case that prompted the round the card is 183 px tall against today's 279 px in the panel, and 215 against 298 on a phone. Long answers take about as much room as today in this direction and more in the other two.

The maintainer chose *Yksi lista* and approved *Lisätietoa* as a link. The implementation uses the same answer rows on the card, the question page and the read-only shared view. An answer leaves only the chosen answer and its check mark; a second press cannot answer the next card as it moves up. The motion respects reduced-motion preferences.

## Prototype verification

The round's page was opened as a Habitat view, in a sandboxed frame under the view policy, at 390, 760, 900 and 1280 px in both themes: every direction and case on the card and on the question's page, answering, the double press, asking, the unsent own answer, keyboard order and focus, and 44 px press areas on the phone. `check-round.mjs` passes. The pictures were read by eye.

The prototype does not draw forced colours, the read-only shared view or the offline card. These are implementation states.

## Implementation verification

Compared 42 direction-1 and implementation pairs at 390, 900 and 1280 CSS px, light and dark, at device scale 2, and inspected three stills of the settle. The shared rows are the same on the existing question page; its surrounding content and layout are unchanged. Checked the updated Explain cards in Finnish on the phone-width layout and in English on desktop.

The open-question and multiplayer browser specs passed all 64 cases. They cover keyboard order and focus rings, touch target size, forced colours, long German, Chinese and Japanese answers, shared read-only rows and connection loss. The double-press test places the next enabled row under the pointer and proves that repeating the press sends the second answer only after the guard expires. Six motion, guard, panel and sharing cases passed three times with 4× browser CPU throttle and up to 250 ms reply jitter. `scripts/test-web-fast.sh` passed along with the UI reference and locale checks. No physical phone or screen reader was used.

## Changelog

Open questions now show answers in one list, with links above and only the chosen answer left after you respond.

The question’s page now puts the explanation beside the answers in a wide panel and below the text on phones. Write, dictate or attach files in the answer field without sending a command or stopping the agent.

## Round 2: the question's own page in a wide panel

The maintainer on 29.12.2026, translated, about the question's own page in a wide panel:

> Look also at the widening of the buttons here. This too must be prototyped.

> Have I already mentioned the uneven widths of the buttons and fields here? This must be prototyped and fixed.

> The message field here does not have the usual buttons: dictate, attach; the commands' autocompletion does not work, and so on. Let us prototype whether it is exactly the same here or limited in some way.

`design-system/prototypes/rounds/2026-12-29-question-page-2/` keeps round 1's choice (*Yksi lista*, light links, the transition) and asks for two separate choices:

1. The page: **Yksi palsta** (one column of at most 600 px), **Kaksi puolta** (text on the left and answering beside it from 760 px of panel, one column below that) or **Vastaukset alhaalla** (the answers stay at the panel's foot).
2. The field, switched with *Kenttä* in every direction: **Sama kenttä** (the conversation's field as it is), **Sama kirjoittaminen** (dictation, attachments, skills, files and growth, nothing that steers the agent) or **Kevyt** (one line with dictation that opens into the second).

The maintainer chose **Kaksi puolta** and **Sama kirjoittaminen**. The first is the only one that gains from the width: the explanation and the answers are in sight together, and in a narrow panel it is the one column. The second has everything a text is made with; the whole conversation field would add an Escape that stops the agent and commands that leave the question open.

`NOTES.md` there has the costs, the widths, every control of today's message field for each alternative, the calls that open any state, the implementation list and what changes in the card being built now. One item of that list is on the host: an answer that begins with `/` is refused today as an invalid request, although an answer can never run as a command.

### Verified

The page was opened as a Habitat view, in a sandboxed frame under the view policy, at 390, 760, 900, 1280 and 1920 px in both themes, with every case in every direction and the field's cases in every field. The text, the answers and the field share their edges at 390, 420, 600, 900 and 1200 px of panel; today's page is measured beside them and its field is 672 px under a list of 867 px at 900. Answering, the double press, Enter, asking, an answer that is a question, unsent words, an arriving reply, dictation, an attached picture, the skill list, keyboard order and focus were exercised. `check-round.mjs` passes. The pictures were read by eye.

Not verified in the prototype: a real phone and its keyboard, a screen reader, high contrast, the read-only view of a shared conversation or an offline page.

### Implementation

The page follows the panel width, not the viewport. It puts the explanation and clarifications before the answers in keyboard order at every width. The answer and clarification fields use the production Composer; the conversation’s field keeps its draft while it is parked. Skills insert their names as text, and a leading slash is delivered in a question reply block, not run as a command. A preset answer or a withdrawal leaves unsent words and attachments available to move into the conversation draft.

Compared 24 pairs at device scale 2, at panel widths 390, 600, 900 and 1200 px, in both themes, with the field closed, with an attachment, and with the skill list open. The left image is the approved round; the right runs the production question page and Composer in the same synthetic scene. The browser check measures the text, answer and field edges at 390, 420, 600, 900 and 1200 px, checks both sides of the 760 px breakpoint, and scrolls the explanation without moving the wide answer column.

### Implementation verification

- The 88 ordinary cases in the focused question, composer, dictation and multiplayer specs passed, including targeted reruns of draft preservation and hover/press on the rebased branch. Those checks include keyboard focus, the read-only and offline views, forced colours and reduced motion. A real phone and screen reader were not used.
- Ten focused scenarios passed twice at `OH_CPU_THROTTLE=2` and `OH_REPLY_DELAY_MS=250`, with the existing timeouts: field ownership and dictation, attachments and literal slash text, question-shaped answers, draft transfer and refusal, focus restoration, the settle and double press. Some longer journeys at 4× reached the existing overall time limit.
- `scripts/test-web-fast.sh` passed 3,238 checks. Generated contracts, the UI reference and the changed catalogs were checked. The daemon test captures the exact reply block delivered to Pi and also proves that the same slash text is refused for an ordinary quote.
- Sixteen composer lab cases passed. The status-loss test expects the disabled button to still be a steering button; it failed at the same assertion twice on clean `main`. It was filed separately as `lab-composer-lost-status-send-mode` without changing the test.
