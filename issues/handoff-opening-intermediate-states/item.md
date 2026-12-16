---
created: 2026-12-16
updated: 2026-12-16
type: bug
reporter: jari
status: testing
priority: normal
related: ['@handoff-offer-lifetime-and-opening', '@conversation-switch-visible-flash']
lane: handoff-opening
preparation: ready
---

# Continuing in a new conversation passes through start page, generic titles and empty states

_Source: chat_

## Description

A screen recording of a real Jatkumo continuation (v0.1.20, desktop) shows about 6.4 s from pressing **Jatka uudessa keskustelussa** until the prepared opening message appears. In that time the person passes through several intermediate states that should not be there. The maintainer's report: "there are intermediate states nobody needs".

Observed sequence (seconds after the press):

1. 0–1.9 s: the offer card grows upwards, then shrinks to a bare "Avataan jatkoa…" row. This reveals more of the old conversation's history. The floating unread count changes.
2. ~1.7 s: the new conversation appears in the rail under **Sinun vuorosi** (count +1), while **Käynnissä** still says none.
3. ~1.9 s: the card disappears and the old history flashes. Then the selection moves to the new row, and the view shows a generic "Keskustelu" title, an empty body and "Ladataan keskustelua…".
4. ~2.0 s: the title becomes "Uusi keskustelu". The predecessor link and "Tarkistetaan, että aloitusviesti tallentui…" appear, with "Agentin tapahtumia vastaanotettu; historiaa odotetaan."
5. ~2.1–5.0 s: the **workspace start page** replaces this ("Mitä haluat tehdä?" with the start goals). The composer already says "Ohjaa agenttia…" with a stop button. The selected rail row slides over the Käynnissä heading. "Tapahtumia jäi väliin / Live-tapahtumien häntä ei ole täydellinen" appears on top of the start page. The offer's title appears at ~3.1 s, but the start page stays.
6. ~5.0–6.3 s: the start page goes. The predecessor link, the check line and "Agentti työskentelee / Ajattelee" return over an almost empty view.
7. ~6.4 s: the opening message appears scrolled to its second paragraph. It then shifts down ~64 px and back up as the rail removes the archived predecessor and the bottom dock changes.

No message was lost, nothing was sent twice and no network error was shown. These are transition-only states.

## Expected

The press gives one stable "Avataan jatkoa…" state at the card's size. From there the view switches **once** to the named successor:

- the offer's title in the rail and the header from the start;
- the predecessor link and author line;
- the prepared message readable from its first line;
- the composer that matches the agent's real state.

Never show the workspace start page, a generic title, or the missed-events warning for the normal delay before the stored history arrives. Show the successor under Käynnissä once its start is confirmed, never as the person's turn. Reserve the bottom rows so that the message does not jump. Keep the daemon's check that the opening message was stored before the predecessor is archived. Show a problem only when it really needs the person.

## Likely code paths (from source reading, not a trace)

- `web/src/app/ConversationHandoff.tsx` (separate `pending` and `visible` card states; `finally` resets pending) and `BrowserConversation.tsx` around the successor navigation.
- `BrowserConversation.tsx`: the switch goes from `LoadingNotice` to the managed conversation's start page while the timeline is empty. The daemon (`internal/daemon/conversation_handoff_linux.go`) already knows the offered title and can answer `opening` before the opening message is durable; `onStarted` passes only the id.
- Missed-events banner: `showMissedEvents` and the history-wait text in `BrowserConversation.tsx`.
- Rail: `web/src/app/railNow.ts`, `RailStateMotion.tsx`, and the rail refresh in `App.tsx`.

Related: `handoff-offer-lifetime-and-opening` (card lifetime and opening, testing), `conversation-switch-visible-flash` (general switch flash), `live-gap-banner-returns`.

## Result

Reproduced in the synthetic browser host with a slow successor Pi start
(`/fixture/pi-start-hold`), a slow first history read and a held opening turn:
after the press the pressed card came back with its offer for a frame, then
"Ladataan keskustelua…" under the generic title, then the workspace start page
for about 2.8 s; with a slow start the successor was listed under Sinun vuorosi.

- Daemon: a handoff successor carries the offer's title from creation and is
  reported `run_active` from creation until its opening turn begins (cleared on
  `agent_start`, reap, or a refused dispatch), so no observer lists it unnamed
  or as the person's turn. The storage check before archiving is unchanged.
- Contract: `conversation-handoff` gains an optional `opening` (`title`,
  `prompt`) on the start result and on the successor's read during the opening
  phase, given only while this daemon's own claimed attempt owns the switch.
- Browser: the pressed card keeps its height in one "Avataan jatkoa…" state
  until the view leaves it. The successor shows the offered title and, as its
  first timeline row under today's separator, the opening with its author line
  and back link, until stored history carries it; no start page, loading notice,
  "Tarkistetaan…" line, event-gap warning or events-before-history line in that
  state. The event-gap warning also stays quiet through the successor's
  opening turn in that view: the turn began before the view's first snapshot,
  so the live tail is marked missed until a later native read joins it. In the
  view that opened with it, the opening is a reading intro until
  the person writes, so the view stays at its first line instead of following
  the reply; a later visit follows the end as usual.
- Test: `conversation-handoff.spec.ts` samples every frame from the press to
  after the archive (desktop and 390 px) and asserts none of those states, the
  title, the opening text and back link, a constant opening position, the card
  height and that the successor was listed under Käynnissä, never Sinun vuorosi.
  Reverting the daemon's running state makes it fail on the rail.
- Review (Astra, finder) found two defects, both fixed: the start reply was read
  with a 10 KB cap although it now carries a prompt of up to 12 000 characters,
  and a claimed but undelivered dispatch left the successor shown as working
  (now cleared when the switch stops being awaited; Go test added).

### Decisions for later review

- The "Tarkistetaan, että aloitusviesti tallentui…" line no longer shows on the
  successor while its opening is shown; the opening itself is the state. The
  kept-source notice still appears when the check times out.
- When the source is kept (confirmation timeout), the opening's own back link
  replaces the separate link in the status row.
- The successor counts as running (composer shows the agent working) from
  creation, since its first turn belongs to the handoff and messages are
  refused until then.
- In the view that pressed the card, the opening stays the reading start until
  the person's first message, so a long first reply is not followed to its end
  automatically there.
