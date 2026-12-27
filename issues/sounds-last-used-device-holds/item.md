---
created: 2026-12-27
updated: 2026-12-27
type: bug
reporter: jari
status: testing
priority: normal
related: ['@sounds-active-device']
---

# The device used last keeps the sound until another is used

## Description

With Habitat open on a laptop and a desktop, the desktop sounds although the person sits at the laptop and does nothing on the desktop (maintainer, 27.12.2026).

The sound goes to the device with the freshest input (`sounds-active-device`), but only for five minutes. With no input anywhere for that long, every open device plays. In the installation's request log the reports of input were missing for a quarter of an hour at a time while the person worked at the laptop: they read, dictate, wait for an agent, or use another program or another Habitat, and none of that is input to this page. This is exactly when an agent finishes and the sound comes.

The five minutes were agreed so that nothing would be missed. In use they make the rule fail in the ordinary case.

## Next action

Let the device used last keep the sound until another one is used, for as long as a tab of it is open and heard from. All devices play only when no open tab has had input since the daemon started, or when the device used last has gone (closed, asleep).

## Acceptance Criteria

- [x] Input on the laptop, then an hour of nothing on either: only the laptop sounds.
- [x] Input on the desktop moves the sound there at once.
- [x] When the laptop's tab is closed, or the laptop sleeps and has not been heard from for the present 150 seconds, the others sound; among them the one used last, if any was used.
- [x] Two tabs of one browser do not sound twice more often than now.
- [x] After a daemon restart an open tab's own idle time restores the right order as soon as the tabs report.
- [x] Texts that explain the rule, in Settings, explanations and the agent's guide, say the new one in every shipped language.
