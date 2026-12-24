**Decisions for later review — version behaviour.** The original frozen
copy trial below is not the only mode now. Under amended ADR 0032 and
9defea0a0 a named share can follow the same output, and its owner can go
back. This avoids resending each revision without silently moving public
links. Access to a named share still requires the intended recipient.

# Round 1: sharing within the server

Design note: [design.md](design.md). Prototype round:
`design-system/prototypes/rounds/2026-12-17-sisainen-jako-7ma4hd/`, built with
`node design-system/prototypes/build-round.mjs rounds/2026-12-17-sisainen-jako-7ma4hd`
into `design-system/prototypes/dist/2026-12-17-sisainen-jako-7ma4hd/offline.html`
(untracked). `check-round` passes: 180 captures, three directions, light and
dark, 1440 and 390 px, with each direction's click list ending in high
contrast.

**Axis:** where a share is made and where it is received. Each direction
walks the whole journey in four steps from the lab bar: the owner shares,
the recipient opens, the owner sees who has it and withdraws, the
administrator's list and site setting.

| Direction | Decides | Cost |
| --- | --- | --- |
| 1 Taso | Sharing is the card's level control, where publishing already sits. Recipients find shares in Tuotokset › Jaettu sinulle and can approve or request changes on that version. | Smallest new surface; the response is modest. |
| 2 Lähetys | Sharing is sending with a cover note and an optional approval request; recipients get a Saapuneet inbox. | A second inbox beside conversations and a new message kind. |
| 3 Kirjanpito | Sharing is managed on the Tuotokset page, people-first; view-only. | Clearest who-has-what, but sharing is a page away from the item, and approval happens elsewhere. |

**Recommendation:** direction 1 (Taso), with direction 2's "request
approval" wording on the response bar, and direction 3's people view as a
later tab of Tuotokset if owners ask for it.

**Questions for Jari** (each with a recommendation in design.md):
authority (gateway keeps the grant list and responses, an ADR 0032
amendment); responses or view-only; read receipts; no default expiry for
internal shares; a three-value site setting independent of public links;
which direction.

# Round 2: Taso on the production components

Round `design-system/prototypes/rounds/2026-12-17-sisainen-jako-2-cdgyfq/`,
built with
`node design-system/prototypes/build-round.mjs rounds/2026-12-17-sisainen-jako-2-cdgyfq`
into `design-system/prototypes/dist/2026-12-17-sisainen-jako-2-cdgyfq/offline.html`
(untracked). `check-round` passes: 184 captures, three riffs, light and
dark, 1440 and 390 px, each click list ending in or passing through high
contrast.

The shell, rail, conversation, offer cards (OfferCard and OfferActions),
panel (ViewSplit, ViewHeader), Tuotokset page markup and the Kutsu list are
production; only the level control, the response and the view content are
the round's own. The lab bar walks Aino sharing, Matti opening and
responding, and Aino following up.

**Axis:** where the share lives on the real card and panel.

| Riff | Decides | Cost |
| --- | --- | --- |
| 1 Valikko | The globe's place opens a level menu; people are added one press at a time from the Kutsu list; who has it and their responses sit under the levels in the same menu. Recipient answers from a Vastaa menu in the header. | On desktop the control is under the pointer only, so the card's state is a small glyph; following up takes a press. |
| 2 Rivillä | The level is words on the facts line ("Matti, Sanna ▾"), people are ticked and shared at once, and each person's state and response is a line on the card. Recipient's Hyväksyn / Pyydän muutoksia are visible in the header. | The busiest card; a long people list wraps on a phone. |
| 3 Otsake | The card shows the level only; sharing is a sheet under the open panel's header with the production Segmented, the people list inline, and responses. Recipient answers in a bar at the panel's foot. | Sharing always opens the item; on a phone the sheet and the answer bar take much of the screen. |

**Recommendation:** 1 Valikko, because the level then behaves exactly like
publishing does today (same place, same popover idiom, nothing new on a
quiet card), with riff 2's response buttons visible in the recipient's
header instead of behind Vastaa, since approving is the reason the
recipient came.

**Questions for Jari:** which riff; whether the recipient's answer should
be visible at once (riff 2) or behind one press (riff 1); and whether
people are added one at a time as in Kutsu or ticked and shared together.
The open decisions from round 1 (authority, responses, read receipts,
expiry, site setting) stand as written in design.md.

# Round 3: Valikko finished on the real element, choosing people

Round `design-system/prototypes/rounds/2026-12-17-sisainen-jako-3-wf9pbk/`,
built with
`node design-system/prototypes/build-round.mjs rounds/2026-12-17-sisainen-jako-3-wf9pbk`
(from `design-system/prototypes/`) into
`design-system/prototypes/dist/2026-12-17-sisainen-jako-3-wf9pbk/offline.html`
(untracked). `check-round` passes: 176 captures, three directions, light and
dark, 1440 and 390 px; the click lists pass through high contrast. A
separate keyboard walk confirms arrows, Enter and Esc in each direction and
that focus returns to the level control on close.

The cards are now the production ViewOfferCard and FileOfferCard, and the
panel header the production ViewHeader with OfferActions, so the icon row,
the publication date, the duration menu and the copy icon are today's.
Only the level control in the globe's place and its menu are the round's
own. As Jari set out, the control shows the current level's symbol where
the lock/globe is today: a lock for "Vain sinä", the level's own icon for
the internal levels, and at "Julkinen linkki" exactly the production
pressed globe. The round's NOTES list the remaining differences, checked
against lab captures (kept outside git in the main checkout's ignored
`.cache/lab/shots/share-within-server-r3/`, `production/` and `round/`).

**Axis:** how the level menu grows into choosing people, and when a change
takes effect.

| Direction | Decides | Cost |
| --- | --- | --- |
| 1 Samassa | Choosing Valitut henkilöt opens a name field, frequent collaborators and who-has-it under the levels in the same popover; each change applies at once with Kumoa. | The popover gets tall; beside a card low in the conversation it flips upward and scrolls. |
| 2 Toinen askel | Valitut henkilöt › slides to a second step: chip field, ticks over all 36 people, and Jaa / Tallenna with a "you add 2, remove 1" summary. Nothing applies before that. | One more press for every share; removing one person also needs Tallenna. |
| 3 Haku ensin | The menu opens on a name field and frequent collaborators as one-press chips; who-has-it is right below; the four levels are a Segmented at the foot. Immediate with Kumoa. | Sharing with a person becomes the main act and the levels secondary, which reads oddly for public publishing. |

All three: search from the start of any name or the login, accent-blind;
two people with the same first name are told apart by login; a person whose
account was removed stays struck through as "Ei enää palvelimella" until the
owner clears them; answers with their quotes are in the menu, and the card
shows "Matti hyväksyi · Sanna pyytää muutoksia · 1 avannut · 1 ei vielä
avannut" under its facts. On a phone the menu is the production choice
sheet.

**Recommendation:** 1 Samassa. It keeps the level menu Jari chose as the one
place, adds people where the choice was made, and applying at once with
Kumoa is how the globe already behaves (publishing is immediate). Take
direction 2's chip field only if owners turn out to share with many people
at a time.

**Questions for Jari:** which direction; immediate with Kumoa or confirm
with Jaa; whether the frequent collaborators should be people this owner
shared with or everyone in the owner's conversations; and whether the card
line under the facts is wanted always or only once someone has answered.

# Round 4: Toinen askel, the second step riffed

Round `design-system/prototypes/rounds/2026-12-17-sisainen-jako-4-q7m2tx/`,
built with `node build-round.mjs rounds/2026-12-17-sisainen-jako-4-q7m2tx`
(from `design-system/prototypes/`) into
`design-system/prototypes/dist/2026-12-17-sisainen-jako-4-q7m2tx/offline.html`
(untracked). `check-round` passes: 240 captures, three riffs, light and
dark, 1440 and 390 px; the click lists walk the card at the top, middle and
bottom of the view, the 32-person share and high contrast.

Everything round 3 made production stays, and so do step one (the four
levels, Valitut henkilöt ›) and the Jaa / Tallenna flow Jari chose.

**The jump is fixed in all riffs.** The menu's side (below or above the
control) is chosen once when it opens, from the room for the taller second
step, and is never flipped; its height is reserved for the second step from
the start. Going to the second step and back moves neither edge; on a phone
the sheet has one fixed height. The lab bar's Kortti ylhäällä / keskellä /
alhaalla puts the card at those places; both steps' edges were measured
equal in all 36 cases (three riffs, three places, two states, two widths).
The cost: step one has empty room under the four levels, with the version
note on its floor where step two's buttons will be.

**The level symbol is aligned.** Round 3 wrapped it in an inline-flex slot
that dropped OfferSeen's `vertical-align`, leaving it 2 px above the text's
middle. It is now an inline child of the facts line as the production lock
is; measured 0.0 px from the text's middle in every level, on the card and
in the panel header, in all three themes at both widths.

**Axis:** how the second step lays out choosing people.

| Riff | Decides | Cost |
| --- | --- | --- |
| 1 Sirut | Chosen people are chips in the name field; below, one ticked list grouped Tällä jaolla, Jaat usein, Muut palvelimella. With 32 chosen the field shows six chips and +26. | The same choice is shown twice (chip and tick); with many people the field grows and scrolls. |
| 2 Kaksi osaa | Näkevät tämän on its own list with Poista on each row (a removed person stays struck through with Palauta until saved); Lisää henkilöitä below has the name field and Lisää on each row. No chips, no ticks. | Two lists share the height, so each shows fewer rows; adding many people is a press per person. |
| 3 Tiivis | One-line ticked rows with a short state on the right; the people on this share and recent collaborators first, the whole server with letter headings only behind Näytä kaikki 36 käyttäjää; "N valittu" in the header. | The state is a word, not the time or the quote; finding someone outside the recent ones needs a search or a press. |

All three: search from the start of any name or the login, accent-blind;
the removed account is struck through and cleared like anyone else; nothing
changes before Jaa / Tallenna, the foot says "Kun painat, lisäät 2, poistat
1", and the button is disabled when nothing changed (round 3's button only
looked enabled, because the production `Button` drops `isDisabled`); Esc
clears the field, then returns to the levels, then closes, giving focus back
to the level control. Afterwards the card's line reads, for example, "Matti
hyväksyi · Sanna pyytää muutoksia · jaettu juuri: Marko · 1 avannut · 1 ei
vielä avannut".

**Recommendation:** 2 Kaksi osaa. The second step exists to answer "who
will see this after I press Tallenna", and riff 2 is the only one where
that list is the list itself, with each person's answer beside them and a
removal visible as a struck row before it is saved. It also keeps adding
and removing as words on the row, which matches the explicit Jaa /
Tallenna that Jari preferred. Riff 1 if owners mostly share with a few
people picked by name; riff 3 if the server is large and the same few
people are chosen every time.

**Questions for Jari:** which riff; whether reserving the second step's
height (empty room under the levels in step one) is acceptable, or the
menu should instead grow away from the card with its near edge fixed; and
whether recent collaborators should be the people this owner shared with
or everyone in the owner's conversations.

# First implementation: named, read-only sharing

The owner enables **Jakaminen palvelimen sisällä** in **Asetukset › Kokeelliset
ominaisuudet**, then shares from the card or panel header. **Valitut henkilöt**
opens the second step: chips in the search field and one list of people, no
recent or frequent groups. Changes take effect only on **Jaa** or **Tallenna**.
The card shows its current reach and the people it was shared with. Recipients
open the output from **Tuotokset › Jaettu sinulle** without enabling the
experiment. Views are read-only and offered files can be downloaded.

ADR 0032 records the gateway as grant authority. The recipient uses their own
session on an isolated view host, not a public token or the owner's session.
The owner can withdraw one person or everyone; the next request is refused,
including an attempt to redeem a handoff minted before withdrawal. The gateway
checks the recorded bytes, so publishing or rewriting the export does not
replace what was shared. The operator controls the independent site switch
`views.internal_sharing`; this slice supports named recipients only.

The follow-ups are filed for triage: @shared-output-read-receipts,
@shared-output-responses, @shared-output-reach-and-administration, and
@shared-output-lifecycle. No lanes were assigned by this worker.

## Verification

- Go authorization and race checks cover the gateway, host and browser
  fixture. The named-share tests cover non-recipients, anonymous reads,
  stale handoffs and cookies, independent public publication, changed
  content, account removal, store reopen, and file downloads.
- The production-browser fixture passed the owner and recipient journeys at
  1440 px and 390 px, including a real handoff and file download, the fixed
  popover between steps, Escape/focus, withdrawal, and the menu's axe
  checks. The four experiment-settings browser checks also passed. The
  fixture uses two independent sign-ins, not two Unix UIDs.
- The independent Astra and Fable review found no blocking gateway authority
  defect. Follow-up fixes covered explicit withdrawal, store bounds, and
  profile-only naming. The rebase kept distinct public and internal record
  references through the new `internal/publication` package. The contract,
  TypeScript, and 268 focused web tests passed. The broader pre-rebase web
  run was not clean: PDF worker resolution failed under the shared
  dependency tree. Two reading/worker tests that timed out there passed
  when rerun after the rebase.

## Live check on the test server after deployment

Not run in this worktree; no test-server upgrade was performed here. Use two
disposable test accounts in separate browser profiles, and synthetic outputs.

1. Configure `views.internal_sharing: "named"` with the view origin, leaving
   public links disabled. Enable the experiment for the sender only. Offer an
   HTML view and a file, choose the recipient, then confirm **Jaa**. The card
   and header should show the named level.
2. In the recipient profile, find both in **Tuotokset › Jaettu sinulle**.
   Open the view and download the file. With the same link but a signed-out
   profile, the shared content must not open.
3. While the recipient has a view open, remove them on the sender's card and
   save. The recipient's next read must fail and the row must no longer open.
   Regranting must require a new open from Outputs. Repeat with site policy
   `off` and back to `named` to distinguish a pause from a withdrawal.
