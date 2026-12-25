# ADR 0047: The agent titles its own conversation

**Status:** Accepted for a per-person, default-off experiment. **Date:** 2026-12-13. **Decider:** Jari.

## Experiment, not cutover

The December 14 rollout decision supersedes the global removal below.
Enable **Let the agent title the conversation** in **Settings › Experimental
features**. Legacy automatic generation and explicit generation routes stop
for that account as soon as the choice is saved, including jobs in flight.
New or resumed Pi processes receive the title instruction at launch; stop
and resume an already running conversation to give it the instruction.
Switching off restores the legacy generator. Neither switch direction changes
existing names or starts a title job. The header shortcut was already removed
by the header redesign; it is not restored for either setting.

The native source records point to the exact `session_info` entry ID, not
the title text. A terminal rename to the same words still counts as a person's
rename. Legacy automatic and other unattributed names are protected from
agent naming. The old helper, retries, model-route checks and legacy routes
remain until graduation, when the removal described below can happen.
Recaps and icons are unchanged. Trial the new prompt with real conversation
models before deciding whether to graduate.

## What it has to achieve

A conversation's title should come from the one party that already knows what
the conversation is about: the agent running it. Today Habitat guesses
instead. After the first settled turn, and again at the third, the daemon
starts a helper process that reads the conversation, calls a model and
writes the result as the session name. The "Luo uusi otsikko" button and
`open-habitat agent title create` run the same helper on request, and for a
settled history they start a temporary Pi child to write the name.

Jari's direction: the button goes, or is rethought; the agent sets its title
through an `open-habitat agent …` command, as it already sets notices,
wakes, section updates and offers.

## What the current mechanism costs

- **A second model call outside the conversation.** It uses the background
  model selector, a Node helper with the provider keys, the chat bridge and a
  15-second timeout. It bills as a separate call, and it can fail on quota,
  offline or a missing key with a title that then simply never appears.
- **A rule per model route.** ADR 0046 had to add an eligibility check
  (chat-only routes, "skip the helper and record why") for exactly this call.
- **A guess from a 4 KB excerpt**, when the agent has read the whole turn.
- **Guessing who owns a name.** No record says who chose a name. The
  controller remembers its last automatic name in memory (`automaticName`), so
  a person's rename wins only while the daemon stays up and the strings differ.
  The retry, refinement and "title owed after restart" states in
  `startAutomaticTitle` exist to patch that.

## Options

**A. Agent sets it; the button and the generator are removed.** One model, the
conversation's own, pays a few tokens inside a turn it was already taking.
No helper, no route rule, no separate failure mode.

**B. Agent sets it; the button stays and sends the agent a message.** The
button only helps while an agent can take a turn, and then the person could
say the same in a sentence. It would also create a message the person did not
write, a separate message kind for something that is a rename. A settled
history has no agent to ask, so the button is dead there. Rejected.

**C. Status quo.** Keeps all costs above. Rejected.

## Decision: A

### The command

    open-habitat agent title set --current --title 'Weekly report' --idempotency-key "$KEY" --json

- `title set` replaces `title create`. It follows the other agent commands:
  `--current` names the conversation the agent runs in (from its launch
  context; `current_context_stale` as elsewhere), `--idempotency-key` names
  one intent (same key and title answers with the first outcome; another
  title under it is `idempotency_conflict`), `--json` gives a typed result
  with `title`, `outcome` and `set_by`. The title has the limits of
  `conversation update --title` (1–160 UTF-8 bytes, no control characters,
  no surrounding whitespace). It takes no model, makes no model call and
  works with the quota exhausted or offline.
- It sets only the current conversation. Naming another conversation
  stays `conversation update --conversation pi:UUID --title`, which
  is an explicit title and so counts as the person's (below).

### Where the title lives and who may change it

The title stays Pi's session name, the native `session_info` the rail, header
and history already show. Habitat adds no title store.

The one thing the name cannot say is who wrote it. That is the whole of the
person-wins rule, so it is written down with the name: when the daemon writes a
session name it also appends a small custom entry to the native session,
`habitat-title-source` with `agent` or `person`. Pi owns the file, as with
every other write (live Pi through its RPC, a settled history through
`session_name_helper.mjs`).

- A person's rename (`nameByHand`, and `conversation update --title`) writes
  `person`.
- `title set` succeeds when the conversation has no name, or when the last
  source entry is `agent` and the current name is the one that entry covers
  (so a `/name` typed in a terminal Pi, which writes a name with no entry,
  counts as the person's). Otherwise it is refused with `title_given`, which
  carries the existing title, and nothing is written. The agent is told to
  accept that and carry on; it is not an error to retry.
- An agent may therefore retitle its own earlier title when the work has
  moved on, once the person has not touched it. A person's rename ends that.
- If Pi cannot append the entry (to be verified in the first implementation
  step), the fallback is conservative: an existing name with no entry is
  the person's. The cost is a missed agent update after a daemon restart,
  never an overwritten person's name.

### The first title, and what the agent is told

The agent writes it. The conversation-title part of the Habitat environment guide
(`internal/daemon/agent-title-context.md`) and the agent skill
(`internal/cli/agent/SKILL.md`) state the duty in a few lines, so it happens
unprompted: once the first request is understood, usually with
the first reply, run `title set` with a title of a few words in the person's
language; change it later only when the conversation has clearly become
about something else; if `title_given`, leave it. Scheduled runs and workers
already get a name from their schedule or task and need not.

Until a title exists, the rail and header show the first words of the first
message, as they do for any unnamed conversation. That is also what a
conversation with no agent turn, a terminal session or a settled old history
shows; the person can rename it by hand.

### The button and the old path

Remove "Luo uusi otsikko" (the `retitle` header action and its texts), the
gateway and daemon routes `regenerate_title` and `history_title`, the CLI's
`title create`, `generateTitle` with `title-helper.mjs`, and
`startAutomaticTitle` with its retry, refinement and owed-title state. The
person's own rename stays. A person who wants a better title for a
conversation with a running agent says so in chat; the agent then uses
`conversation update --conversation pi:UUID --title`, which is the person's
instruction carried out and so writes as `person`. No new
way to override a person's name exists for agents.

ADR 0046's "Titles, recaps and icons" rule loses titles: they are no longer a
background call, so the chat-only check does not apply to them. Recaps and icons
keep it.

## Consequences

- No second model call, key handling, billing path or chat-only special case
  for titles; fewer daemon states.
- Title quality and promptness depend on the agent following the guide.
  A model that forgets leaves the first-words fallback, which is a visible
  but harmless result. Measure it on the real models before widening the text.
- Conversations never touched by an agent (settled or terminal histories) are
  no longer titled automatically. This is deliberate: guessing them is the
  construction being removed.
- The wire changes (`regenerate_title`, `history_title` removed, `title set`
  added), so it starts in `contracts/v1/`; no compatibility code is kept.
