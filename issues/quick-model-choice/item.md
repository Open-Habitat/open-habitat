---
created: 2026-12-25
updated: 2026-12-26
type: improvement
reporter: jari
status: open
priority: normal
related: ['@schedule-model-saves-on-pick']
lane: unlaned
preparation: pending
provenance: chat
source_ref: chat:2026-12-25/quick-model-choice
---

# Choose a model and its thinking level quickly, without scrolling

Choosing a model happens in many places: the message field, a new conversation, a workspace's default, AI settings, schedules, a continuation, recaps. The lists have grown long, so a person scrolls to find the few models they use, and the thinking level is a separate step below the list (maintainer, 25.12.2026).

## Next action

A prototype round on how a model and its thinking level are chosen easily and quickly, without scrolling to the ones a person wants. It covers the shared list and shows it in at least the message field, where it is used most, and a schedule.

## Acceptance Criteria

- [ ] The maintainer has chosen a direction from a prototype.
- [ ] The two or three models a person uses are chosen with a level without scrolling, on a computer and on a phone.

## Decisions

### 2026-12-25T10:43:50Z · @jari

(via conductor) 25.12.2026, on round 1: the table of all models is out ("plain silly"). A person should be able to set somewhere which models are offered at all, because today's list is horrible. Only the basic models show, with a choice like "more" or "all models" behind them. Riff on this once more.

### 2026-12-26T05:01:22Z · @jari

(via conductor) 26.12.2026, on round 2: direction 2, Oma, is chosen. The person makes the list; nothing in it changes by itself. To riff on once more: the thinking-level text at the right edge of a row, beside the model's name, and the angle in it are odd. Setting a model's default thinking level belongs in the place where the list is edited. That place should be thought out anew altogether; now it is too much an afterthought. The basic models a new list starts with are without Haiku.

### 2026-12-26T12:59:05Z · @jari

26.12.2026, round 3: **Työpöytä** is good. Next to riff on: the texts and details like them, so that there is no needless explaining.
