---
created: 2026-12-14
updated: 2026-12-14
type: bug
status: fixed
priority: low
provenance: chat
source_ref: taskfleet:01m9skrr04jtjb8p1vw9w4k2fn/bug-report:finnish-read-divider-singular
originating_run: 01m9skrr04jtjb8p1vw9w4k2fn
originating_run_kind: spinoff
preparation: ready
lane: unread-navigation
closed: 2026-12-14
---

# Finnish read divider uses the plural for one message

## Description

In the Finnish interface, return to a conversation with exactly one new message and leave the end of that message visible until its unread mark clears. The divider remains visible and says “Uutta, kun olit poissa · 1 viestiä, luettu”. It should say “Uutta, kun olit poissa · 1 viesti, luettu”.

## Acceptance Criteria

- [x] The Finnish read divider says `1 viesti, luettu` for one read message, with plural and unread wording unchanged.

## Triage analysis

**Confirmed; low severity; Finnish conversation timeline.** A synthetic probe called the production catalog with the same arguments the shared timeline passes in both live and history views. The total is the size of the return batch and stays fixed as messages are read; the remaining count drops to zero. The divider is anchored to the first row in the batch, not to the first row still unread, so the one-message read state is reachable. The counts are correct; the Finnish `sinceAway` formatter always chooses `viestiä` when nothing remains unread.

| Total | Unread | Current Finnish suffix | Expected Finnish suffix |
| --- | --- | --- | --- |
| 1 | 0 | `1 viestiä, luettu` | `1 viesti, luettu` |
| 2 | 0 | `2 viestiä, luettu` | unchanged |
| 1 | 1 | `1/1 lukematta` | unchanged |
| 3 | 1 | `1/3 lukematta` | unchanged |

English already chooses the correct read form. The unread jump label uses a bare count and is unaffected. The separate working-jump accessible label also uses `1 uutta viestiä` with a count of one; it does not supply the divider text and is outside this fix.

**Minimal fix:** Use the existing Finnish `plural()` helper with `one: "viesti"` and `other: "viestiä"` in the Finnish read branch only. Retain localized number formatting and leave the unread branch, English catalog, and read tracking unchanged.

**Focused verification:** Repeat the catalog probe with the values above. Use the existing conversation-return `@since-away` case that reads the batch down to zero, keeps the divider attached, and removes the jump action to verify behavior without pinning copy in a browser test. The focused read-progress, plural-rule, and catalog-parity unit suites passed during triage; they do not assert this wording. No browser run was needed to reproduce the formatter defect.
