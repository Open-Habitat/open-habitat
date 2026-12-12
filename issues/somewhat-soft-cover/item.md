---
created: 2026-12-12
updated: 2026-12-12
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: chat:2026-12-12/bb-893885
lane: unlaned
related: ['@history-unavailable-retry-noop', '@live-gap-banner-returns']
preparation: ready
closed: 2026-12-12
commits:
- hash: '848383256'
  summary: recover a sparse conversation from its native tail
---

# A long conversation shows 'Historiaa ei saada' after a turn although the history read succeeded

## Description

Observed by the maintainer on a pilot installation (v0.1.15) on 12.12.2026, from a screen recording, in a long conductor conversation (hours of turns, many tool cards and offers) right after a turn ended:

1. ~2 s after the reply was complete, a full-width green bar "Tarkista keskustelun tila" appeared under the last reply.
2. ~3 s later the banner "Historiaa ei saada — Keskustelun tallennettua historiaa ei juuri nyt saatu luettua. Mitään ei ole kadonnut, ja lukemista yritetään itsestään uudelleen." with the button "Tarkista keskustelun tila" replaced it.
3. ~1 s later the whole page reloaded ("Open Habitat · Yhdistetään palvelimeen…"); whether the button or the person caused the reload is not known from the recording (the pointer did not move).
4. After the reload the header said "Uusi keskustelu" with "Ladataan keskustelua…" for ~2 s, then the conversation came back with its right title, scrolled to the bottom, with the pill "Uutta alempana · 10" although nothing newer was below.

Daemon log for the person over the same seconds: the history read just before step 2 completed with 200 in 393 ms; no history read failed or was cancelled; the next read after the reload also completed (200, 279 ms). So the browser declared the history unavailable although the daemon answered.

Related: `history-unavailable-retry-noop` (testing; fix 0aa3191dd), `live-gap-banner-returns` (testing).
