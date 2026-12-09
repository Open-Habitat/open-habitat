## Prototype round 1: multiplayer conversations in the left rail (9.12.2026)

Round source: `design-system/prototypes/rounds/2026-12-09-moninpeli-rail-1/`
(NOTES.md has the build and check commands). Built view:
`design-system/prototypes/dist/2026-12-09-moninpeli-rail-1/offline.html`,
one self-contained file. Screenshots from the round check (every direction
in both themes at 1440 and 390 px, after each click) are under
`/var/tmp/agent-keep/multiplayer-conversations-in-rail/round-1/`.

**Axis: where a pending invitation and a joined multiplayer conversation sit
in the rail.** Everything else stays the same in directions 1–3: the whole rail scrolls
as one area, a multiplayer row has the same marks, and the turn rules are
the same. The top bar switches the viewer between Aino (owner) and Ville
(participant), adds 24 workspaces and 40 conversations (*Paljon
työtiloja*), shows a 390 px phone frame (*Puhelin*), and plays the events
(Ville writes, the agent asks Aino, the agent replies to Ville, Ville joins,
Maija archives her conversation).

| Direction | What it decides | Cost |
| --- | --- | --- |
| **Nykytila** | Production today: Jaettu kanssasi lists every share by its owner's name with a Kutsu badge; joined ones stay there; the owner's row has no mark; the rail's parts scroll separately. | Two invitations from Aino look identical; a joined conversation never reaches Sinun vuorosi; with many workspaces each part is a thin slice. |
| **1 Laatikko** | Jaettu kanssasi holds only invitations, two lines each (title; "Aino Laine kutsui sinut · 2 t sitten"; Kutsu). After joining, the conversation is one row in Sinun vuorosi, Käynnissä or Hiljaiset: the people glyph before the title, faces of people present and the count of others' unread messages before the time. The research recommends this. | Invitations add a block above Sinun vuorosi; a multiplayer row is a normal one-line row, so people and turn are visible only as faces and the mark. |
| **2 Oma osio** | One Moninpelit section on top holds the invitations and every multiplayer conversation, own and others', two lines each (second line: whose conversation, the turn in words or who is typing). The ordinary sections hold none. | A multiplayer conversation that is the person's turn is not in Sinun vuorosi, so two places answer "what waits for me"; the section grows with every multiplayer conversation kept. |
| **3 Vuorossa** | No invitation list: an invitation is a one-line row in Sinun vuorosi (glyph, title, "Aino kutsui"), because it waits for an answer. Joined rows as in 1. | Titles get short on a phone; an invitation and a conversation look alike apart from "kutsui"; Sinun vuorosi grows with unanswered invitations. |

In every direction:

- **A participant's turn is never the owner's waiting question.** When the
  agent asks Aino for permission, Aino sees the row in Sinun vuorosi with
  the question mark. Ville sees it under Käynnissä, with "odottaa Ainoa" on
  the row (direction 2: on its second line). The row becomes Ville's turn
  only when the agent replies to Ville's own message.
- **Unread messages from others** are a count before the time (Ville starts
  with 2 from Aino and Maija; "Ville kirjoittaa" gives Aino 1); opening the
  conversation clears it. The count says who wrote in the row's accessible
  description.
- **Presence**: faces (initials, presence dot) of the other people present
  now, at most two; the face of someone typing pulses (steady under reduced
  motion), and the description says "Ville kirjoittaa…".
- **The open conversation** has production's ring, also on the round's own
  two-line rows, and the conversation header carries the Moninpeli mark from
  round 5. Posting into the wrong conversation is addressed in the rail only
  by these marks; see question 3.
- **A stale invitation disappears**: "Maija arkistoi keskustelunsa" removes
  her invitation at once; if it was open, the view returns to an ordinary
  conversation.
- **Two invitations from the same person** differ by title in 1–3.

## Host facts

What exists now:

- `GET` share index (`contracts/v1/conversation-shares.schema.json`): share
  id, owner, membership state and invite time. No title, run state, turn,
  unread or presence.
- `readInvite` has the title; guest state has run state, the owner's
  pending question and presence (`presence.changed`), but carries a live
  tail and history, so it is wrong for a rail-wide read.
- The owner's rail rows already follow native rules (Your turn, Running,
  Quiet). There is no owner-side fact for "someone has joined" in the
  snapshot, and no owner-scoped unread fact for a participant's message.
- The gateway index does not drop shares whose conversation the owner
  archived (the live-test finding).

What production would need for directions 1–3:

1. Title in the share index (or a small joined-only rail projection, as
   the research proposes), so invitations and joined rows can name the
   conversation.
2. The share index filtered against the owner daemon so archived or missing
   conversations disappear; transient failures keep the last good rows.
3. For the participant's rows: run state, and whether the run is
   blocked on the owner. Both exist in guest state. They should come in a
   bounded projection, not by reading each row's guest state.
4. **A per-viewer reply fact for participants** ("the agent replied to
   your message"). Without it the participant never has a Sinun vuorosi
   row, which is the honest fallback.
5. **A per-viewer unread count of others' messages**, acknowledged on open
   and deduplicated across devices (the owner side is the live-test
   finding "owner not notified").
6. Presence and typing for rows that are not open: today presence reaches
   only the open conversation. A rail-wide view needs either a cheap
   presence summary in the projection or to show presence only on the open
   row.
7. A snapshot fact `has_joined_members`, or the conversation kind, for the
   owner's glyph.
8. One rail scroll area: a change to `WorkspaceRail`/adaptive rail CSS and
   its allocation (`useAdaptiveRail`, edge chips, beyond-chips). The round
   overrides it in CSS only, so the beyond-chips and edge chips are hidden
   there; production would remove the region allocation instead.

## Decisions for later review

- **The multiplayer glyph marks the conversation kind, from the start.**
  The owner's Jäsenkirje row has the glyph before anyone has joined.
  Alternative: show it only once someone joins (the research). Why: the 7.12
  decision makes multiplayer its own conversation kind on the server model,
  so the kind is known at creation and the glyph should not appear later.
- **A participant's row in Käynnissä is grouped under "Ainon keskustelu"**
  (production groups Käynnissä by workspace). Alternatives: no group, or the
  owner's full name. Why: it says whose conversation it is without inventing
  a local workspace. The heading is in production's monospace workspace
  style, which suggests an identifier; a later round could give it its own
  style.
- **Waiting on the owner is Käynnissä with a steady "odottaa Ainoa" text**,
  using the work mark (`waiting_background`). Alternative: Hiljaiset. Why:
  the conversation is active and moves without Ville; Hiljaiset would hide
  that something is pending.
- **Invitations do not count on the phone's menu badge in direction 1**
  (as today); in 2 and 3 they do. Why: in 1 they are an inbox, not a turn.
- **Faces show at most two people present**, without a "+N". Why: a
  one-line row has no room; the description lists everyone.
- **Faces use initials, never a photo**, as the brief asks (production
  `PersonAvatar` without `avatar_url`).
- **Direction 3 drops the Kutsu pill** on phones and desktop alike: with
  it, titles shrank to a few letters at 390 px, and "Aino kutsui" already
  reads as an invitation.
- **Tapping a row closes the phone drawer** as today; the page opens on the
  drawer at phone width because the rail is the subject of the round.

## Questions for Jari

1. Which direction: **1 Laatikko** (invitations as an inbox, joined
   conversations in the ordinary sections), **2 Oma osio** (all multiplayer
   together on top) or **3 Vuorossa** (an invitation is a Sinun vuorosi row)?
2. Is "odottaa Ainoa" under Käynnissä right for a participant when the
   agent waits for the owner? Or should a participant see nothing until it
   is their turn?
3. Posting into the wrong conversation: are the open row's ring and the
   header mark enough, or should the next round (the people-handling views)
   also name the conversation in the composer ("Kirjoitat: Kevätjuhlan
   ohjelma · näkyy 3 ihmiselle")?
4. Is it acceptable that presence on rows not open is a later host change?
   Until then rows would show no faces, or only on the open conversation.

## Kierros 2: riffing on 3 Vuorossa (9.12.2026)

Round source: `design-system/prototypes/rounds/2026-12-09-moninpeli-rail-2/`
(NOTES.md has the build and check commands). Built view:
`design-system/prototypes/dist/2026-12-09-moninpeli-rail-2/offline.html`,
one self-contained file. Screenshots from the round check (every screen in
both themes at 1440 and 390 px, after each click) are under
`/var/tmp/agent-keep/multiplayer-conversations-in-rail/round-2/`, and the
phone menus and the owner's line after the undo window under
`/var/tmp/agent-keep/multiplayer-conversations-in-rail/round-2-phone-menus/`.

Jari's choice from round 1 stays fixed: an invitation is a Sinun vuorosi
row, joined multiplayer conversations sit in the ordinary sections, the
whole rail scrolls as one. The round has **one screen per open point**
(the picker: 1 Tilat, 2 Kutsu, 3 Toiminnot, 4 Nappi), each with 2–3
variants side by side in the participant Ville's rail. *Puhelin* shows
every variant in a 390 px frame. Screens 2–4 use screen 1's variant A marks,
so only their own point varies.

### 1 Tilat: what carries a multiplayer row's state

| Variant | How it reads | Cost |
| --- | --- | --- |
| **A Kuvake ja luku** | One glyph before the title: envelope = invitation (with a dot and a bold title while unopened), people = joined, people on a filled chip = your own with others in it. A number before the time = others' unread messages. Turn, work and waiting-for-the-owner are production's row mark and section. | Who wrote, whose request and whom it waits for are only in the description (tooltip, screen reader). The waiting-for-the-owner row differs from a working one only by production's mark. |
| **B Kasvot** | The owner's face at the row's start (dashed ring = invitation, dot = unopened); your own shows the members' faces. At the end: the writer's face and the count, the requester's face pulsing while the agent works for them, "odottaa" while it waits for the owner. | Initials at 20 px are small; two people with the same initials look alike. Faces take the place the glyph had, so the multiplayer kind is read from the faces. |
| **C Sanat** | A small glyph, and a short word before the time: "Aino kutsui" (bold while unopened), "sinulle", "Aino pyysi", "Ainon pyynnöstä", "odottaa Maijaa", "Maija: 2 uutta", "+2". | Titles get short on the desktop rail (fine at 390 px, where the rail is the whole width). Words are another column of text to read. |

The legend under the rails names every row's state: unopened and opened
invitation, your turn as a participant, the agent asking you on someone's
request in your own conversation, working on someone's request, waiting
for the owner, someone wrote (unread), joined and quiet, and your own with
others in it.

### 2 Kutsu: a new invitation and spam

Events: *Aino kutsuu uudelleen talkoisiin*, *Pekka kutsuu viiteen
keskusteluun*, *Ville avaa talkookutsun* (or click a row). Above each rail:
the count the phone's menu badge would show.

| Variant | What it decides | Cost |
| --- | --- | --- |
| **A Rivi riittää** | No own state: an unopened invitation is a bold row with the dotted envelope. A re-invitation to the same conversation adds no row but moves it to the top and makes it new again. Five invitations from Pekka are five rows. | Pekka's five rows push Ville's own turn down and count five on the badge; a re-invitation is a way to nag. |
| **B Uusi-merkki ja nippu** | An unopened invitation carries a Uusi pill and counts on the badge; opening it removes both. A re-invitation changes nothing visible. From one person's third invitation on, the rest fold into one row ("Pekka: 3 muuta kutsua", Näytä). | The pill shortens the title; the fold hides which conversations they are until opened. |
| **C Aina nippuna** | Two or more invitations from one person are always one row ("Pekka kutsui 5 keskusteluun") that opens in place; the badge counts people, not invitations. | A real, single important invitation from Aino is hidden in "Aino kutsui 2 keskusteluun" as soon as she sends a second. |

### 3 Toiminnot: decline, leave, the owner's row

| Variant | Desktop | Phone |
| --- | --- | --- |
| **A Yksi painike** | On hover one button takes the time's place, as production's archive does: cross = Hylkää kutsu, door = Poistu keskustelusta, archive on your own row. | Long press (or right-click in the frame) opens a bottom sheet: Avaa / Poistu keskustelusta, Liity / Hylkää kutsu. Nothing visible on the row. |
| **B Valikko** | On hover a … button opens a menu: invitation Liity, Hylkää kutsu; joined Avaa, Poistu keskustelusta; own Ihmiset (2)…, Arkistoi ("Aino ja Maija eivät enää näe sitä"). | The … is always visible on a multiplayer row, as production's archive button is on touch, and opens the same items as a sheet. |
| **C Napit kutsurivillä** | The invitation row has Liity and Hylkää kutsu on its own second line, always; joined and own rows use B's menu. | Same. |

In every variant the row leaves at once and a dark strip at the rail's
bottom says what happened, with **Kumoa** and the seconds left (8 s).
The column below, *Mitä omistaja näkee*, shows the line the owner's
conversation gets only after the undo window: "Ville ei liittynyt
keskusteluun." or "Ville poistui keskustelusta."; archiving your own
conversation removes it from the others' rails.

### 4 Nappi: a Moninpelit place, only if needed

| Variant | What it decides |
| --- | --- |
| **A Ei erillistä paikkaa** | Everything from the rows (screen 3) and the conversation's Ihmiset panel. The right side says when a place would be needed. |
| **B Moninpelit-paikka** | A people icon with the count of open invitations beside Etusivu and Hae, opening a page: Kutsut (Liity, Hylkää), Mukana (Poistu), Omat (Ihmiset…), Hylätyt ja poistutut (Pyydä kutsua). On a phone the place is a drawer row and the page has a back link. |

A place is needed only when (1) a declined or left conversation must be
found again, (2) invitations arrive in such numbers that people want to
handle them at once, or (3) muting inviters and a summary of one's own
shares need a home. None of these has happened yet; the live test met none
of them.

### Host facts

What exists now:

- The share index (`contracts/v1/conversation-shares.schema.json`) has
  `state` `invited` | `joined`, the owner and `invited_at`. No title (round
  1), no "opened" fact, and no declined or left state.
- The participant's operations on `/api/v1/shared/<share_id>/` are `join`,
  `invite` (read), `history`, `blocks`, `events`, `send`, `cancel`,
  `presence` and `state`. **There is no decline and no leave.** Only the
  owner can end a membership (`remove` in
  `contracts/v1/conversation-members.schema.json`).
- Habitat's membership lines in history know `joined`,
  `full_rights_given`, `full_rights_taken` and `removed`. Round 3's agreed
  "declined invitation is a line in the chat" has no event behind it yet.
- Production's rail row already has hover buttons that take the time's
  place and are always visible on touch (`.ah-nav-archive`), and the
  workspace row has a … that works the same way; A and B reuse these
  patterns.

What production would need:

1. Participant operations `decline` and `leave` on the share, routed by the
   gateway to the owner's guest socket like `join`. The owner's daemon ends
   the membership in its own record and writes a membership line
   (`declined`, `left`); the gateway drops the index entry. This keeps the
   current authority: the participant can only end their own membership,
   and the daemon decides from its record.
2. The undo window is the browser's: the request is sent only when it ends
   (or when the page is closed), so the owner never sees a line that is
   taken back.
3. For "unopened": an `opened_at` (or `seen_at`) on the participant's own
   index entry, set when the invitation is opened on any device. Screen 2's
   B and every unopened mark depend on it.
4. Re-invitation of an existing invitee should not reset `invited_at`
   (B/C); today `invite` "again: refreshes the name".
5. Grouping by inviter (B, C) needs nothing new: owner and `invited_at` are
   in the index.
6. Screen 1's B and C need, per row, the requester of the running or
   waiting request and the author of the latest unread message. The
   bounded rail projection proposed in round 1 would carry them; A needs
   only the unread count and kind.
7. The Moninpelit place (B) would need a list of declined and left shares,
   which the index does not keep once an entry is dropped.

### Decisions for later review

- **Waiting for the owner keeps production's waiting mark and Käynnissä**
  (round 1), and only B and C add a word. Alternative: a clock glyph. Why:
  the row is already marked waiting by production; a second mark for the
  same fact would compete with it.
- **Hiljaiset does not print "Ainon keskustelu" as the row's workspace
  tag.** Round 1 did, and on the desktop rail it left the title a few
  letters. Käynnissä still groups other people's conversations under
  "Ainon keskustelu". Alternative: a shorter tag ("Aino"). Why: the
  owner is already in the marks (B), words (C) or the description (A).
- **An invitation's row action is Hylkää kutsu, not Ei kiitos**, as on
  round 1's invitation page. Why: the menu item has to say what it does
  without the card around it.
- **Leaving asks nothing first**; the undo replaces a confirmation.
  Alternative: a dialog. Why: leaving is reversible by the owner
  re-inviting, and an 8 s undo covers a slip without a second click.
- **Archiving your own shared conversation says, in the menu item, that
  the others lose it.** Archive in production asks nothing; the round
  keeps that and only adds the sentence.
- **The undo is 8 s**, a little longer than a reading of the strip. Why:
  the owner's line waits for it, so shorter would be fine for the owner,
  but a person who mis-tapped needs time to see it.
- **The badge counts in screen 2 are the round's proposal**: A counts
  every unopened invitation, B unopened ones plus one per fold, C one per
  inviter.
- **The phone frames show row buttons always**, like production on a touch
  screen, though the desktop browser running them has a mouse.

### Questions for Jari

1. Which marks for a multiplayer row: **A Kuvake ja luku** (quietest, who
   only in the description), **B Kasvot** (who at a glance, small initials)
   or **C Sanat** (most explicit, shortest titles)? A mix is possible: A's
   glyph with C's word only for invitations and waiting.
2. Does an unopened invitation need its own mark (B's Uusi), or is a bold
   row in Sinun vuorosi enough (A)? And for spam: fold from the third
   invitation by one person (B), always fold (C), or nothing until it
   actually happens (A)?
3. Row actions: one hover button and long press (A), a … menu always
   visible on the phone (B), or Liity/Hylkää right on the invitation row
   (C)? My recommendation is C for invitations (answering is the whole
   point of the row) with B's menu for joined and own rows.
4. Is a Moninpelit place (screen 4 B) worth building now, or only when
   finding a declined conversation again or muting an inviter comes up in
   use?

### Proposal for the next round

Once the marks and actions are chosen, the next prototype is the
**participant's turn and the owner's notification**: what makes a
multiplayer row move between Sinun vuorosi, Käynnissä and Hiljaiset for
each person (the agent replied to you, someone wrote, the owner is asked),
with sound and the phone badge, since the live test found the owner is not
told when a participant writes. Muting an inviter and a server limit on
invitations would follow only if spam is met in use.
