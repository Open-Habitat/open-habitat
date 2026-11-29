# Design: scheduled agent runs

The concept for prototype round 2
(`design-system/prototypes/rounds/2026-11-29-ajastetut-ajot-2/`). Round 1
(`…/2026-11-28-ajastetut-ajot-1/`) settled three things with Jari on
29.11.2026: schedules have a place of their own in the rail (*Ajastukset*),
**agents make schedules, not people**, and every run is a new conversation
that may refer to earlier runs. What is still a proposal is marked; the
choices made here are also listed under "Decisions for later review" in
`result.md`. Where the schedule is stored is an architecture decision and
has its own heading.

## Lyhyesti

Ajastus on henkilön oma toistuva tehtävä, mutta sen tekee agentti:
henkilö sanoo keskustelussa "tarkista README joka maanantai", ja agentti
ajaa `open-habitat agent schedule create`. Kytkintä Vaarallisiin
toimintoihin ei tule, koska agentilla on jo henkilön komentorivi ja sillä
`crontab` ja systemd-ajastimet; kytkin sulkisi vain näkyvän reitin.
Sen sijaan jokainen agentin tekemä ajastus näkyy: luonnin keskustelussa on
Open Habitatin rivi, jossa ovat *Keskeytä* ja *Poista*, ja Ajastukset-paikka
merkitsee uuden ajastuksen, kunnes henkilö on katsonut sen. Jokainen ajo on
uusi keskustelu, jonka ensimmäinen rivi kertoo edellisen ajon keskustelun,
ja agentti lukee aiemmat ajot samoilla komennoilla, joilla selain listaa
ne. Henkilö keskeyttää, jatkaa, ajaa heti ja poistaa ajastuksen
selaimessa; ohjetta ja aikataulua hän muuttaa pyytämällä agenttia.

## Who makes a schedule

**An agent, with an ordinary `open-habitat agent` command.** The person asks
in any conversation ("check the README and screenshots every Monday
morning"); the agent writes the prompt, picks the workspace and cadence and
runs `agent schedule create`. There is no create form in the browser: the
agent is better at turning a wish into a prompt that works unattended, and
one way of making schedules keeps one shape of schedule.

**No Vaaralliset toiminnot switch.** The research's membership rule puts a
capability behind that switch when it opens a standing route the person
cannot judge at the moment of use *and* the switch actually closes that
route. A recurring run is a standing route, but the switch would not close
it: Pi already runs as the person with a shell, so an agent that has been
steered by a web page or a mail can write a `crontab` line or a systemd
user timer today, invisibly to Habitat. Fencing only `agent schedule create`
would leave the invisible routes open and push agents toward them, and it
would put a second warning in front of the person's own request every time.
The research makes the same call for project trust in `~/src` ("the agent
already runs the repo's code; a warning would add nothing"). What protects
the person instead is that Habitat's route is the visible one:

- The conversation that made the schedule shows Habitat's line under the
  agent's reply: "Agentti loi ajastuksen *README-tarkistus*: joka maanantai
  klo 6.00 työtilassa `kotisivu`. Ensimmäinen ajo ma 7.12. klo 6.00." with
  *Avaa ajastus*, *Keskeytä* and *Poista*. The line is Habitat's, not the
  agent's text, so the agent cannot word it away.
- A schedule an agent made is **new** until the person opens it: its row
  says *Uusi* and the Ajastukset place shows the count, like a failed run.
  Opening it is enough; nothing has to be accepted, and the schedule runs on
  time whether or not it has been seen.
- Every run's first line names the schedule and the conversation that made
  it, so an unexpected run leads back to its origin in one press.
- The skill text that teaches `agent schedule create` tells the agent to
  create a schedule only when the person asked for recurring work, and to
  say in its reply what it created.

The site administrator keeps the switch the research asks for on capacity
grounds: scheduled runs on or off for the site and the per-person maximum.
The administrator can make the feature unavailable, never use it on
anyone's behalf.

Rejected: **a switch "Agentti saa luoda toistuvia ajoja"** (above), and
**the round-1 proposal card** the person accepts (Jari: agents make them;
the card also adds a press that guards nothing the shell does not already
allow).

## Who changes and removes it

- **The person, in the browser:** *Keskeytä* / *Jatka*, *Aja nyt* and
  *Poista…* on the schedule's page and on the creation line. These are the
  controls that must work without asking anyone, so they are buttons.
- **The prompt, cadence, model, workspace, notify and name** change by asking
  an agent ("move the README check to Tuesdays"). The schedule's page has
  *Muuta keskustelussa*, which opens the conversation that made the schedule
  (or a new one in its workspace when that conversation is gone) with the
  draft "Muutetaan ajastusta *README-tarkistus* (`sch_…`): " in the field.
- **Any of the person's agents** may update, pause, resume or delete any of
  the person's schedules, not only the conversation that made it: the
  person should be able to say "stop the README check" wherever they are.
  Every change records which conversation made it and when; the schedule's
  page shows the last change ("Muutettu ti 1.12. keskustelussa *Sivuston
  ylläpito*").
- An agent's pause or delete also shows Habitat's line in the conversation
  that did it, as creation does.

## Ownership

A schedule belongs to the person (their Unix user), not to the conversation
that made it. It lives in their home, the daemon running as them is its only
writer, and only their own agents and browser sessions read it. Another
person, the gateway and the administrator see none of it; the
administrator's site settings are numbers, not schedules. Deleting the
conversation that made a schedule leaves the schedule; deleting the
schedule leaves its runs, which are ordinary conversations.

## The CLI

`open-habitat agent schedule` follows the AI-first CLI canon like `agent
wake` (JSON envelope, `--dry-run`, `--idempotency-key` on create, ids from
`list`). Times are a wall-clock time in an explicit IANA zone, so "Monday
6.00" stays 6.00 across daylight saving.

```text
agent schedule create --workspace ws_… --name README-tarkistus \
    --prompt-file - --every weekly --on mon --time 06:00 \
    --zone Europe/Helsinki [--model PROVIDER/MODEL] [--notify always|attention] \
    --idempotency-key UUID --json
agent schedule list [--workspace ws_…] [--output schedules.jsonl] --json
agent schedule show sch_… --json
agent schedule update sch_… [--name] [--prompt-file -] [--every --on --time --zone]
    [--model] [--notify] [--workspace] [--state active|paused] --json
agent schedule delete sch_… --json
agent schedule-run list (--schedule sch_… | --current) [--limit N] [--output runs.jsonl] --json
agent schedule-run create --schedule sch_… --json     # Aja nyt
agent schedule due --json                             # the person's own timer runs this
```

- `--every daily|weekdays|weekly|monthly`; `--on` is weekdays
  (`mon,thu`) for weekly and a day 1–28 for monthly; `--time` is `HH:MM`.
  No free cron: what the browser can say in words is what can be made.
- `create` is called from a conversation (`--current` is implied by the
  agent environment) and records it as the maker; `--workspace` defaults to
  that conversation's workspace.
- `list` gives each schedule its id, name, workspace, cadence in fields and
  in words, zone, model, notify, state (`active`, `paused`,
  `paused_after_failures`), `next_run_at`, `new` (not yet opened by the
  person), `created_by` and `changed_by` (conversation id and time), and the
  last run's state. This is exactly what the Ajastukset page shows; the
  browser reads the same daemon view.
- `schedule-run list` gives each run its number, `due_at`, `started_at`
  (later than due when it was late), state (`running`, `done`, `asks`,
  `failed`, `skipped`), the reason for a failed or skipped run, and its
  `conversation_id`. `--current` lists the runs of the schedule the current
  conversation is a run of, so a run finds its predecessors without knowing
  ids. A run's one-line description in the UI is the conversation's native
  title and recap; Habitat stores no summary of its own.

## One conversation per run, and earlier runs

Each run starts a new Pi conversation in the schedule's workspace. Its first
item is Habitat's line, then the prompt as the first message:

> Open Habitat aloitti ajastetun ajon **README-tarkistus** (12. ajo)
> ma 30.11. klo 6.00. Edellinen ajo: ma 23.11., valmis. *Avaa ajastus*

The agent receives the same facts in the turn's preamble with ids: the
schedule id, the run number, and the previous run's conversation id and
state. That is all the continuity a run gets by default, which keeps context
and cost bounded. When the prompt asks for comparison ("compare with last
week"), the agent reads the previous run with the commands it already has:
`agent schedule-run list --current` for the ids and `agent history list
--conversation pi:…` for the content. In the browser the line's *Edellinen
ajo* is a link to that conversation, and the schedule's page lists every
run as a conversation.

The conversation's title is the schedule's name and the date
("README-tarkistus · ma 30.11."). It sits in the rail like any conversation:
Käynnissä while it works, then Sinun vuorosi (notify *Aina*) or Hiljaiset
(notify *Vain jos…*, unless the agent asks something or the run fails).

## The Ajastukset place

A place at the top of the rail beside Tuotokset (decided in round 1). It
shows a count only when something needs the person: a new schedule an agent
made, a failed run, or a schedule that paused itself. Its page lists every
schedule and one schedule's runs; round 2 compares three layouts of that
page. The workspace page shows the same list narrowed to the workspace.

One schedule shows: name, state, *Uusi* while unseen, *Aja nyt*,
*Keskeytä* / *Jatka*, ⋯ (*Muuta keskustelussa*, *Poista…*); workspace,
model, cadence in words, zone, next run, notify, made by (the conversation,
linked) and last change; the prompt in full; the runs, newest first, each
with date, state and its conversation. A skipped run has no conversation
and says why.

- **Pause** keeps the schedule and its runs; next run reads *Keskeytetty*.
- **Delete** asks once, removes the schedule and says that the runs stay as
  ordinary conversations.

## Failures and missed runs

Unchanged from round 1:

- **Server or daemon down** at the due time: one catch-up run when it comes
  back, marked late, within 24 hours; other misses are recorded as skipped
  (*Ohitettu: palvelin ei ollut käynnissä*).
- **A run still going** when the next is due: the next is skipped, never
  stacked.
- **Quota or credentials**: the run fails with Pi's own error and is not
  retried; after three failures in a row the schedule pauses itself and the
  place shows the count.
- **Workspace removed or archived**: the run fails with that reason and the
  schedule pauses.

## Cost and limits

Each run spends the person's own model quota or key; the schedule shows the
model. Per person at most 20 active schedules and nothing more frequent
than daily from the CLI's vocabulary. The administrator's site setting turns
the feature on or off and sets the per-person maximum; runs due at the same
minute are spread over a few minutes.

## Relation to wakes and Taskfleet workers

- **Wake**: one-shot, the agent's own, inside one existing conversation.
  **Schedule**: recurring, the person's, a new conversation each time. They
  share the host's timing machinery (catch-up on daemon start, late
  marking), not their records or UI.
- A scheduled run is an ordinary conversation and may launch Taskfleet
  workers like any other; the schedule knows nothing about them.

## Where the schedule lives (architecture, for decision)

Round 1 recommended one systemd user timer per schedule, with the units as
the whole record. Since then the run history has become part of the CLI
contract (`schedule-run list` with each run's conversation id and state),
and scheduled wakes have landed on a daemon-owned `wakes.json` (0600 in the
person's state directory) with one shared user timer. Two options remain:

1. **`schedules.json` beside `wakes.json`, one shared timer** (now
   recommended): the daemon is the only writer, validates and changes a
   schedule atomically, keeps the run index (run number → conversation id,
   skipped runs and their reasons) in the same file, and the existing
   `open-habitat-wake.timer` machinery fires both. SSH users see schedules
   with `open-habitat agent schedule list`, which is the same view the
   browser shows.
2. **One systemd user timer per schedule**: native visibility with
   `systemctl --user list-timers`, but a skipped run, the run index and the
   *new* marker still need a file beside it, so the units are not the whole
   record after all, and an `OnCalendar=` edited by hand would drift from
   what Habitat shows.

Neither moves authority: the daemon already runs as the person and writes
their state and user units for wakes. This is for Jari's decision before
implementation.

## What survives an upgrade

Everything the person has: schedules and the run index are in their home,
runs are native Pi conversations. A run that fell during the upgrade's
downtime is a missed run as above.
