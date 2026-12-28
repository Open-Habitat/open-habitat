---
created: 2026-12-28
updated: 2026-12-28
type: feature
reporter: jari
status: open
priority: high
preparation: pending
---

# Monitor server resources and warn people before memory runs out

## Description

When agents' work uses up the server's memory, the person learns of it only when the page stops answering, and then not why. The administrator's page shows total and available memory and the limits on working conversations (`internal/gateway/live_limits.go`, `ServerConversations.tsx`), but those limits count conversations, not what one of them starts. Available memory can fall from plenty to nothing in under an hour, while the memory pressure figure (PSI) stays quiet until the last ten minutes. In a real case (28.12.2026) available memory under 15 % would have warned a quarter of an hour before the server stopped answering, pressure only about five minutes before.

An administrator also needs to see how much room is left on a normal day and reconstruct a slowdown afterwards. A warning alone cannot answer either question. Someone using a conversation needs to know whether to wait or stop their own work, not how to read a graph.

## Next action

Compare a Server page, a sidebar indicator and a conversation event in the first prototype round. Choose where to show the readings and whether administrators may see totals by person before deciding the data boundary. Job isolation and admission belong to `heavy-work-isolated`.

## Acceptance Criteria

- [ ] An administrator can inspect available memory, processor use, disk space and memory pressure now, over the last hour and over the last day. Readings carry their observation times and gaps stay visible. A past warning and loss of contact can be located by time without inferring a cause.
- [ ] A person can tell a nearly full server disk from a personal storage quota, and gets plain advice without percentages or pressure metrics.
- [ ] A person is warned before new heavy work, and the administrator once at the change, while the server still answers.
- [ ] A person sees their own recognised work and its use, never another person's work, counts, paths or commands, not even in hidden fields of an answer. Whether an administrator sees totals by person is decided separately.
- [ ] When the server goes silent, the page says so within about 15 seconds with the time and the last known state, claims no cause and no end of the work, keeps what was written and sends nothing twice on return. A silent network, a gateway that answers 503 and one job that hit its limit are told apart.
- [ ] A missing reading is shown as missing, not as zero or good.

## Decisions

### 2026-12-28T12:44:24Z · @jari

28.12.2026: server resource monitoring is wanted in Habitat, not only the warning; prototype round first.
