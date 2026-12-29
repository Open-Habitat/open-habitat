---
created: 2026-12-28
updated: 2026-12-29
type: feature
reporter: jari
status: in-progress
priority: high
preparation: ready
---

# Monitor server resources and warn people before memory runs out

## Description

When agents' work uses up the server's memory, the person learns of it only when the page stops answering, and then not why. The administrator's page shows total and available memory and the limits on working conversations (`internal/gateway/live_limits.go`, `ServerConversations.tsx`), but those limits count conversations, not what one of them starts. Available memory can fall from plenty to nothing in under an hour, while the memory pressure figure (PSI) stays quiet until the last ten minutes. In a real case (28.12.2026) available memory under 15 % would have warned a quarter of an hour before the server stopped answering, pressure only about five minutes before.

An administrator also needs to see how much room is left on a normal day and reconstruct a slowdown afterwards. A warning alone cannot answer either question. Someone using a conversation needs to know whether to wait or stop their own work, not how to read a graph.

## Next action

An architecture decision on what is read, by whom and how long it is kept, with the build plan in slices; then the first slice: machine figures, the page and the dot. Job isolation and admission belong to `heavy-work-isolated`.

## Acceptance Criteria

- [ ] An administrator can inspect available memory, processor use, disk space and memory pressure now, over the last hour and over the last day. Readings carry their observation times and gaps stay visible. A past warning and loss of contact can be located by time without inferring a cause.
- [ ] An administrator can tell a nearly full server disk from a personal storage quota, and gets plain advice without percentages or pressure metrics.
- [ ] An administrator gets advice before new heavy work and one notice at the change, while the server still answers.
- [ ] The administrator’s left rail and phone menu have a server entry. A red dot and accessible warning identify dwindling memory or disk, a runaway job or sustained contention, not just a busy processor. Recovery clears the warning without flapping.
- [ ] Current administrators see machine totals and their own work by conversation, worker and process, including unassociated processes. Ordinary accounts see no page, warning or advice and cannot read the routes. No other account's work is shown; the proposed cross-account view is on hold.
- [ ] Stopping a recognised own process explains what could be lost, requires confirmation and reports the outcome to the person and the associated agent.
- [ ] When the server goes silent, the page says so within about 15 seconds with the time and the last known state, claims no cause and no end of the work, keeps what was written and sends nothing twice on return. A silent network, a gateway that answers 503 and one job that hit its limit are told apart.
- [ ] A missing reading is shown as missing, not as zero or good.

## Decisions

### 2026-12-28T12:44:24Z · @jari

28.12.2026: server resource monitoring is wanted in Habitat, not only the warning; prototype round first.

### 2026-12-28T13:58:15Z · @jari

28.12.2026: the server's state gets an entry of its own in the left rail with a red warning dot; what opens from it shows one's own work by process; the administrator sees everything running on the server and can group and sort it by account. Prototype round 2.

### 2026-12-28T16:19:21Z · @jari

28.12.2026: the content of the card and of Seuranta is chosen, but it belongs in the main content, not in a popup or modal; prototype round 3 on the place.

### 2026-12-28T19:04:26Z · @jari

28.12.2026: round 3, one page (*Yksi sivu*): the gauges at the top and all processes right below, in the main content.

### 2026-12-29T04:11:40Z · @jari

29.12.2026: Server state ships normally for administrators only, replacing acceptance criteria that gave ordinary accounts access, warnings or notices. Remove Open btop: the Server page does that job.
