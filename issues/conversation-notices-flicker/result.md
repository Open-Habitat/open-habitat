# Result: one outage, one calm notice

## Why it flashed

On a flaky network the open event stream often survives (Chromium does not
error it when the network drops), while each individual read fails. Each
reading part of the view then raised its own notice at once, and the frame
banner, which only listened to the stream and the snapshot, switched titles
on every reconnect attempt ("Yhteys katkesi" ↔ "Yhdistetään…" ↔ stale).

## Notice map (before)

| Notice (FI) | Source | Trigger |
| --- | --- | --- |
| Yhteys katkesi / Yhdistetään… / Yhteys katkesi · tiedot voivat olla vanhoja | `components/Status.tsx` `ConnectionBanner`, state chosen in `app/App.tsx` | `phase === "stale"`, `journalOffline`, journal `connecting` — shown at once, title changed per attempt |
| Yhteys katkesi. Näytetään viimeisin tunnettu tila. (`conversation-problem`) | `app/useConversation.ts` catch → `app/ConversationActions.tsx` notices | any failed status read; hidden only while `phase === "stale"` |
| Keskustelun tila vanhentui + Tarkista tila (`conversation-stale`) | `app/BrowserConversation.tsx` | `statusStale` (journal `markAllStale`), hidden only while `phase === "stale"` |
| Tapahtumayhteys katkesi | `app/BrowserConversation.tsx` | `journalOffline` — duplicated the frame banner |
| Tapahtumia jäi väliin (`event-gap`) | `app/BrowserConversation.tsx` | live gap after reconnect |
| Historiaa ei saada + Tarkista keskustelun tila (`history-unavailable`) | `app/BrowserConversation.tsx` | history read failed (`historyError`) |
| Tarkista keskustelun tila (quiet button) | `app/BrowserConversation.tsx` | `visibleRecovery` (history error, uncertain state) |
| Ei tiedossa, saiko agentti viestin (`send-uncertain`) | `app/BrowserConversation.tsx` | send reply lost |
| Pyyntö voi olla vanhentunut… (question banners) | `app/BrowserConversation.tsx` | `statusStale` with an answered question |
| Composer reason "Tila on vanhentunut. Tarkista keskustelun tila…" | `app/BrowserConversation.tsx` `sendBlocked` | `statusStale` |
| Rail rows "Yhteys poikki" | `app/railNow.ts` / `components/agentPresentation.ts` | `phase === "stale"`, at once |

The workspace page shows no notice of its own; its restore reason follows
`phase` as before.

## The rule (now)

- The connection state owns an outage. `app/connectionNotice.ts`
  (`useConnectionNotice`) shows the frame banner only after a 2.5 s grace
  counted from the outage episode's start, and keeps it through a 2 s hold
  after the connection returns; a drop within the hold continues the same
  episode. Connecting, reconnecting and stale render the same title, detail,
  tone and test id (`connection-interrupted`, state in `data-state`).
- A read the host never answered (`app/transportFailure.ts` `readFetch`, used
  by conversation status/history reads), a live snapshot read with no answer,
  or the browser's `offline` event asks the journal to `suspect()` the
  stream: it probes as for a dropped stream, so the banner, not the reading
  view, reports the outage. While that probe runs the views stay quiet too.
- While an episode is open (`connectionQuiet`), the conversation's dependent
  notices are not shown: stale state, history unavailable/cut, send
  uncertain, event gap, question delivery, recovery check, agent problem.
  Their settle timers start only after the episode, so they appear only if the
  problem outlasts the recovery reads. The conversation's "connection lost"
  problem shows only outside an outage (for example a malformed status
  reply). The journal-lost banner is removed.
- Writes are blocked immediately as before; only presentation waits. The
  composer says "Palvelinyhteys katkesi. Luonnos säilyy." during an outage,
  and the draft stays in the field.
- Rail rows switch to their lost-connection presentation only when the
  banner is shown.

## Evidence

- `web/tests/connection-notice.spec.ts` (synthetic host, `context.setOffline`):
  four short drops show at most one steady notice and no dependent notice;
  one brief drop shows nothing; a long outage shows exactly one notice and
  recovery clears it with the history intact. FI and EN, 1440 and 390 px.
  Before the journal probe was added, the same spec caught
  `conversation-problem` on short drops and no banner for a long outage.
- `web/src/app/connectionNotice.test.ts`: grace, cumulative grace across
  brief returns, steady through returns, clearing after the hold.
- Existing specs adjusted to the rule: `reconnect-recovery.spec.ts` (paused
  clock steps through the grace and the hold), `browser-conversation.spec.ts`
  (a down event stream shows the connection banner, not the stale card),
  `long-pause-composer.spec.ts` (banner by prefix, not the old test id).
- Screenshots: `/var/tmp/agent-keep/conversation-notices-flicker/`.

## Decisions for later review

- **Grace 2.5 s, hold 2 s.** Alternatives: 2 s / 5 s grace. Kept under the
  journal's first 3 s reconnect backoff. Long enough for a
  typical Wi-Fi blip, short enough that a real outage is reported quickly.
- **Unified copy and test id for connecting/reconnecting/stale.** The person
  cannot act differently on them; distinct titles were the visible flicker.
  The retry button still shows progress while connecting.
- **Send-uncertain is folded, not kept, during an outage.** The text stays in
  the field and the composer says the draft is kept; the card appears after
  recovery only if the outcome is still unknown. Alternative: add a line to
  the banner, which would need the frame to know conversation state.
- **A failed read triggers a stream probe** (and a reconnect if the probe
  succeeds). Costs at most one extra stream reopen per suspicion; a probe is
  never run twice at once.
