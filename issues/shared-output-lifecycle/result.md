# Prototype round 1: the four shared-output follow-ups

One round covers `shared-output-lifecycle`, `shared-output-responses`,
`shared-output-read-receipts` and `shared-output-reach-and-administration`:
`design-system/prototypes/rounds/2026-12-21-jaon-jatko-1/`. Its `NOTES.md` has
the reasoning, the states, the host assumptions and the questions in full.

**Axis:** how much of sharing sits in the card's share control and how much
in a place of its own.

| Direction | Decides | Cost |
| --- | --- | --- |
| 1 Valikossa | Everything is in the share menu; the recipient answers from a header menu. | Four people already overflow the menu; the answer is behind a press. |
| 2 Tuotoksen yllä | The menu only shares; opens, answers and a new version sit above the opened output, for owner and recipient alike. | Takes height from the content; following up means opening the output. |
| 3 Omassa paneelissa | No menu; a separate sharing panel with versions and events, and an opening page before the content. | The most new surface; the panel hides the output. |

**Recommendation:** direction 2.

**Would I build it** (Jari decides):

- Lifecycle: yes, first. Update share matters most.
- Responses: yes, second. Approval was the reason for sharing.
- Read receipts: not yet; only the recipient's own new mark and count.
- Reach and administration: the administrator's list and withdrawal yes;
  Everyone on the server and expiry when someone needs them.

**Questions for Jari:** whether to build any of this and in which scope;
which direction; whether the owner sees who opened; whether *Vie agentille*
fills the message field (recommended) or sends at once; whether the
administrator sees recipient names or only their number (recommended).

**Checks:** `check-round` passes with 208 captures (three directions, light
and dark, 1440 and 390 px). A press-through of the story passes for every
direction at both widths: same-people keeps both versions, listing a share
records no open, an update starts receipts and answers over, an
administrator's withdrawal and a withdrawal while paused reach the
recipient's list. Captures at DSF 2 (every viewer in every situation) and the
two scripts are in `/var/tmp/agent-keep/2026-12-21-jaon-jatko-1/`. The built
page is the untracked
`design-system/prototypes/dist/2026-12-21-jaon-jatko-1/offline.html`.

# Prototype round 2: a share that follows its output

Round `design-system/prototypes/rounds/2026-12-23-elava-jako-1/`; its `NOTES.md` has the
states, the host assumptions and the reasoning in full.

**Axis:** how much the owner controls each update.

| Direction | Decides | Cost |
| --- | --- | --- |
| 1 Seuraa aina | Every new version reaches the recipients at once. | A mistake stays visible until the agent fixes it or the owner ends the share. |
| 2 Voit palata | New versions go out by themselves; the owner's card says what went out and can go back. | A recipient may see a mistake before it is taken back. |
| 3 Agentti ehdottaa | The agent prepares the version and the owner presses Julkaise. | The share goes stale while the owner is away. |

**Recommendation:** direction 2. Going back pauses updates until the owner
resumes them. Public links stay frozen, with one press to move the link to
the new version. Recipients see the current version, when it changed and the
agent's one-line summary, not earlier versions. Deleting the output ends the
share.

**Authority:** directions 1 and 2 let the owner's agent change content other
people already see, though never who sees it. That reverses ADR 0032's "a
share never follows later exports" and needs an amendment before
implementation. Direction 3 gives the agent nothing new.

**Questions for Jari:** which direction; whether the agent may change what
named recipients see without the owner's press (recommended yes); whether
going back pauses updates (yes); whether recipients see earlier versions
(no); whether public links stay frozen (yes).

**Checks:** `check-round` passes with 252 captures (three directions, light
and dark, 1440 and 390 px). Built with
`node design-system/prototypes/build-round.mjs rounds/2026-12-23-elava-jako-1`
into the untracked `design-system/prototypes/dist/2026-12-23-elava-jako-1/offline.html`.

# Implementation: direction 2, Voit palata

Behind the sharer's default-off experiment `following-shares` (*Jako seuraa
uusia versioita*), which also needs `internal-sharing`. ADR 0032 has the
amendment. Recipients need no switch.

**What changed**

- The owner's daemon decides what is the same output (conversation, source,
  and a view's entry file) and gives the gateway an opaque key, never a path.
  An offer waits up to 20 s for what became of the share, and the reply carries
  `share: {state, people}`: `updated`, `held_by_owner`, `superseded`,
  `not_updated` or `unconfirmed`. `--change` is the optional one-line note.
- The gateway owns the share, its versions with their digests, and the pause.
  While an owner has a following share, one bounded request waits at their
  daemon. A step back is immediate, wins over an update being recorded and
  holds later versions until the owner resumes.
- A recipient's session is bound to the version it opened, on an origin of its
  own. A replaced version stays readable in that session; one taken back does
  not.
- The owner's card says which version others see, with *Palauta klo …* or *Jaa
  tämä ja jatka*; the opened output lists the versions. A frozen share follows
  only after *Päivitä jakoa uusilla versioilla*.
- The recipient sees the update line with *Näytä nykyinen*, a mark until the
  version is opened, and a dismissible row when the share ends or the output
  is removed.
- A public link stays put; *Vie linkkiin* moves it, with its address and end
  date, to the newest version.
- Texts in Finnish, US and UK English and Simplified Chinese (the Chinese has
  not been read by a native speaker).

**Proof**

- Go: gateway, daemon and CLI packages in full. New cases, also under the race
  detector: two offers at once, going back, ending and removing a recipient
  during an update, an older version deleted from the home, restart, rewritten
  manifests, link move.
- Browser: `view-share-follow.spec.ts`, two signed-in people, Finnish and
  English at 1440 and 390 px with axe, plus switching a frozen share and moving
  a link. `view-shares` and `settings-experimental` still pass.
- Independent review: GPT-6 Astra as finder, Claude Fable 5.2 as verifier. Ten
  confirmed findings: nine fixed, one is a limit below (old content address).

**Limits**

- The browser host's two people share one Unix user. Separate accounts and a
  real installation are untried, as are WebKit and phones other than by width.
- A person with a following share keeps their daemon running.
- An older release cannot read `view-links.json` while it holds a following
  share (`docs/operations.md`).
- Right after a daemon restart, an offer can go out before the gateway is back,
  and the reply then has no `share`. The card is right.
- An output over 1 GiB cannot be shared, so such a version never goes out; the
  card says it has not reached the share.
- Without `views.link_origin`, a moved link's earlier *content* address stops
  working. The address Habitat shows and copies keeps working.

## Decisions for later review

| Choice | Alternative | Why |
| --- | --- | --- |
| A replaced version stays readable in a session that has it open (at most 12 h); a taken-back one ends at once | End every older session at each update | Content must not break under a reader; the owner's step back is the tool for mistakes |
| Removing the version others see ends the share, even if a newer one exists | Move on to the newer version | Removal is the clearest sign to stop, and showing less is the safe side |
| Turning the experiment off does not pause shares that already follow | Pause them | Same rule as the internal sharing experiment; the card still pauses |
| Sharing an older version starts held there | Show the newest at once | The owner pressed share on that version |
| Which version a recipient has opened stays in their browser | Keep it in the gateway | The gateway would hold a read receipt, which is undecided; the mark is per device |
| Ended rows only for following shares, for 90 days | For every named share | Outside the experiment nothing changes |
| A view's entry file is part of what makes the same output | Source path alone | Two pages of one folder are two reports, as the conversation's list already treats them |
| Moving a link gives its address to the newer version's own reservation | Let one address change what it reads | An address still names one frozen copy |

## What to try

Needs an installation with `views.internal_sharing` set to `named` and two
accounts. Turn on both experiments, share a view with someone on the server, ask the
agent to change it, and go back from the card.
