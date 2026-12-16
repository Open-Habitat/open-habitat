---
created: 2026-12-16
updated: 2026-12-16
type: bug
reporter: jari
status: open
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
