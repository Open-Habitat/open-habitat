# Round 1 result

Round: `design-system/prototypes/rounds/2026-12-16-toimintojen-etusivut-1/`
(Finnish UI; fictional Example Studio). Built page:
`design-system/prototypes/dist/2026-12-16-toimintojen-etusivut-1/offline.html`
(untracked; rebuild with the command in the round's `NOTES.md`). Captures at
device scale factor 2 (PNG; no AVIF converter on the host) are outside the
tree in `/var/tmp/agent-keep/proto-function-home-pages/round-1/`.

Axis: what the page leads with and who produces it. Three functions (finance,
sales, projects) and five states (fresh, stale source, missing connection, new
user, agent assembling) are switchable from the lab bar in every direction.

| # | Direction | Decides | Defined by / lives in | Cost |
| --- | --- | --- | --- | --- |
| 1 | Hakemisto | The function's ready tools and reports as cards with purpose, owner, last run | Function owner; shared repo | Static: says what exists, not what needs doing today |
| 2 | Tilannekuva | A scheduled agent digest per source, with source state and observation time | Owner writes the recipe in the shared repo; compiled in the person's own space with their credentials | Needs scheduled runs and reliable connectors; most new host work |
| 3 | Vuoroni | Only what waits for this person plus the agent's unfinished work; routines one press away | The person; own space | Empty and unhelpful for a new person; needs a host notion of "waiting for me" across sources |
| 4 | Polku | First tasks with examples and the agent's rules for newcomers; quick picks once learned | Owner, as an extension of `.agents/start-page.md`; progress in own space | Little value day to day for experienced people beyond quick picks |

What the views assume from the host: a per-function definition file in a
shared repository (directions 1, 2, 4), a scheduled-run log readable by
everyone in the function (1), scheduled agent runs that write into the
person's own space (2), per-source freshness (2, 3), and "waiting for me" items
from conversations and connectors (3).

## Recommendation

The directions are layers rather than rivals: 4 is the start page grown up and
is cheapest, 1 answers the contact person's directory request directly, and 2
is what makes the page about today's work. A plausible combination is Polku
for new people turning into Hakemisto + Tilannekuva for the rest, with
Vuoroni's waiting list as a block on Tilannekuva.

## Questions for Jari

1. Is one home page per function right, or one page per person that lists the
   functions they belong to?
2. May an owner's page definition grant or restrict agent permissions (Polku's
   rules), or are the rules only text and the permissions live elsewhere?
3. Is a shared "last run" across colleagues acceptable, given that each
   person's agent runs as their own Unix user?
