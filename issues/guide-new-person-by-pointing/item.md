---
created: 2026-12-26
updated: 2026-12-28
type: feature
reporter: jari
status: in-progress
priority: normal
related: ['@explain-mode-unnoticed', '@first-conversation-hard-to-find']
preparation: ready
---

# Support a new person by pointing at things in the real view

## Description

The maintainer, 26.12.2026, after choosing the pinned explanation in `explain-mode-unnoticed`: could a new user be supported more in this way? For now only to think up ideas; nothing is agreed to be built.

## Ideas so far

Not decided, in the conductor's order of promise:

1. **Shows how, one step at a time.** The person asks "how do I share this?", and the agent points at the first control. When it has been pressed, the pointing moves to the next. Real work in the real view, not a tour.
2. **At the first meeting.** When something comes up for the first time (the first view offered, the first worker, an allowance run out), a short pinned explanation comes once beside it, and never again.
3. **What has changed.** After an upgrade the agent can point at the new thing when it is next of use, instead of a list of news.
4. **The first job is the guide.** The first conversation is a job of the person's own, and what is explained is only what the job meets.

What they share: at most one at a time, never in the way of writing, nothing that must be clicked through, and it can be turned off.

## Decisions

### 2026-12-28T07:57:01Z · @jari

28.12.2026: a prototype round of idea 1, shows how one step at a time.

### 2026-12-28T12:38:38Z · @jari

28.12.2026, round 1: direction 1, **Kohdassa**: one instruction at a time, at the control itself. (The recommendation was *Vastauksessa*.) Next: implementation, behind the experiment *Agent can show places*.
