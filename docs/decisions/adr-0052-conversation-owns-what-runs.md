# ADR 0052: Everything a conversation has running has exactly one owner

**Status:** Accepted. **Date:** 2026-12-24. **Decider:** Jari.

## What it has to achieve

Archiving a conversation must not leave anything of it running, waiting or
owed where nobody looks. Jari, 24 December: something must stop or move when
a conversation is archived, perhaps after a confirmation that names what is
affected; processes, workers and everything else should have exactly one
owner; a handoff moves them to the successor, and archiving comes after that.

Today an archive stops the conversation's Pi only when Pi is idle, and a Pi
with a background process counts as busy. The conversation leaves the list
while its Pi and the process keep running, hidden, holding one of the
person's places, with no notice. This was met three times on one
installation. The opposite fault is in the handoff: it refuses to continue
while any process runs and tells the person to wait for it to finish, which a
development server never does.

## What a conversation can have, and who owns it today

Read from `internal/daemon` on 24 December. "Record" is the one place that
says who the owner is.

| Thing | Owner today | Record | Kept alive by |
|---|---|---|---|
| Pi process of the conversation | conversation | daemon memory (`c.sessions`), `pi-owners/<id>.lock` | the daemon's child; killed with the daemon |
| Background process from the process tool | the Pi that started it | Pi's memory (pi-processes); starts and ends in the native branch | that Pi |
| `taskfleet run wait` process | the Pi that started it | as above | that Pi |
| A process the agent detached from bash (`&`, `nohup`, `setsid`, tmux) | nobody | none | the daemon unit's cgroup |
| Taskfleet run (worker, named helper) | the conversation that took it over, else the one that created it | `run-owners.json`, else Taskfleet's creator session | Taskfleet, outside the daemon |
| A worker's open question (`node ask`) | the run's owner | Taskfleet | Taskfleet, until its deadline |
| Scheduled wake | conversation | `wakes.json` | the person's systemd user timer |
| Scheduled run (recurring) | the person | `schedules.json` | the same timer; every run is a new conversation |
| Held messages (sent before Pi runs) | conversation | daemon memory | this daemon incarnation |
| Queued steering and follow-up messages | conversation | Pi's memory | that Pi |
| Messages waiting in the browser while offline | the browser tab | browser storage | the tab |
| Agent message in flight | the receiving conversation once admitted | native history, receipt in daemon memory | the receiver |
| Agent's open question to the person | conversation | native branch | history |
| Permission or dialog question during a turn | the running turn | daemon memory | that Pi |
| Notices, recap, title job | Habitat for the conversation | native branch; background queue in memory | the daemon |
| Handoff offer and link | conversation | `user-state.json` | file |
| Participants of a shared conversation | conversation | membership record | file |
| HTML views and file offers | conversation (frozen export) | export directory in the home | file |
| Public or internal share address | the person | gateway state | gateway |
| Server browser, its tabs and sign-ins | the person | browser host | the host, a day after last use |
| Browser shell (tmux), editor | the person | tmux, code-server | their own servers |

What happens to each on each event today:

| Event | What happens | Left without an owner, or with two |
|---|---|---|
| Archive | Refused while a turn runs, messages are held or Pi starts. Wakes are cancelled and the notice can restore them. Memberships end for good. An idle Pi is stopped. Workers keep running and stay attributed to the archived conversation. | **No owner:** a Pi with a background process keeps running with its process. **No owner in practice:** a working worker's report wakes nobody, and its question waits for nobody until its deadline. |
| Handoff | Refused while a process runs or a wake is being delivered. After the successor's opening is proven in its history, workers move; then the source is archived and wakes move in that archive. | **Two owners:** if the source cannot be archived, workers are the successor's and wakes are still the source's. |
| Taking over (`agent run update`) | Attribution moves at once. | **Two owners:** the old conversation's `run wait` for the run still wakes its agent, and that agent can still answer the worker. |
| Pi stop (idle, room) | Never while a process or an own working run exists. | None. |
| Pi stop (person, crash) | Process-tool processes are killed by the companion at a requested stop. The conversation rests; the agent is told at its next start; a cut-off wait is woken unless the person stopped it. | **No owner:** a detached child, and after a crash also process-tool children, live on until the daemon unit stops. Not contained by anything per conversation. |
| Daemon restart, upgrade | The unit's cgroup ends every Pi and everything below it. Wakes, schedules, workers, shells and user units continue. Held messages are lost, their outcome unknown. A cut turn or wait is woken after the restart. | None, but nobody is asked. |
| Workspace to Trash | Refused while a conversation in it is busy; idle Pis are stopped; processes inside the directory are scanned; memberships end. | Not read here: wakes and workers of conversations in a trashed workspace. |
| Removing the person | The broker ends the user manager, lingering, shells, workers and timers. | None. |

## Decision

Accepted by Jari on 24 December 2026. His answers to the open questions:

- Archiving a conversation without a successor stops its unfinished worker, after naming it; the work stays in its branch. Workers move in a handoff. This is slice 5.
- The change ships to everyone directly, not as an experiment.
- When workers' state cannot be read, the worker slice is refused and needs a way past the refusal.
- The public-share question is not confirmed yet; it stays as the recommendation above.

### 1. Three owners, one record each

The owner of a thing is who is responsible for noticing it and for what
becomes of it. It is not a lock: everything of one person runs under one Unix
account, so nothing here stops an agent from touching a run by its id, and
this decision builds no such fence.

Everything that runs, waits or is owed belongs to exactly one of:

- **the conversation**: its Pi, the processes that Pi started with the
  process tool, its wakes, the Taskfleet runs it is responsible for and their
  open questions, held and queued messages, the questions of its turn, its
  handoff offer, its participants;
- **the person**: scheduled runs, the server browser, shells, the editor,
  share addresses, and anything they or an agent deliberately started under
  the user manager (`systemd-run --user`);
- **Habitat**: recaps, title and other background jobs.

Only the conversation's things are this decision's subject. What the person
owns is listed in a place of its own and does not change when a conversation
is archived. What Habitat owns it finishes or drops itself and never shows as
a reason to ask.

The owner records already exist and stay where they are. No registry is
added. One daemon function answers "what does this conversation hold now"
from those records (Pi and its process inventory, `wakes.json`, Taskfleet's
list with `run-owners.json`, held and queued messages, memberships), and
archive, handoff, taking over and the agent's status read all use that one
function. A new kind of thing a conversation can hold is added there or it
does not exist for any of them. For each kind it answers nothing, these, or
unknown, and unknown is never read as nothing. It only reads; each event
still makes its own changes under the daemon's existing locks.

### 2. What each kind does on each event

| Kind | Archive | Handoff | Taking over | Undoing an archive |
|---|---|---|---|---|
| Pi | stops, always | source stops with the archive | — | starts at the next message |
| Process-tool process | stops; named first | stops when the person agrees, before the successor's opening is sent; named first; the successor is told what stopped | — | does not come back |
| `taskfleet run wait` | stops, not named | stops, not named; the successor waits again | the old conversation's wait stops when every run it names moved; a wait that also names a kept run stays, and the old agent is told which runs left | — |
| Working worker | stops (`taskfleet run cancel`, or `run interrupt` for a named helper's round); named first; a stopped worker's branch and worktree stay, and an interrupted helper's session, branch, worktree and uncommitted changes stay | moves | moves | returns unstarted, as today |
| Helper between rounds, ended worker | stays attributed, nothing runs | moves | moves | returns unstarted |
| Worker's open question | closes with the stopped worker; a helper's interrupted round leaves its open question until answered or its deadline | moves with id and deadline | moves; the old agent is told it no longer answers | — |
| Scheduled wake | cancelled | moves in the same step as the workers | — | restored from the notice, as today |
| Held or queued message, running turn, question of a turn | archive refuses with the reason | handoff refuses with the reason | — | — |
| Participants | end; named first when there are any | handoff is for personal conversations only | — | do not come back |
| Views, file offers, share addresses | stay (the person's) | stay | — | — |

Archiving ends with nothing of the conversation running, or it refuses. The
order is: check the ordinary refusals; close the conversation to new work
(messages, wakes, takeovers, a process's exit starting a turn) for the length
of the archive; stop; commit. "Stopped" is shown, not assumed: the companion
must report each listed process ended before Pi, their manager, is ended, and
Pi must be reaped. Today `piRPC.close` ignores the companion's answer and the
companion answers "stopped" without reading each kill's result; that changes
with the first slice.

Stopping cannot be undone, so a failure after it is said as it is: "Build
pysäytettiin. Workeria Kuvien pakkaus ei saatu pysäytettyä. Keskustelua ei
arkistoitu." The conversation stays active and the agent is told at its next
start what was stopped. Restoring an archive restores the conversation to the
list; it never restores what ran.

A handoff is a move followed by an archive. Processes stop when the person
agrees, before the successor's opening is sent, so the successor never reads
"start the server again" while the old one still holds its port; if the
opening then fails, the source stays with its processes stopped and says so.
Workers and wakes move when the opening is proven in the successor's history,
as workers do today, so a failed opening leaves them with the source. They
are two files and no transaction: after a crash between them the handoff link
shows an unfinished move and the next start finishes or reports it. The
archive that follows finds nothing running and never asks.

What is guaranteed is narrower than "nothing": it covers the Pi and what the
process tool and Taskfleet know. A process the agent detached from bash, or
one orphaned by a crashed Pi, is outside it (section 5).

### 3. Processes started from a Pi

A process the agent started is a child of that Pi with its output, working
directory and environment there. It cannot be handed to another Pi. Three
ways to treat it were compared.

**Stop it, with a clear list (chosen).** The person sees what will stop
before it stops. The successor of a handoff is told each process's name,
command, working directory and whether it was stopped, had already ended or
is unknown, never its environment; what the process was for belongs in the
handoff text the source agent writes. The successor's agent decides whether
to start it again. This uses
what exists: the companion already stops every process of a Pi on request,
and the handoff already carries facts into the successor's first turn. What
is lost is the process's in-memory state and its log; a long build in flight
is lost, which is why the person is asked.

**Let Habitat start it again from the recorded command (rejected).** A
command is not safe to repeat merely because it ran once: a migration, a
publish or a deploy runs twice. Habitat re-runs nothing today, by rule, and
the agent that knows what the command was for is right there to decide.

**Run every process as a user unit with a recorded owner (not now).** A unit
outlives Pi, so its owner could really change. It would also replace
pi-processes with a second process manager of our own: output would move to
the journal, the wake on exit would need new plumbing, and a user unit sees a
different `/tmp` and `/var/tmp` from the conversation's. That is a store and
a service this project avoids without a concrete need, and the need people
meet is met by stopping with a list. An agent that needs something to outlive
its conversation already can start it with `systemd-run --user`; it then
belongs to the person, not the conversation.

### 4. What the person sees

A conversation with nothing running archives at once, as today.

Otherwise one confirmation names what will stop, and nothing else:

> Esikatselupalvelin (npm run dev) ja worker *Kuvien pakkaus* pysäytetään.
> Workerin työ jää haaraansa. \[Peruuta] \[Arkistoi ja pysäytä]

The daemon decides whether to ask. An archive request says what the person
has agreed to stop, as the exact instances they saw (a process with its start
token, a run with its round), not names; an ordinary one agrees to nothing. If the conversation
holds nothing that would be lost, it is archived. If it holds something the
request did not agree to, the daemon refuses with the list and the browser
shows the confirmation from that list. So there is no separate check that can
disagree with the archive, and a process started between the two is asked
about again.

The archive notice then says what was stopped and that restoring does not
start it; when a named helper's round stopped, it says that and that the
helper stayed. The agent is told at its next start, as it is today after any
stop by the person.

| Event | Asks |
|---|---|
| Archive, nothing running | no |
| Archive that only cancels wakes or stops `run wait` | no: the notice restores wakes, and a wait is not work |
| Archive that stops a process, a working worker, or ends sharing | once, naming them |
| Handoff with workers, wakes or waits | no: they move or are started again |
| Handoff with a real process | once, naming it, and saying the successor can start it again |
| Taking over runs | no: it is the agent's command; the old conversation gets Habitat's line |
| Stop of a conversation by the person | no: it is the act itself, on the conversation in front of them |
| Idle and room stops | never happen while something runs |
| Daemon restart or upgrade | cannot ask; the restart notice and the agent's catch-up say what was cut |
| Workspace to Trash | its own dialog already lists what blocks it |

### 5. Rare cases get an error, not machinery

- Pi's end cannot be shown: the archive is refused, "Agentin pysähtymistä ei
  voitu varmistaa. Keskustelua ei arkistoitu."
- A terminal Pi holds the conversation: refused as today.
- Taskfleet is installed but its runs or `run-owners.json` cannot be read:
  from the slice that stops workers on, the archive is refused with "Avustajien
  tilaa ei saatu luettua. Yritä hetken päästä uudelleen." A server without
  Taskfleet has no workers and is never refused for this. A worker is never
  stopped on an attribution that fell back to the creator because the
  takeover record was unreadable. (Question 3 for Jari: today such an archive
  goes through with a note.)
- A worker that itself started other runs (a fan-out driver): stopping it
  must stop its children too. Before the worker slice, check whether
  Taskfleet's cancel does this; if it does not, the archive is refused for
  such a conversation with the driver named, and Habitat does not walk the
  run tree itself.
- A worker that finishes while the confirmation is open has finished; that is
  not a failed stop.
- A process the agent detached from bash is not on any list and is not
  stopped with its Pi. The agent's instructions must say so truthfully.
  Containing each Pi in its own cgroup would close this, but it changes how
  Pi relates to the daemon's unit and needs its own decision; it is not part
  of this one.
- Taskfleet does not know Habitat's owners, so after a takeover the old agent
  could still answer a worker by run id. Habitat tells it that it no longer
  owns the run; nothing more is built.

### 6. A new write into Taskfleet

Habitat only reads Taskfleet today. Stopping a worker on archive makes the
person's daemon run `taskfleet run cancel` or `run interrupt` as the person,
on a run the person's conversation is responsible for, after the person
agreed to it by name. No authority moves between components and nothing
crosses to another person. It is recorded here because it is the first time
Habitat changes a run.

## Order of work

1. **Archive stops what the conversation's Pi runs.** The archive names the
   running process-tool processes and needs agreement; it then stops them,
   reads that each ended, stops Pi as the person's stop and commits after Pi
   is reaped. The agent's stop instructions say truthfully what does not end
   with Pi. An
   archived conversation's Pi is never kept for a background process. Not
   behind an experiment: with the switch off the product would keep the
   fault. This removes what was met on the installation.
2. **Handoff stops processes with a list instead of refusing**, tells the
   successor what stopped, and moves wakes with the workers.
3. **Sharing in the same confirmation** when a conversation with
   participants is archived.
4. **Taking over ends the old conversation's waits** for the moved runs and
   writes Habitat's line there.
5. **Archive names and stops working workers**, once Taskfleet's cancel is
   known to end the worker and its children; the notice says restoring does
   not start them.
6. The containment question (a cgroup per Pi) is raised separately if people
   meet a detached process.

## Consequences

- An archived conversation holds no place under the person's limit.
- The handoff no longer dead-ends on a development server.
- A person who archives a conversation with a long job loses the job if they
  agree; before this they lost sight of it instead.
- Workers stopped by an archive leave branches that someone must still
  settle; the worktree list shows them with their owner.
