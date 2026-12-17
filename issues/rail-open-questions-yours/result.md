# Keep the decision visible, not the reminder

**Recommendation for the maintainer, not a decision:** give a conversation one
open request for its owner, with a stable identity. Keep it in **Sinun vuorosi**
(Your turn) even while work continues. **Ei nyt** (Not now) sets *that request*
aside, not just the reply that mentioned it. Neither a progress report nor a
wake should make it new again. Keep the existing rules for conversations with
no such request.

For example, the agent needs a choice of date and a spending limit. Two workers
are still comparing venues. The person sees one row, reads it, answers the date
and still sees one row. They press Ei nyt. The next comparison goes into the
conversation without calling them back. A newly discovered requirement for a
signature can call them back. The agent need not paste the questions into each
comparison.

## What decides today

Source inspection at `95e2fd94c`, including the existing rail test cases; no
live reproduction. Paths and line numbers below refer to that revision.

* **Intent and guidance.** `docs/product.md:66–91` includes questions, unanswered
  replies (even read), manual raises and empty new conversations in Your turn.
  Work in progress belongs in **Käynnissä** (Running), the rest in **Hiljaiset**
  (Quiet), excluding archives. `internal/daemon/host-context.md:72–114` says to
  choose `yours` before a final ask, offer or report worth reading, but says
  “Reminding about an older open question is not a new ask.” It tells the agent
  not to repeat the list. That is good writing advice, but gives no way to keep
  the earlier decision visible independently of this reply.
* **What the command does.** `open-habitat agent section update --current
  --section yours --json` sets a timestamped choice for the current running
  launch. A repeat refreshes the timestamp without publishing a change. The
  next turn (including an automatic one), an accepted person message or archive
  supersedes it. `effective_section` echoes `yours` or `quiet`. For `running`
  it reports a pending wake or verified live wait (`held_by`), otherwise `yours`
  with `running_not_held` or `running_unverified`. This is a check at call time,
  **not** the final row: it does not resolve personal marks, worker counts or
  later settlement. See `internal/daemon/agent_section_linux.go:23–194,224–244`,
  `pi_events_linux.go:493–502`, `conversation_linux.go:1510–1522` and
  `archive_linux.go:315–318` in that directory.
* **What actually shows.** The daemon supplies facts, the browser places the
  row (`internal/daemon/snapshot_linux.go:411–429,513–528,576–667`,
  `processes_linux.go:340–360`; `web/src/app/railNow.ts:120–295`). While the
  agent works, the previous reply does not claim the turn. Pending wait checks
  delay a rise. For a normal settled reply, new **or read**, absent personal
  marks or independent attention reasons, the cases are:

| State after settlement | No choice | `yours` | `running` | `quiet` |
| --- | --- | --- | --- | --- |
| No work or wake | Yours | Yours | Yours | Quiet |
| Busy worker alone | Yours | Yours | Running | Running |
| Verified live wait for this reply, with or without a wake | Running | Yours | Running | Quiet if no other live work, otherwise Running |
| Pending wake only | Quiet | Yours | Running | Quiet |

A busy worker is **not** by itself a verified wait. A live background process
can hold explicit `running` even if it cannot hold the default. When the last
hold disappears the reply can surface without another message. `quiet`
suppresses a reply's claim; it neither stops work nor mutes the conversation.
See `web/src/components/agentPresentation.ts:57–91` and
`web/src/app/railNow.test.ts:1042–1229`. The reported outcome is possible;
worker activity alone does not establish which path was taken.

**The person's controls.** `web/src/app/App.tsx:2681–2700`,
`railNow.ts:207–255,396–417,520–523`, `internal/daemon/turn_marks_linux.go:23–41,222–278`:

* **Nosta** (Raise) is a daemon-stored personal mark, not a permanent pin.
  It sorts raised rows first. It can override a default wait or wake. While
  checking waits, or during live work without that default hold, the raise is
  not shown. A newer reply normally replaces it (the default hold is an
  exception). The person can lower it.
* **Ei nyt** matches `reply_id`, including no ID on an empty row. It suppresses
  that reply even if the agent chose `yours`; remaining live work can still
  show in Running. A different reply ID escapes it. Both controls replace the
  previous mark, survive reload across devices, and are cleared on accepted
  personal input or archive. Reading does neither. These are bounded records,
  not a history of choices. The section command does not tell the agent which
  reply the person put aside.

**Signals that look similar but answer different questions:**

* `pending_question` is a live Pi UI request, including an approval, not a
  question inferred from prose. A live request claims Your turn independently
  of the reply and has no ordinary Ei nyt action. The ask mark uses its kind;
  settlement clears it (`internal/daemon/pi_events_linux.go:439–480,534–541`,
  `pi_approval_linux.go:15–23`; `web/src/app/railNow.ts:241–256,383–428`).
* Worker `awaiting_input` feeds worker details, not a durable question to the
  owner. Even a worker blocked at startup can have it. A worker asking its
  parent counts as working; the parent owes the answer. The rail gets working
  and idle counts. Without live work, an idle worker or failed worker can
  independently require review even under `quiet`; a busy sibling prevents
  the idle-only rise. See `internal/daemon/spinoffs_linux.go:211–241,830–846`,
  `spinoff_activity_linux.go:95–110`, `web/src/components/BackgroundStrip.tsx:1234–1292`
  and `web/src/app/railNow.test.ts:636–647,752–801`.
* Unread means a reply has not been seen, not that a decision is missing.
  “odottaa sinua” counts conversations in Your turn, not open questions.
  Workspace hints, the navigation badge and next-waiting navigation use that
  list. A new reply ID can create a fresh sound opportunity even if the row
  never changed sections. See `web/src/app/conversationStore.ts:348–395`,
  `railNow.ts:396–405,442–505`, `App.tsx:3755,4056`, `attentionSound.ts:266–312`.

## Cases to decide

Here “wanted” is the proposed rule. An **open request** means the owner owes
an answer, permission or action for a still-live commitment. Other work need
not be blocked. A new result the person asked to read remains a separate reason
to raise a reply. Routine progress is not such a result.

| Case | Today | Wanted | What the agent can know |
| --- | --- | --- | --- |
| Older decision; workers continue or finish | The earlier choice expires. A verified wait or held `running` hides the new reply; a worker alone need not. | Keep one Yours row, with work still visible, through progress and settlement. | Which branch of work needs the owner, not the final rail position. |
| Two questions, one answer | An accepted message clears personal marks and supersedes the choice, regardless of meaning. | Keep the same request for the remainder; no new alert. Clear after the last answer. | Match explicit answers to requirements. Do not invent missing answers. |
| Ei nyt, then another report or the last wait ends | Same ID stays dismissed; a new report gets a new ID, even with no `yours` call. | Keep the same request aside across both changes. Nosta restores it. A genuinely different decision may rise. | Whether the work now needs something different, not whether the person clicked Ei nyt. |
| Wake in this conversation | Turn start clears the choice. Another pending wake can hide the report; a final wake can return it to Yours. | Neither lose an active request nor revive a dismissed one. Deliver a specifically requested reminder as new news. | The wake note and work outcome, not whether time passing means consent. |
| Recurring scheduled run | A fresh conversation each time. Default `always` uses normal placement. `attention` writes `quiet` on `done`, even over `yours` for a prose question. A live UI question observed as `asks` avoids that write. | Never inherit another run's request. Honour a real request in this run even under `attention`; keep routine success quiet. | This run's needs, not whether a similar earlier run was answered. |
| “Teenkö?” (Shall I?) versus an explicit question | Both are ordinary text. | Count it if a decision is needed to proceed; not a courtesy offer, rhetorical question or optional next step. | Why it asked and whether it has authority or an agreed default. Punctuation proves nothing. |
| Owner changes topic, delegates, cancels or supplies a default | Any message can supersede the old placement. | Retain a still-needed independent decision; close one made moot, delegated away or withdrawn. Do not treat silence as approval. | Explicit instructions and dependencies, not implied rejection from a topic switch. If unsure, preserve the existing state without another alert. |
| Participant asks or is asked; worker asks parent | The owner's rail has no prose addressee test. A participant reply can fall through to Yours; participants have a separate shared list. Some participant turns cannot use tools. | No owner request for another person's business. Keep an existing owner request; actual owner approval still surfaces. | Turn attribution and explicit addressee, not a participant's authority to clear the owner's decision. |
| Agent repeats the list on every turn | Each ordinary reply can claim attention and sound again. | One row, one initial alert opportunity. Rewording, adding context or narrowing the list is not a new request. | Whether a new action is needed; no reliable text comparison. |
| “Leave me alone” | `quiet` lasts one turn. Quiet membership alone may just mean a pending wake. | Set the outstanding request aside for the requested interval; no revival by progress. Do not infer a mute from the section name. | The stated scope or end condition, not an unstated expiry. |
| No decision left, work continues or ends | Ordinary reply fallback can still raise progress; a read final result stays up. | End the request without promoting housekeeping. Preserve a genuinely new deliverable and ordinary unanswered replies. | Whether there is a deliverable versus a status update. |
| Restart, silent turn, cut, failure, archive | A verified silent turn can retain the previous reply, not the prior turn's choice. Crashes/cuts can stay in Running, turn errors in Quiet. Archive excludes the row and clears marks. | Preserve committed requests over restart and silence; never create one from an aborted draft. Keep failure evidence visible. Archive ends the request. | The agent cannot certify delivery, persistence or concurrent actions. The host can. |

Additional evidence: `internal/daemon/scheduled_wake_linux.go:638`,
`schedule_runs_linux.go:80,778,881–905,930–977` versus the intended prompt in
`internal/scheduleblock/scheduleblock.go:99`; `internal/daemon/process-extension.mjs:990–1046,1152–1155`,
`shared_facts_linux.go:266–324`, `web/src/app/SharedConversation.tsx:44–108`;
`internal/daemon/process_interrupted_linux.go:309–332` and `web/src/app/railNow.ts:247–293`.

## Options

**A. Change the guide only (small).** Tell the agent to choose `yours` every
turn while an answer is due, even over workers and wakes, unless asked for
`quiet`. Update the embedded text, skill, help and wording tests; replay two
successive replies with Ei nyt in between. That replay exposes the limit:
the second reply escapes dismissal and may sound again. The opposite instruction
loses requests after automatic turns. Neither fixes scheduled `attention` or
turn-local quiet. Do not promise this solves the problem.

**B. Store a waiting yes/no flag (medium).** Set on asking, clear on resolution,
let it override worker and wake defaults and scheduled success. Test partial
answers, missed clears, restart, archive, quiet and mark precedence. It removes
the need to repeat the ask but can stick forever. If Ei nyt or `quiet` just
hides one reply, the flag revives it; if it hides the flag until false, a new
question while true is lost. Clearing on any input loses partial answers.
A flag alone also does not suppress the ordinary new-reply fallback or sound.

**C. One identifiable request per conversation (recommended, medium plus).**
Extend B with a host-assigned identity and a personal dismissal for that
identity. No question database, transcript classifier or per-question UI.
The distinction worth paying for is **same need versus new need**, not the
number of question marks. This still depends on the agent recognising changes;
it cannot repair an unmarked initial ask or prove a forgotten request obsolete.

* Proposed `section update` operations: `--waiting open` is idempotent while
  open; `new` replaces the identity for a materially new obligation, keeping
  any outstanding remainder together; `clear` ends it. Omission preserves it.
  Expose the current request reference to the authorised agent, not a copy of
  the text. Recheck it when changing or clearing it. Commit only with the
  corresponding successful reply. Repeated calls in one turn must not create
  multiple requests. A stale turn must not undo newer personal actions.
* An active request wins over ordinary work, including during automatic turns,
  and over scheduled success. Preserve work and failure indicators. Ei nyt
  dismisses both the current reply and the current request. Keep this dismissal
  separate from the reply mark cleared on input. Nosta restores it. `quiet`
  **by personal request** sets it aside too; a wake default or automatic
  schedule write must not do that. Keep the dismissal if the person later
  answers only part of the request. For a broader quiet instruction, respect
  its scope even for new asks; use an agreed wake for an explicit time, not
  an inferred timer. No general-purpose mute preference in this change.
* While the request persists, ordinary follow-ups must not independently
  claim Yours through the reply fallback. Keep unread information separate.
  When dismissed, show Running for actual work, otherwise Quiet. Explicit
  `yours` **without a waiting operation** can still deliver distinct news;
  it must not reopen the dismissed request. A live UI question, failure or
  manual mark retains its independent meaning. Do not let a close-only update
  resurrect the last question. Keep the existing no-request defaults.
* Count the row once. Notify on the opening event, not each new reply or
  reappearance after work, reading, reload or Nosta. A stable sound key alone
  is insufficient if it disappears and returns between observations. Test
  these transitions as well as B's lifecycle cases. The additional cost is in
  the daemon, wire contract, controls and notification logic, not the prose.

## Proposed guide text for C (English, not current commands)

> **The rail**
>
> On a turn where you can use tools for the owner, check the current request.
> When the conversation owner needs to answer, approve or do something for
> work they still want, mark it before your final reply, even if workers are
> busy or another wake is pending:
>
> `open-habitat agent section update --current --section yours --waiting open --json`
>
> Ask clearly once. The request keeps the conversation in *Sinun vuorosi*.
> Leave it alone on progress turns and wakes. Do not repeat the list or raise
> it again. A partial answer leaves the rest open. A change of topic is not an
> answer. A courtesy offer, a question for another participant or a worker
> waiting for you is not a request for the owner.
>
> Use `--waiting new` instead of `--waiting open` only when the owner now
> owes a different decision or action. Never use it to remind them. When
> nothing remains to answer, including when the work is cancelled, add
> `--waiting clear` to your section choice. Choose `quiet` for a closing
> update with nothing new to read.
>
> Respect *Ei nyt*. If the person asks for quiet, choose `quiet` and do not
> call them back until they ask or the agreed condition is met. *Nosta* lets
> them bring the request back. Never treat silence as permission.
>
> For a separate new result or offer worth their attention, use
> `open-habitat agent section update --current --section yours --json`.
> Do not use it just to report routine progress. Without an open request or
> a section choice, a verified live wait keeps the reply in *Käynnissä*, a
> pending wake alone puts it in *Hiljaiset*, and other replies normally go
> to *Sinun vuorosi*. Choose `running` while work continues or a wake is
> pending. For routine progress with no request and no work or wake left,
> choose `quiet`. Check `effective_section` and any warning; do not promise a move.
> Section choices last one turn. The request lasts until resolved or archived.

## Done when, if chosen

1. Prove the example above end to end with synthetic conversations. Include a
   read reply, two devices, a second report after Ei nyt, a different decision,
   Nosta, a partial answer, cancellation and a final result. Assert row, work
   mark, count, next-waiting target, unread state and sound opportunities, not
   just command success. No transient rise while checking waits.
2. Cover the table in daemon and browser tests, including no choice, explicit
   sections, mixed workers, last wait ending, wake chains and separate runs
   under both notification modes. Contrast `asks` with a completed prose ask.
   Verify participant-only turns cannot set or clear an owner request, and
   real approvals, errors and interrupted work remain visible.
3. Test stale launches, duplicate operations, dismissal racing settlement,
   silent/failed replies, restart, reconnect, archive and restore. Keep state
   bounded and per user in the existing daemon-owned mark mechanism; do not
   silently evict an active dismissal. Start wire changes in `contracts/v1/`,
   regenerate and check drift. No new cross-user authority.
4. Align `internal/daemon/host-context.md` (including reminders),
   `internal/cli/agent/SKILL.md:114–161`, `internal/cli/help.go:180`, schedule
   prompts, both languages of in-product explanations and the old assertion
   in `internal/daemon/host_context_linux_test.go:149`. Verify existing
   no-request placement tests still pass. The implementation and its tests
   wait for the maintainer's choice.

## Prototype round 1

Round `design-system/prototypes/rounds/2026-12-16-avoimet-kysymykset-zyfex6/`.
Build it with `node design-system/prototypes/build-round.mjs rounds/2026-12-16-avoimet-kysymykset-zyfex6`;
the page is `design-system/prototypes/dist/2026-12-16-avoimet-kysymykset-zyfex6/offline.html`
(untracked). `check-round` passes for all three directions in Päivä and Yö at
1440 and 390 px; Korkea kontrasti is in the page's Teema menu and was checked by
screenshot. Screenshots are regenerated by the same check and are not kept.

Following the maintainer's direction, the opaque request of option C becomes a
**list of open questions** with its own element, holding all three kinds:
questions Pi asks in its reply, a worker's question that the conductor raises,
and Pi's live blocking question. Each question is open, answered (in the
element or in a message), set aside with Ei nyt, or obsolete. The agent adds
and closes questions and does not repeat them in its text; the reply only says
"Kysyi 4 asiaa · 3 auki". The rail follows the list: an open question that is
not set aside, or a live Pi question, keeps the row in Sinun vuorosi, with the
count on the row; otherwise it falls to Käynnissä or Hiljaiset. The page plays
one synthetic story in every direction: a quick yes/no, three decisions of
different weight (one with options, one outward-facing, one free text), a
partial answer written in the conversation, Ei nyt, a question that goes
stale, a worker's question, a live question at the same time, everything set
aside (the row drops to Käynnissä) and Palauta.

The axis is **where the list lives**:

| Direction | What it decides | Wins when | Costs |
| --- | --- | --- | --- |
| **Nauha** | A pinned Odottaa sinua strip above the composer: question list on the left, the chosen one with its answers on the right. A new or live question comes forward. | Answering is next to writing, so "answer in the element or just write" is one place. The live Pi question already lives near the composer. | Takes height while anything is open; a question is away from the message that explains it. |
| **Kohdallaan** | A card under the message that asked; answered and stale cards shrink to a line with the outcome. A header counter ("2 odottaa · Seuraava") jumps between open cards. | Context stays with the question; the transcript is the record. | In a long conductor conversation the old question is far up; the counter is the only pointer. |
| **Lista** | A side panel of open questions across conversations, grouped by conversation, with Sivussa and Käsitellyt sections. | One inbox for everything waiting on the person. | A second place beside the rail that says nearly the same thing; a third column, and on the phone it pushes the conversation down. |

**Recommendation: Nauha.** The problem started in the conductor conversation,
where questions accumulate across many progress turns; the strip keeps them in
view however long the conversation gets, and the rail count matches what the
strip shows. Keep Kohdallaan's line in the transcript ("Kysyi 4 asiaa · 3
auki") so the place it was asked stays findable. Lista duplicates Sinun vuorosi;
if a cross-conversation view is wanted, it belongs in the rail row, not a new
panel.

The view assumes host facts that do not exist today: questions stored per
conversation with an id, text, options, source (reply, worker, live) and state;
a personal Ei nyt per question; and an answer from the element delivered to the
agent as an ordinary message. The live Pi question is shown in the same
element but keeps its present semantics (blocks the turn, no Ei nyt). The
agent-side sketch (`ask add`, `ask close --answered|--obsolete`, `ask list`)
and how it relates to option C are in the round's `NOTES.md`; the contract is
not designed.

**Question for Jari:** which direction, and what should round 2 prototype
next: (a) the chosen element's details, such as its collapsed state, many
open questions and answering on the phone; (b) how an answer travels back to
the agent and appears in the transcript; or (c) the rail row and the next
waiting navigation when one conversation holds several questions?

## Prototype round 2

Round `design-system/prototypes/rounds/2026-12-16-avoimet-kysymykset-2-st37w3/`.
Build it with `node design-system/prototypes/build-round.mjs rounds/2026-12-16-avoimet-kysymykset-2-st37w3`;
the page is `design-system/prototypes/dist/2026-12-16-avoimet-kysymykset-2-st37w3/offline.html`
(untracked). `check-round` passes for all three directions in Päivä and Yö at
1440 and 390 px through the whole 16-step story; Korkea kontrasti is in the
page's Teema menu and was checked by screenshot. Screenshots are not kept.

The story, states and rail rule are round 1's. What changed, following the
maintainer's feedback:

- **No answering in the element** except a plain yes/no question, which keeps
  Kyllä/Ei. Every question has the quote control of `reply-to-message` (the
  same reply arrow; icon only on a yes/no question, for "yes, but…"). It puts
  the question into the field as the existing quote ("Vastaat kysymykseen",
  two lines, ✕), and the person answers in ordinary text. Options are shown as
  text, not buttons.
- **The agent closes the question.** The sent message carries the quote
  ("Agentin kysymys"). Until the agent's next reply the question reads
  *Vastasit · Pi kirjaa*: no longer counted as open and no longer holding the
  row in Sinun vuorosi, but still in the list. The reply closes it; the
  transcript gets "Pi sulki kysymyksen … → To 14.1." and the list and counts
  update. The date answer leaves the budget open (partial answer).
- **A chip of its own**, a quiet pill like the context ring and the model
  chip. The glyph carries the state (filled ? open, orange ! Pi waiting,
  dashed: all set aside, outline: none), the value the count ("4", "1", "0",
  "2 sivussa"). Pressing it opens the list or, when it is already open, brings
  it into view and focuses it. The Siru buttons show 1 and 0; the story covers
  several and all set aside.

The axis is **where the list lives: above the composer or on the left**. Left
gets two readings, because "left" can mean the navigation or the conversation:

| Direction | What it decides | Chip | Wins when | Costs |
| --- | --- | --- | --- | --- |
| **Nauha** | Round 1's strip above the composer; Pienennä hides it. | In the composer toolbar beside the model chip. | The quote lands right below the question it came from; reading, quoting and writing are one place. The live Pi question already lives by the composer. | Height above the field while it is open; on the phone it competes with the keyboard. |
| **Sivupalkki** | The questions are indented under the conversation's row in the rail and move with the row between Sinun vuorosi, Käynnissä and Hiljaiset. | In the header beside the context ring. | The rail and the list are visibly one thing: the row is in Sinun vuorosi *because of* these questions. | A tall rail in a 296 px column with wrapping text. On the phone the rail is a separate screen, so quoting means leaving the list for the field. |
| **Paneeli** | The conversation's own column between rail and transcript, with room for detail and a Käsitellyt section. | At the start of the header, over the panel, like a panel key. | Many questions with background to read. | A third column for a list that is often one to three items; on the phone it is a sheet above the conversation. |

Of the two left readings, **Sivupalkki** is the better one: it says something
the panel cannot (why the row is where it is), while the panel is a third
column for little content, the same objection as round 1's Lista.

**Recommendation: Nauha.** The quote changes the weighing in Nauha's favour:
answering is now always writing, so the question belongs next to where one
writes. Sivupalkki separates the two on the phone and makes the rail grow
with the questions. Every direction keeps the row's meta text ("2
kysymystä", "2 sivussa") and the transcript line "Kysyi 4 asiaa · 3 auki",
which is now a button that opens the list.

The view assumes one host fact beyond round 1: a sent message can quote a
question by its id, as `reply_to` quotes a message today, so the host can show
*Vastasit · Pi kirjaa* and the agent knows what was answered. The host never
closes a question for the person; the agent does, with `ask close --answered`.
Kyllä/Ei still closes immediately. The round's `NOTES.md` has the details.

**Question for Jari:** which direction, and what next: (a) Nauha's details:
its collapsed state, when it opens by itself, ten or more questions in a long
conductor conversation, and the phone with the keyboard up; (b) the agent's
side: what shows when the agent replies but does not close a quoted question,
or closes the wrong one, and how the person corrects it; or (c) the rail and
next-waiting navigation across conversations that each hold questions?

## Prototype round 3

Round `design-system/prototypes/rounds/2026-12-17-avoimet-kysymykset-3-r8k2pv/`.
Build it with `node design-system/prototypes/build-round.mjs rounds/2026-12-17-avoimet-kysymykset-3-r8k2pv`;
the page is `design-system/prototypes/dist/2026-12-17-avoimet-kysymykset-3-r8k2pv/offline.html`
(untracked). `check-round` passes for all three directions in Päivä and Yö at
1440 and 390 px through the whole story (25–27 steps each); Korkea kontrasti
is in the page's Teema menu and was checked by screenshot. Screenshots are not
kept.

Following the maintainer's feedback on round 2, the list lives in the
right-hand panel beside the conversation, where views, files, the editor, the
guide and the server browser open. The production panel holds one item at a
time with its own header, a "Takaisin: …" row for the previous item, a
per-conversation memory, and on the phone it covers the conversation with
"Keskustelu" to return. The story is round 2's, plus a view opened into the
panel, a worker's question arriving while the view is open, and two other
conversations with open questions (one yes/no, one quoted answer).

The axis is **what right the questions have to the panel**:

| Direction | What it decides | Wins when | Costs |
| --- | --- | --- | --- |
| **Välilehti** | The questions are one panel item among the others. The person opens them (chip, or the reply's "Kysyi 4 asiaa"); with a view also open, tabs switch between them. A question behind the view only marks its tab; a blocking one turns it orange. "Tämä keskustelu / Kaikki" shows every conversation's open questions, a yes/no one answerable in place. | The panel stays the person's: nothing moves under them, and Kaikki is one place for everything waiting. | Nothing pulls the person to the questions except the rail and the chip; a new question behind a view is a dot. A tab row is new chrome for the panel. |
| **Oletus** | The panel opens itself to the questions while the conversation is in Sinun vuorosi and nothing else is chosen. A view displaces them into the existing back row ("‹ Kysymykset · 4 auki", highlighted when a new one arrives); a blocking question takes the panel back. When nothing is open the panel returns to the view or closes. Other conversations are rows under "Muualla odottaa sinua". On the phone a bar above the field offers them instead of covering the conversation. | Opening a waiting conversation shows what it waits for without a click, which is the problem the issue started from. Reuses the panel's own back row. | The panel changes on its own; the person must learn that ✕ means "not in this conversation until something new". Wide screens only: on the phone it is a bar. |
| **Kaistale** | One line at the top of the panel ("? 4 odottaa · Kirjoitetaanko…") stays above any view and unfolds over it into the list; without a view the panel is narrow and the list open. A blocking question's Kyllä/Ei is on the line itself; all set aside reads "2 sivussa · Palauta". On the phone the line stays at the top of the conversation even when the sheet is aside. | Questions and the view are visible at the same time; the line is always there and never displaces anything. | The unfolded list covers the view's top; one line shows one question, so the rest are a click away. |

**Recommendation: Oletus, with Kaistale's line as its phone form.** The issue
exists because a conductor conversation kept the person waiting without their
noticing; Oletus is the only direction where entering such a conversation
shows the open questions without another action, and it reuses the panel's
existing back row instead of adding tabs or a new strip. On the phone,
covering the conversation by itself is too much, so the bar above the field
(or Kaistale's line under the header) is the honest form. Take Välilehti's
"Kaikki" grouping into Oletus's "Muualla odottaa sinua" only if
cross-conversation answering turns out to matter; otherwise the rail already
says it.

Host facts the view assumes beyond round 2: the browser needs each
conversation's open-question count and texts (the rail has only row states
today), a panel memory selection `{kind: "questions"}`, and, for Oletus, a
per-conversation "closed here" mark cleared by a new question. Details are in
the round's `NOTES.md`.

**Question for Jari:** which direction, and should the questions open by
themselves on the phone at all, or only on wide screens?

## Prototype round 4

Round `design-system/prototypes/rounds/2026-12-17-avoimet-kysymykset-4-b7q4n2/`.
Build it with `node design-system/prototypes/build-round.mjs rounds/2026-12-17-avoimet-kysymykset-4-b7q4n2`;
the page is `design-system/prototypes/dist/2026-12-17-avoimet-kysymykset-4-b7q4n2/offline.html`
(untracked). `check-round` passes for all three directions in Päivä and Yö at
1440 and 390 px through the whole story (15–16 steps each); Korkea kontrasti
is in the page's lab bar. Screenshots are not kept.

Following the maintainer's feedback on round 3, the model is settled: the
right-hand panel has no tabs and shows what was last opened; a bar above the
composer opens the questions there, and the panel's existing "Takaisin: …"
row returns to the view they replaced. This round designs only the notice,
on production components: the rail, header, transcript, Composer (the
notice sits in its `beforeField` slot), the background strip with one
working worker, the next-waiting row ("Sillä aikaa · 2 odottaa sinua") and
the view panel with its resident row. The notice sits last in the stack,
nearest the field, because answering is writing and a quoted question
becomes the field's first row.

The axis is **how much the notice carries**:

| Direction | What it decides | Wins when | Costs |
| --- | --- | --- | --- |
| **Rivi** | One line, the next-waiting row's sibling in the turn colour: "4 avointa kysymystä · Näytä ›". A blocking question turns it orange: "Pi odottaa vastaustasi · 5 avointa". With the questions in the panel it is pressed and reads "Sulje". No dismiss; all set aside reads "2 sivussa"; it shrinks away when nothing is open. Other conversations stay in the next-waiting row. | It is one more row of a kind that already exists, costs one line on the phone, and never says anything that is not true for long. | The person must open the panel to see what is asked, even for a single yes/no. |
| **Uusin** | A card with the newest question (a blocking one first) and Kyllä/Ei or Vastaa, "Kaikki 4 ›" for the panel, and ✕ (Ei nyt) that folds it to a "? 4 sivussa" pill until a new question arrives. It steps aside while the panel shows the questions; when the last one is answered it says "Kaikki kysymykset vastattu · Pi jatkaa" briefly. | Most questions are answered without opening anything, which is the fastest path. | The tallest notice, worst on the phone with the keyboard up; it duplicates the panel's first card, and its own Ei nyt is a second dismissal next to the question's. |
| **Yhteinen** | One line for everything waiting for the person, in the next-waiting row's place: "? 4 kysymystä tässä" and "2 muuta odottaa · Asuntolainan vertailu, Muutto Tampereelle". Both halves open the same panel, where other conversations' questions form their own group (yes/no answerable in place, otherwise Siirry). | One place says everything that waits, and a yes/no elsewhere can be answered without leaving. | Mixes two meanings in one line, and needs every conversation's questions in the browser. |

**Recommendation: Rivi, with Uusin's naming only for a blocking
question.** The bar's job is to say that something waits and open the
panel; the panel is where questions are read and answered. Rivi does that
with the least height and fits beside the next-waiting row, which already
covers other conversations. The one case where the count is not enough is
when Pi has stopped: then the line should name the question ("Pi odottaa:
Saanko poistaa vanhan julkaisuhaaran release/2026-10?") so the person sees
what blocks work without opening anything.

Host facts the view assumes beyond round 3: none for Rivi and Uusin (this
conversation's questions and the existing waiting list); Yhteinen needs
every conversation's open questions in the browser. Uusin's notice
dismissal is browser memory per conversation and does not change the rail.
Details are in the round's `NOTES.md`.

**Question for Jari:** which notice, and should a blocking question name
itself in the line (the recommendation) or only change its colour?
