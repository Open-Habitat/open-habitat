# Design: sharing a view or files within the server

Working note for the prototype round
`design-system/prototypes/rounds/2026-12-17-sisainen-jako-7ma4hd/`. It
proposes the model and names the decisions that are Jari's. Nothing here is
built yet.

## What exists today

- An agent offers a view or a set of files; the person opens it. The offer
  is a frozen export in the owner's home, read through the owner's daemon on
  the export-read route (ADR 0032, decision 4). The owner daemon decides the
  bytes, the gateway decides who may read them.
- The card and the panel header carry a lock or a globe. The globe publishes
  at once for the site's default length; a duration menu and a copy button
  follow while it is public. The person's *Tuotokset* page lists every view
  and file offer as *Julkiset*, *Vain sinä* and *Päättyneet*.
- Public links exist only while the operator sets `views.link_max_days`.
  Without it there is nothing between owner-only and public.
- The administrator's *Jaetut linkit* row in Settings › Käyttäjät ja pääsy
  lists publication metadata (title, owner, end date, never the address) and
  deletes an address for good. Revoking a person deletes their addresses.
- A shared conversation's *Kutsu* dialog lists every signed-in person on the
  server by display name and avatar. A participant sees the owner's offer
  notices as text only, without open or download, because those actions
  would act on the participant's own account.

## The model

### Levels

One control, four levels, ordered by reach:

| Level | Who can open | Needs |
| --- | --- | --- |
| Vain sinä | the owner | nothing |
| Valitut henkilöt | the owner and the named people on this server | site allows internal sharing |
| Kaikki palvelimella | everyone signed in to this server | site allows the everyone level |
| Julkinen linkki | anyone with the link, without signing in | `views.link_max_days` |

Internal levels need a signed-in Habitat session on this server. The
recipient opens the share with their own session through the same handoff to
the per-view host as the owner does, never through the public link host. So
the link a recipient may copy from the address bar is useless to anyone who
is not on the list.

A share is a grant on the item, not a separate object a person has to
manage: the owner raises or lowers the level of one view or file offer.
Public and internal can coexist (published and also listed for named
people), but the control shows the widest level, because that is what
matters for who can read it.

### Read-only, and what the recipient can do with it

The recipient reads. They cannot write to the owner's workspace, run the
owner's agent or reach anything beyond the shared copy. For a file offer the
recipient can download the files, as a public reader already can: the copy
is theirs to read once it is shared.

### The same frozen copy as publishing

A share names one frozen copy (the same frozen copy as publishing): exactly
the bytes the owner shared, nothing the owner's agent writes afterwards.
When the agent offers a newer version, it is a new item. The owner, in the
browser and never through the agent, chooses one of:

- **Jaa samoille** on the new item, which prefills the people of the
  previous share and leaves the old share as it is;
- **Päivitä jako** on the old share, which moves its people to the new
  version and withdraws the old one in one step.

The agent cannot create, widen, update or withdraw a share. The agent
listener gains nothing. A share is a statement by the person, like
publishing.

### Withdrawal

- The owner withdraws one person or the whole share at any time. The
  gateway rechecks the grant on every content request (as it already does
  for publication), so an open view stops at its next request and the
  recipient's view session for it ends.
- The recipient's list keeps a quiet row *Jako peruttu* with the title, the
  owner and the time, without content, so the recipient is not left
  wondering where it went. The row can be dismissed.
- Deleting the item deletes every share of it.

### Removed people

- **A recipient's account is revoked**: their grants disappear with their
  sessions. The owner sees the person struck from the list as *Ei enää
  palvelimella*.
- **The owner's account is revoked**: every share they made ends, as their
  public addresses do today. Recipients see *Jako päättyi*.
- **A person who joins later** sees *Kaikki palvelimella* shares made before
  they joined. The level means the server's people, not a snapshot of them.
  The share dialog says so.

### Expiry

Internal shares do not expire by default; the owner may set an end date
from the same duration menu as a publication. Public links keep their
`link_max_days` cap. (Decision 4.)

### Administrator

- **Site setting.** A new `views.internal_sharing` in `site.json`, published
  like the others: `off`, `named` (named people only) or `server` (named
  people and everyone signed in). It is independent of public links, so an
  installation can keep public links off and internal sharing on, which is
  the case this work is for. Turning it off pauses every internal share;
  turning it back on resumes those not withdrawn or expired, as public links
  already behave.
- **List.** The *Jaetut linkit* row becomes *Jaot*, grouped by level:
  public links as now, then internal shares with title, owner, level, the
  number of people (names on expand), created and end date. The
  administrator withdraws a share; they never open it, as they never open a
  public address.

### Audit

- The gateway logs share created, widened, narrowed, withdrawn and opened
  as structured events with ids and level, never titles or content, beside
  its existing address events.
- The owner sees per person whether and when they first opened the share
  (*Avattu 12.4.*). That is a read receipt, so the recipient is told in the
  share's own header: *Omistaja näkee, että olet avannut tämän.*
  (Decision 3.)

## Where a recipient finds shares

On the same *Tuotokset* page the owner already uses, as a new group
*Jaettu sinulle*, with a count on the rail row while something is new. A
share is not a conversation and should not need one. A notice in the
conversation list or a message into one of the recipient's conversations
would mix another person's material into the recipient's own agent's
context, which is the thing to avoid.

Direction 2 of the round tries a stronger form, an inbox-like delivery with
a cover note. Direction 3 tries a people-first page.

## Responding: approval and comment

The motivating case is getting something approved, so view-only leaves the
recipient going outside Habitat to say "yes". The recommendation is one
response per recipient, tied to the shared copy:

- **Hyväksyn** (approve) or **Pyydän muutoksia** (changes requested), with
  an optional short comment;
- bound to the frozen copy's digest, so an approval is of exactly the bytes
  that were shared, and a *Päivitä jako* asks again instead of carrying the
  approval over;
- shown to the owner on the share and as a line in the originating
  conversation, as a notice for the person, not a message to the agent. The
  owner can forward it to the agent with one press, which quotes it as their
  own message.

Not threaded discussion: once there is back-and-forth, a shared
conversation is the right place, and the share offers *Kutsu keskusteluun*.
(Decision 2.)

## Relation to shared conversations

- A shared conversation is working together, live, with the owner's agent.
  A share is showing a finished, frozen result to someone who need not and
  should not be in the conversation.
- Today a participant sees an offer only as text. With internal sharing the
  owner's card gets *Jaa keskustelun ihmisille*, which prefills the
  conversation's members as named people. Shares are never implied by
  membership: removing someone from the conversation does not withdraw a
  share, and the owner's withdrawal control says what each person still has.
- People are chosen from the same list and identified the same way as in
  the *Kutsu* dialog (display name and avatar of a signed-in person on this
  server). That list is now read per conversation; sharing needs it at the
  account level, which is the same daemon read without the conversation.

## Where authority sits

The recipient list is an access decision, so it belongs to the gateway,
next to the addresses it already keeps in `view-links.json`. The owner's
daemon still decides the bytes and serves them only on the export-read
route. The recipient's daemon is not involved, and nothing is copied into
the recipient's home. That keeps the ADR 0032 split: the gateway gains a
grant list per address, not a new authority. It is still a change to what
the gateway decides, so it is recorded as an amendment to ADR 0032 before
implementation. (Decision 1.)

Responses (approve, comment) are the one new piece of state. They are small,
per share and per person, and stored with the grant in the gateway's file;
the owner's daemon learns of them only when the owner's browser shows them.

## Decisions for Jari

1. **Authority.** Recipient list and responses kept by the gateway with the
   address, owner daemon still serving the bytes, recorded as an ADR 0032
   amendment. *Recommended.* The alternative, the owner's daemon holding the
   list and the gateway asking it, makes every content request depend on a
   second round-trip and lets a compromised owner session widen access
   without the gateway seeing it.
2. **Responses.** View-only, or one response per recipient (approve or
   request changes, optional comment) bound to the shared copy.
   *Recommend the response*, because approval is the reason for the
   feature; discussion stays in shared conversations.
3. **Read receipts.** Owner sees who has opened, recipient is told.
   *Recommend yes*: "has my manager seen it" is the owner's most common
   question, and saying so in the recipient's header keeps it honest.
4. **Expiry.** Internal shares without an end date unless the owner sets
   one. *Recommended*; an administrator who wants a cap can get one later
   from the same setting form.
5. **Site setting.** One value with `off`, `named`, `server`, independent
   of public links. *Recommended*, so the everyone level can be refused on
   a larger server without refusing named shares.
6. **Direction.** Which of the round's three directions to build (below).
   *Recommend 1, Taso*, with the response from 2.

## The round's directions

Axis: **where the share is made and where it is received**. All three use
the same people, the same frozen copy and the same admin list.

1. **Taso.** The card's globe becomes a level control with four steps.
   Choosing people opens the *Kutsu*-style list. The recipient finds the
   share on *Tuotokset › Jaettu sinulle* and responds in the opened view's
   header. The owner sees recipients and their responses in the same
   control. Smallest new surface; sharing sits where publishing already is.
2. **Lähetys.** Sharing is sending: *Lähetä…* opens a sheet with people, a
   cover note and *Pyydä hyväksyntää*. The recipient gets it in a
   *Saapuneet* list on the rail with the note first. Responses form a short
   log under the share. Strongest for approval workflows, but it is a second
   inbox next to conversations and makes a cover note a new kind of message.
3. **Kirjanpito.** Sharing happens on the *Tuotokset* page, people-first:
   the owner sees one row per person and what each has, the recipient sees
   shares grouped by who shared them. View-only, approval elsewhere. The
   clearest answer to "who has what", but sharing is a page away from where
   the item appears.
