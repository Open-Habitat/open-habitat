# Site rules: design for the first capability switches

Working material for `site-capability-switches`. It proposes a model for the
administrator's switches, says what each switch does to people already using
the capability, and lists the decisions the maintainer makes before
implementation. The prototype round
`design-system/prototypes/rounds/2026-12-17-sivuston-kytkimet-nk3rmg/` shows
three ways to present it.

## What exists today

Each existing site control is its own shape, chosen when its feature landed:

| Control | Where it is set | Who wins | What turning it off does |
|---|---|---|---|
| `scheduled_runs.enabled` | `site.json` only, published in `site-origin.json` | the file | schedules stay listed, no run starts |
| `integrations.browser_setup` | `site.json` only | the file | the broker refuses browser and CLI writes |
| `views.link_max_days` | `site.json` only | the file | removing it pauses every publication |
| `ui.default_language` | both | the browser value, kept in the gateway's administration state; apply does not undo it | — |
| `storage.default_limit_bytes` | both | the last writer; the next apply returns the declared value | existing accounts keep their limits |
| Tekoäly palvelimella (region, model world) | the browser | the browser | orders and narrows offers to new people only; connected models are untouched |
| Vaaralliset toiminnot | the person | the person | per account, not a site rule |

The five capabilities in the issue have no control at all. Own machines are
"available" whenever `tailscale` and `tailscaled` exist
(`ownMachineEnv.available`), `read_page` is loaded into every agent,
IMAP/CalDAV/CardDAV are available as soon as apply completes, Microsoft 365 is
offered at every level whose application is registered (the full level must
be), and every AI provider route is offered (the model world only reorders).

## Model: a site rule

A **rule** says whether a capability is available and, where it has levels, up
to which level. The first rules:

| Rule | Values | Default |
|---|---|---|
| `mail_accounts` — IMAP, CalDAV and CardDAV accounts | on / off | on |
| `own_machines` — own machines over Tailscale | on / off | on |
| `read_page` — agents read web pages | on / off | on |
| `microsoft.max_level` — highest Microsoft 365 level | full / nosend / drafts / read | full |
| `ai.providers` — AI providers people may connect | allow list of provider ids, or "all" | all |

Every rule has the same four parts, which is what lets later policy grow
without redoing these switches:

1. **Capability** — a stable id the daemon knows (not a UI label).
2. **Value** — boolean, an ordered level (ceiling), or a set (allow list).
   Three kinds cover what later rules are likely to need ("may agents send
   mail", "which code hosts", "how many schedules").
3. **Scope** — today always "everyone on this site". The stored form already
   carries the scope (`"for": "everyone"`), so a later group scope is a new
   value of a field that exists, not a new file format. The UI shows the scope
   in words ("Kaikilla") without a control until groups exist.
4. **Source** — `site.json` or the browser administrator, with who and when.

`scheduled_runs` becomes the sixth rule of the same family when this lands
(its `max_active` is a number value); `integrations.browser_setup` stays a
host-management setting, because it governs who may write the file, not what
people may do.

### Where it is enforced

The person's daemon enforces every rule, reading it from a root-owned,
world-readable file that the broker writes and apply publishes, the same path
as `scheduled_runs` (site facts) and the integration app sections. The
gateway never enforces a rule (it does not run people's tools) and never
writes a file the daemons trust. `read_page` is checked by the agent extension
on each call, through the daemon's fact, so a running agent sees a change at
its next call without restarting.

A rule is **a product rule, not a security boundary**. Anyone whose agent has
a shell can run `himalaya`, `curl`, `tailscaled` or their own browser, and can
put an API key into native configuration. The administrator's text must not
promise more: "Habitat ei tarjoa tätä" rather than "estetty". Two rules can be
made firm outside Habitat and the UI says how: the Microsoft ceiling (leave the
higher levels' applications unregistered, so no token for them can be issued)
and AI providers (an egress policy; out of scope here).

## Per rule: turning it off while people use it

Common rule for all of them: **turning off pauses, it does not delete.** Saved
credentials, node state and accounts stay in the person's home; turning the
rule back on resumes them without a new sign-in. The person can remove their
own data at any time from the same card. Deleting another person's
credentials would need an authority the administrator's browser does not have
and should not get (the daemon of each person acts only for that person).

Before saving a change that affects someone, the administrator sees how many
accounts use it ("3 henkilöllä on yhdistetty tili"), counted by the broker
from the same marker files the daemons already keep, never a list of
addresses or names of other people's accounts.

| Rule | Existing accounts / saved data | Running agents | What the person sees |
|---|---|---|---|
| Mail, calendar, contacts | Accounts and passwords kept; sync and tools stop. | The next tool call is refused with `capability_off`; a call in progress finishes. | The card stays, marked *Ylläpitäjä on poistanut tämän käytöstä tällä palvelimella*; *Yhdistä* is gone; *Poista tili* stays. Not offered in onboarding. |
| Own machines | The daemon stops `habitat-tailscale.service`; node state and the account's SSH key stay. **The grant on the person's machine stays** (`authorized_keys` line), so the administrator's dialog says so and each person's page shows the removal command. | An open SSH session ends when the node stops. | Omat koneet shows the machines greyed with the reason and the removal command per machine. |
| `read_page` | Nothing is stored. | The next call answers that reading pages is off on this server; web search (Brave) is separate and unaffected. | In the conversation, the tool's row says so in words. Nowhere in Settings, because the person has no setting for it. |
| Microsoft ceiling | An account above the ceiling pauses (tools and sync stop, tokens kept); it does not drop automatically, because a lower level needs a new sign-in. Two-way file sync stops without the extra pass. | Next tool call refused. | The card says the level is above what the server allows and offers *Vaihda taso…* with the allowed levels only. Levels above the ceiling are not offered at connect. |
| AI providers | Credentials kept; the provider's models leave the model picker; a default model of that provider falls back like a removed model does. | The turn in progress finishes; the next turn on that model is refused with a notice that names an allowed model to switch to. Schedules on that model fail with the same notice. | Settings › Tekoäly shows the provider as *Ei sallittu tällä palvelimella*, *Poista yhteys* only. Onboarding offers only allowed providers. |

## Who can set it: `site.json` and the browser

Recommended: **both, and a rule declared in `site.json` is locked.**

- A rule present in `site.json`'s `rules` is the operator's. The browser shows
  it with its value, a lock and the words *Asetettu palvelimen
  asetustiedostossa* and offers no control; the broker refuses a browser write
  to it (`rule_declared_in_site`).
- A rule absent from `site.json` is the browser administrator's. The broker
  writes it under the operation lock, as it writes integration sections, and
  apply keeps it byte for byte.
- `host plan` and `admin rules list` show every rule's value and source.

This keeps the two shapes operators already have (file-first hosts declare
everything and get a read-only page; browser-first hosts declare nothing) and
avoids the storage default's surprise, where apply silently undoes a browser
change. It is one mechanism instead of the four in the table above.

## Decisions for the maintainer

Each comes with a recommendation; the architecture ones (1, 2) need an issue
or ADR before code.

1. **Who writes browser-set rules.** *Recommend:* the root broker, into a
   root-owned rules section published with site facts, under the apply lock.
   The gateway only relays the administrator's request, as for integration app
   sections. Alternative: gateway administration state (like the default
   language) — rejected because daemons must not trust a gateway-written file.
2. **Precedence.** *Recommend:* `site.json` declares → locked; otherwise
   browser. Alternatives: `site.json` only (simplest; a browser-first host
   cannot use switches) or last writer wins (the storage default's surprise).
3. **Off pauses, never deletes.** *Recommend:* pause, with the person able to
   remove their own data. Alternative: delete on off — irreversible and needs
   cross-user authority.
4. **Hidden or shown off for the person.** *Recommend:* shown off with the
   reason in Settings, hidden from onboarding and pickers. A hidden feature
   makes a person who used it think their data is gone; an offered one that
   then fails wastes their time.
5. **Microsoft ceiling vs. registered applications.** *Recommend:* the
   ceiling is a rule, and the integration is offered when any level up to the
   ceiling has an application (no longer requiring the full one), so a site
   that wants a firm limit registers only the lower levels. Also apply the same
   ceiling shape to Google (full/read) and Dropbox (full/read/app folder) in
   the same implementation, since they have levels already — or leave them to
   a later issue if the maintainer wants the scope small.
6. **AI provider allow list and *Mallien maailma*.** *Recommend:* keep both:
   the allow list is the rule; the model world stays an ordering preference
   for new people and only offers among allowed providers. Saving an allow list
   that excludes the site key's provider or the onboarding default is refused
   as the world conflict is today.
7. **Tailscale logs.** Not a switch. *Recommend:* always start `tailscaled`
   with `--no-logs-no-support`: nobody on the server can use Tailscale's
   support for a person's node, and the upload otherwise sends logs to a third
   party by default. File it as a separate fix.
8. **Where the rules live in Settings.** The prototype round's question:
   one *Säännöt* page, the switch beside each capability's own setup, or named
   rule sets. *Recommend:* direction 1, *Säännöt*, below.
9. **Scope shown before groups exist.** *Recommend:* the word *Kaikilla* in
   each rule, no control, no "coming soon".

## Out of scope

Groups themselves (see `site-team-admission` for team declaration), firm
enforcement of providers by egress policy, and any rule an agent could change:
no `open-habitat agent` command reads or writes rules beyond the daemon's
refusal message.
