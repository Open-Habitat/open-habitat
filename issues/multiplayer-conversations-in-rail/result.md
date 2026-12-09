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
