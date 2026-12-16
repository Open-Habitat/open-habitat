---
created: 2026-12-16
updated: 2026-12-16
type: bug
reporter: jari
status: testing
priority: normal
provenance: chat
preparation: ready
lane: unlaned
---

# Phone: the person's message and the reply card touch when the turn has no work row

# Phone: the person's message and the reply card touch when the turn has no work row

## Description

Jari 16.12.2026 (screenshot, phone, 0.1.20): in a short exchange where the reply has no thinking or tool row, the person's message bubble and the following "Vastaus valmis" reply card sit almost edge to edge (a few pixels apart), while turns with a work row have normal spacing. Expected: the same vertical gap between a person's message and the next reply whether or not a work row is shown, on phone and desktop.

## Comments

### 2026-12-16T02:25:54Z · @agent

Synthetic lab before/after: at 390 px and 1280 px the prompt-to-reply gap measured 3 px before and 14 px after. The 14 px comes from the timeline spacing token; the 3 px gap against live or saved work rows and the spacing between consecutive replies are unchanged. Screenshot and offline HTML pairs: `/var/tmp/agent-keep/reply-gap-without-work-row/{before,after}-{390,1280}.{png,html}`. The new 12 px minimum failed against the old CSS at both widths and passes for settled live turns and reopened history.
