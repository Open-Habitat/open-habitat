---
created: 2026-12-16
updated: 2026-12-17
type: improvement
reporter: jari
status: in-progress
priority: normal
lane: rail-open-questions
preparation: pending
---

# Open questions should keep a conversation in Sinun vuorosi

_Source: chat_

## Description

The agent guide shipped to every Habitat agent (`internal/daemon/host-context.md`, section "The rail") says:

> When you ask, offer or report something for the person to read, raise it before your final reply … Reminding about an older open question is not a new ask. Don't repeat open questions in every update.

In practice this leaves a conversation in **Käynnissä** (workers running) or **Hiljaiset** while the person is the one holding things up. A maintainer's conductor conversation had several decisions waiting for him. The agent kept reporting progress and correctly followed the guide, so the conversation stayed in Käynnissä, and he only noticed when he opened it by chance. His comment: it should have been raised to Sinun vuorosi, since there are open questions it wants answered.

The rule exists to stop an agent from raising the conversation on every turn just because it repeats an old question. Both concerns are real.

Expected: a conversation goes to **Sinun vuorosi** whenever something waits for the person, including a question asked earlier and still unanswered. This also holds while workers run. It does not bounce back up after the person has deliberately set it aside (Ei nyt), and it does not rise on a turn where nothing waits for them.

## Corner cases to settle

- Workers run, and an older question is still unanswered.
- The person answered only part of the questions.
- The person pressed **Ei nyt** and the agent then reports again with the same open question.
- A wake or scheduled turn reports back while a question is still pending.
- The question was implicit ("Teenkö?") versus explicit.
- The person moves on to another topic without answering. Is the old question still waiting?
- A multiplayer conversation where a participant, not the person, has an open question.
- An agent that repeats the question list every turn: is the rise noise?
- Quiet by request ("Hiljaiset"): the person asked to be left alone.

Decide whether this is guide text only, or needs a durable "waiting for the person" marker that the agent sets and clears, so that the rail does not rely on each turn's judgement.

## Comments

### 2026-12-16T10:02:36Z · @agent

Analysis ready in [result.md](result.md). The choice waits for Jari: should Ei nyt follow the same outstanding request across replies rather than just the reply ID?

### 2026-12-16T10:26:42Z · @conductor

Maintainer direction 16.12.2026: rather than a single opaque request, keep open questions as their own list with a UI element, unified with the existing agent-question concept (Pi's live questions, worker asks). Next action: prototype round.

### 2026-12-16T10:33:39Z · @agent

The embedded guide, bundled agent skill and section-update help now say to choose `yours` when an earlier question still needs the person’s answer, without repeating the question in each update. This changes guidance only; it does not implement a request marker or an open-question list.

### 2026-12-16T10:35:29Z · @agent

Prototype round 1 is in result.md: three directions for the open-question list (Nauha, Kohdallaan, Lista); recommendation Nauha. Waiting for Jari: which direction, and what round 2 should prototype.

### 2026-12-17T09:57:17Z · @conductor

Round 2: Jari prefers Sivupalkki, but on the right, in the side panel space next to the conversation where views and the editor open. Round 3 explores that (17.12.2026).

### 2026-12-17T10:11:38Z · @agent

Prototype round 3 is in result.md: the questions in the right-hand panel, three directions (Välilehti, Oletus, Kaistale) on what right the questions have to the panel. Recommendation Oletus, with Kaistale's line or a bar above the field as its phone form. Waiting for Jari: which direction, and whether the questions should open by themselves on the phone at all.

### 2026-12-17T10:23:58Z · @conductor

Round 3: no tabs; the right panel shows what was last opened. A bar above the composer ('Avoimia kysymyksiä') opens the questions in the panel. Round 4 riffs on that bar (17.12.2026).

### 2026-12-17T10:40:10Z · @agent

Prototype round 4 is in result.md: the notice above the composer, three directions on how much it carries (Rivi: a count line; Uusin: the newest question with Kyllä/Ei or Vastaa and its own Ei nyt; Yhteinen: one line for this and other conversations). Recommendation Rivi, naming the question only when Pi is stopped by it. Waiting for Jari: which notice, and whether a blocking question names itself in the line.

### 2026-12-17T10:44:03Z · @conductor

Round 4: Jari chose 1 Rivi (17.12.2026). Implement.

### 2026-12-17T11:19:47Z · @agent

Open questions use a native Pi branch record rather than a reconstruction from prose, unread replies or the agent's turn-local section choice. `open_questions` records one decision with optional choices, and closes it when withdrawn or answered in ordinary text. A normal reply quoting the question in Habitat closes just that record when the reply reaches the native history. This follows the conversation through progress turns, restarts and branch changes without a separate store. Live Pi dialogs and already-escalated worker asks are read from their existing sources; un-escalated questions for the worker's parent are not listed.

To verify: open a view or the editor, then open the count line above the field. The questions replace the panel with no tabs and Takaisin reopens the prior resident. Reply to one of two questions and check that the other stays open. On the phone the panel covers the conversation and replying returns to the composer. Only a live Pi question names itself in the notice and uses the warning colour. The rail's Ei nyt keeps the same recorded questions from raising the conversation again on a progress reply; it does not hide the composer notice.
