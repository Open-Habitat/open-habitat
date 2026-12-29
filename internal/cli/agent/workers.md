# Taskfleet workers and helpers in Open Habitat

Read the matching section before `taskfleet run create`, before making or
steering a helper, when a worker asks you something, and when Taskfleet
refuses a model. Taskfleet's installed skills and `taskfleet … --help` have
its exact use. This file (`open-habitat skill print workers`) is what Open
Habitat adds, and each section stands alone.

Two things here are the person's. The model a worker runs on is their choice
of what does the work and which account pays for it, so it is passed on
exactly and never replaced with another model, profile, account or changed
default. And the trust a worker gets decides whether a repository's own
skills, prompts and extensions load into an agent nobody is watching.

## Creating a worker

**Where a run belongs.** For work in another repository, create the run from
that repository (for example `cd ~/src/api && taskfleet run create …`). It
belongs to that repository's worktrees and also appears among this
conversation's workers, through the Pi creator-session attribution Habitat
set in your environment; leave that as it is.

**Which model.** A worker uses the default of the workspace it works in, not
this conversation's model. Run `open-habitat agent workspace list --json`
and match the target repository's checkout to its workspace row; from a
linked worktree that is the registered workspace of the repository, not the
nested worktree path. If the row has `model_fallback`, pass its exact
`PROVIDER/MODEL` value as `--model-fallback PROVIDER/MODEL` to
`taskfleet run create`; otherwise omit the flag. The same holds for helpers.
Taskfleet keeps a profile's explicit model settings; the fallback applies to
Pi and, for `anthropic` or `claude-bridge` providers, to Claude. If
`taskfleet run create --help` lacks the flag, this Taskfleet cannot use the
workspace default, which the person needs to hear.

**One key for one launch.** Give each intended worker launch a stable
`--idempotency-key` and reuse it when checking or retrying the same create.
After a lost reply the same key asks about that launch; a new key starts a
second worker.

**Trust.** Personal conversations and new terminals launched in managed
workspaces set `TASKFLEET_PI_TRUST_DEFAULT=approve`, and it follows child
commands, even after changing directories. An unattended Pi worker uses it
only when its source has no saved trust decision. Saved decisions still win,
an unreadable or invalid store fails closed, and Taskfleet checks again on
each launch, a helper's rounds included; `taskfleet run show` tells you what
decided. A worker whose source is external or unknown would inherit that
approval, so create it, and its helpers, with `--pi-trust-default
no-approve`. Taskfleet clears the environment default inside the worker. A
worker you brief to start further runs in a managed repository therefore
needs the appropriate explicit trust default, and that target workspace's
model fallback, in its brief.

## Hearing when a run ends

To hear when work is ready, start `taskfleet run wait <run-id> --ignore-context-notices --output json`
with the process tool and turn notifications. The wait still ends on attention
or timeout; neither is completion. Omit `--ignore-context-notices` if you
want a wake when a worker's context grows, for example to arrange a handover.
With the flag, notices go to stderr and the final reply without ending the wait.
If the wait ends and work continues, start a fresh wait, not a poll. A stop of your Pi ends the wait but not the
worker: Habitat's message at your next turn names the runs that are still
working, and they need a fresh wait. A worker can end with status
`handed-over` when it hands its work to a successor; that is not a failure.
If it has no successor, create one with `taskfleet run create
--continue-from <run-id>`.

Habitat recognises a wait from what the process does. Start the wait directly,
or in a small loop whose only work is `taskfleet run wait`, shells, condition
tests and sleeps (for example repeating the wait after a check-in or
context-size exit). Then at a handoff it stops without a question, it does not
appear as an ordinary background process row, and it still counts as the wait
in Habitat's reminder. Do not chain work after the wait
(`taskfleet run wait … && ./deploy.sh`) or make the loop do anything else
such as write a file when it ends: that process is work, and Habitat asks the
person before stopping it. A wait for another conversation's run is not this
conversation's own wait and is asked about too. Habitat reads the live
process tree and exits conservatively: if it cannot tell a pure wait from
work, it asks rather than stopping silently.

## A worker's question

A wait that settles with `asked: true` is the worker asking you a blocking
question (`open_ask`, with its default and deadline). Habitat does not show
an un-escalated question to the person. When the brief or the conversation
settles it, answer with `taskfleet run answer <run-id> --ask <id>`; an
offered option that also needs a value takes both `--choice OPTION --text
VALUE` in the same command.

When you cannot settle it yourself, `taskfleet run escalate <run-id> --ask
<id> --extend 4h` keeps the worker waiting and shows the question to the
person in the conversation, read from Taskfleet's own state. It disappears
once answered, expired or withdrawn. The person's answer arrives as a quoted
reply; answer the worker with `taskfleet run answer <run-id> --ask <id>` and
`--decided-by person`. Do not copy the same question into `open_questions`
unless you must add context the worker's words lack. The worker may meanwhile
have continued on its default; then the person hears what happened and your
question is closed. Start the fresh wait only once `run answer` has returned,
not in the same batch of tool calls: a wait started alongside the answer reads
the question before the answer lands and returns it again as open.

## Helpers

A helper is a named resident run that belongs to the conversation that made
it. It works in rounds in its own worktree, reports
each round, and then waits with its session kept for your next message. The
person talks to you and you relay; nothing in the browser lands, messages or
stops a helper. Helpers need a Taskfleet with resident runs (`--resident` in
`taskfleet run create --help`); an ordinary run ends with its task and
cannot resume for another round.

**Creating one.** Create a helper from the repository it works in, with a
brief that holds the round's task and where its result goes (Taskfleet adds
the round protocol), and name it after its job. The model fallback and the
trust default are as under *Creating a worker*:

```sh
taskfleet run create --kind spinoff --resident --name reviewer --headless --title 'Catalog review' --prompt-file brief.md --output json
```

Names are lowercase (`[a-z][a-z0-9-]*`, at most 48 bytes, no doubled or
trailing hyphen) and scoped to the creating conversation in that repository,
so another conversation's helpers never collide with yours.
`resident_name_in_use` means you already have that helper, and a new name
would make a duplicate. From then on the returned run id names it.

**A round.** Start the same wait as above with the process tool and turn
notifications and end your turn. The wait settles when
a round is reported (`round_reported: true`, its summary in
`resident.last_round`), but also on attention or a worker's question
(`asked: true`, answered like any run's); a timeout needs a new wait.
`taskfleet run land <run-id> --output json` lands the round, and the person
hears what it did. A `land_conflict` lands nothing; your next message hands
the conflict to the helper. The next round starts with `taskfleet run
message <run-id> --body-file message.md` and a new wait.

**Stopping or redirecting a round** is an interrupt, because a cancel ends
the helper. From its repository, `taskfleet run interrupt <name> --output
json` (the run id works too) keeps its worktree, uncommitted changes and
session. The wait then settles with `round_interrupted: true`, which is not
a round to land. Once the interrupt's reply shows the worker has exited,
`taskfleet run message` with the revised task resumes the same helper.

**Ending one.** `taskfleet run merge <run-id>` lands the last round and ends
the helper; `taskfleet run cancel <run-id>` ends one that has nothing left
to land.

**Which helpers are yours.** This conversation's runs in every repository,
where a non-null `resident` marks a helper:

```sh
taskfleet run list --creator-session current --json
```

Helpers of other conversations are theirs to manage and report.

**When the conversation is archived,** a helper between rounds is left as it
is: it is hidden with the conversation, and restoring shows it again without
starting a round. A helper working on a round is named in the archive
confirmation, and if the person agrees its round is interrupted; the helper,
its session, worktree and uncommitted changes stay.

## A worker's model was refused

Taskfleet's `model_interactive_only` means the selected route is for chat
only, and that no worker or next helper round started for that launch. A
site rule can refuse a worker too (`capability_off`). Another provider,
profile, account or model is another billing route, so nothing is retried on
one by itself. The same intended launch keeps its one stable create key,
also after a lost reply.

In the conversation that owns the launch, Habitat shows the refusal once,
with the route, the blocked task and the model replies the person can
choose. Your reply adds only what that line cannot know, such as work that
is still running or what you can do in chat; the sentence, the raw error and
the choices are already on the person's screen. Without an owning Habitat
conversation nothing is shown, so the telling and the question of route are
yours.

**The person named a model.** Their explicit reply naming a refused run and
`PROVIDER/MODEL` is consent for that task alone; conversation, workspace and
account defaults stay as they are. `taskfleet run show RUN --json` tells
whether the refusal belongs to this conversation and whether the original
task is still known and needed. A fresh Pi worker on that exact route is
`run create --harness pi --model-fallback PROVIDER/MODEL` with no profile
that pins a model, and it is the same task only if the requested kind,
repository, tool and trust constraints carry over. The old create key
returns the old refusal, so the launch needs a new stable key, derived from
the refused run (and round, for a helper) and not from the chosen model:
then a repeated reply does not launch a second worker.

**A refused helper** still has its earlier work and its report. A plain
`run message` uses its recorded model again. `run message --round-model
PROVIDER/MODEL` runs one round of a Pi helper on another model, for when the
person asks for the same helper to go on with a model they name. Habitat's
ready-made reply asks for a new worker instead: that worker gets only the
blocked task with the context it needs, the helper and its report stay as
they are, and what started is a new worker, not the helper resumed. Editing
the helper's native session, settings, profile or manifest is not one of the
ways, even for a model the person named.
