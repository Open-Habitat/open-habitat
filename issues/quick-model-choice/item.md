---
created: 2026-12-25
updated: 2026-12-26
type: improvement
reporter: jari
status: testing
priority: normal
related: ['@schedule-model-saves-on-pick']
lane: model-list
preparation: ready
provenance: chat
source_ref: chat:2026-12-25/quick-model-choice
lane_seq: 20
blocked_by: ['@own-model-list']
---

# Choose a model and its thinking level quickly, without scrolling

Choosing a model happens in many places: the message field, a new conversation, a workspace's default, AI settings, schedules, a continuation, recaps. The lists have grown long, so a person scrolls to find the few models they use, and the thinking level is a separate step below the list (maintainer, 25.12.2026).

## Next action

Implement the browser half on top of @own-model-list. The chosen prototype is the specification: `design-system/prototypes/rounds/2026-12-26-mallin-pikavalinta-4`, version 1, *Karsittu*; its `NOTES.md` lists what rounds 1 to 4 need (points 4, 5 and 8 to 10 are the browser's).

- One picker everywhere: the message, a new conversation, a workspace's default, a schedule and its fallback.
- The page Settings › AI › Models with the two lists side by side, reached with the picker's pen; going back keeps the draft.
- A new version is one row and one press, also in the picker, with undo.
- Short words for what a model suits, speed and use as bars, in every language, and the Explain cards that take over what the page no longer says.

It goes behind a switch of its own in experimental features.

## Acceptance Criteria

- [x] The maintainer has chosen a direction from a prototype.
- [ ] The two or three models a person uses are chosen with a level without scrolling, on a computer and on a phone.

## Decisions

### 2026-12-25T10:43:50Z · @jari

(via conductor) 25.12.2026, on round 1: the table of all models is out ("plain silly"). A person should be able to set somewhere which models are offered at all, because today's list is horrible. Only the basic models show, with a choice like "more" or "all models" behind them. Riff on this once more.

### 2026-12-26T05:01:22Z · @jari

(via conductor) 26.12.2026, on round 2: direction 2, Oma, is chosen. The person makes the list; nothing in it changes by itself. To riff on once more: the thinking-level text at the right edge of a row, beside the model's name, and the angle in it are odd. Setting a model's default thinking level belongs in the place where the list is edited. That place should be thought out anew altogether; now it is too much an afterthought. The basic models a new list starts with are without Haiku.

### 2026-12-26T12:59:05Z · @jari

26.12.2026, round 3: **Työpöytä** is good. Next to riff on: the texts and details like them, so that there is no needless explaining.

### 2026-12-26T15:38:10Z · @jari

26.12.2026, round 4: **Karsittu**.

## Comments

### 2026-12-26T15:38:10Z · @conductor

Taken with the choice, open to the maintainer's change:

- A new version can be taken into use straight in the picker, with undo beside it, and a schedule has a thinking level of its own, as the round recommends.
- *Pidä vanha* is remembered in the account preferences and not in the browser, against the round's recommendation: the maintainer uses several computers and has just found it a fault that each of them remembers separately (@read-position-across-devices).
