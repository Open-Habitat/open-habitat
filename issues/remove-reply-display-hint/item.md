---
created: 2026-12-27
updated: 2026-12-27
type: task
reporter: jari
status: in-progress
priority: normal
related: ['@agent-knows-read-state']
lane: graduate-experimental
preparation: ready
---

# Remove the hint about which replies appeared

The experiment `reply-display-hint` (*Vihje agentille näytetyistä vastauksista*) lets the agent know how many recent reply endings were on the screen when the person sent a message. The maintainer decided on 27.12.2026 to remove it as a feature.

## Next action

Remove the switch, card, catalog entry, search entry, texts, the measuring in the browser, the field in the send request, the line the agent gets and the sentences about it in the agent's launch guide and skills. The general writing guide that came with `@agent-knows-read-state` stays for everyone. Reading positions and *New while you were away* are separate and stay.

## Acceptance Criteria

- [ ] Nothing measures or sends which replies were visible, and no agent text mentions it.
- [ ] A page of the previous version that still sends the field can send its message; the field is ignored.
- [ ] Old histories that hold the hint line still read as today, and the line is not shown to the person as their own text.
- [ ] A saved choice is ignored safely.
