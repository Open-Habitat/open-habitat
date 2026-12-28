---
created: 2026-12-28
updated: 2026-12-28
type: feature
reporter: jari
status: open
priority: high
---

# Show memory pressure in time, and when the server went silent

## Description

When agents' work uses up the server's memory, the person learns of it only when the page stops answering, and then not why. The administrator's page shows total and available memory and the limits on working conversations (`internal/gateway/live_limits.go`, `ServerConversations.tsx`), but those limits count conversations, not what one of them starts. Available memory can fall from plenty to nothing in under an hour, while the memory pressure figure (PSI) stays quiet until the last ten minutes. In a real case (28.12.2026) available memory under 15 % would have warned a quarter of an hour before the server stopped answering, pressure only about five minutes before.

## Next action

A light reading every few seconds of available memory and memory pressure by the host, with its time. A prototype round for what a person sees: a warning in the conversation while there is still time, their own work and what it uses, and what the page says when the server has gone silent.

## Acceptance Criteria

- [ ] A person is warned before new heavy work, and the administrator once at the change, while the server still answers.
- [ ] A person sees their own recognised work and its use, never another person's work, counts, paths or commands, not even in hidden fields of an answer. Whether an administrator sees totals by person is decided separately.
- [ ] When the server goes silent, the page says so within about 15 seconds with the time and the last known state, claims no cause and no end of the work, keeps what was written and sends nothing twice on return. A silent network, a gateway that answers 503 and one job that hit its limit are told apart.
- [ ] A missing reading is shown as missing, not as zero or good.
