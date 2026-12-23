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
