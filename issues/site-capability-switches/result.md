# Prototype round: sivuston kytkimet

Round: `design-system/prototypes/rounds/2026-12-17-sivuston-kytkimet-nk3rmg/`
(build: `node design-system/prototypes/build-round.mjs rounds/2026-12-17-sivuston-kytkimet-nk3rmg`;
the built page is `design-system/prototypes/dist/2026-12-17-sivuston-kytkimet-nk3rmg/offline.html`).
The model and the decisions are in [design.md](design.md).

Axis: **where the rules live and how a change takes effect.** The rule row,
the consequence confirmation and the person's view are the same in all three.

1. **Säännöt** — one page under Palvelimen ylläpito, grouped "Mitä ihmiset
   voivat liittää" / "Mitä agentit voivat tehdä"; each row changes at once,
   and a change that affects someone opens its consequences under the row.
2. **Paikallaan** — each switch beside the capability's own setup
   (Palvelinintegraatiot, Tekoäly palvelimella, a new Agentit card); a
   Rajoitukset row on the Palvelin page lists what is narrowed.
3. **Sääntöjoukko** — a named set "Kaikki tämän palvelimen käyttäjät",
   edited as a draft with presets and applied after one review of all
   consequences.

**Recommendation: 1, Säännöt.** It is the one place later rules and group
scopes can grow into without moving anything, and immediate per-row change
matches every other settings page. 2 scatters the policy so nobody sees it
whole, and has no home for a per-group rule. 3's draft-and-review earns its
extra step only once there are many rules or several sets; its review list
can be added to 1 later if groups arrive.

The view assumes host facts that do not exist yet: per-rule value and source
(`site.json` or browser, who and when), and per-capability usage counts from
the broker. Questions for the maintainer are decisions 1–9 in design.md.

# Round 2: Säännöt in the real settings

Round: `design-system/prototypes/rounds/2026-12-17-saannot-2-yqhcrj/`
(build: `node design-system/prototypes/build-round.mjs rounds/2026-12-17-saannot-2-yqhcrj`;
built page `design-system/prototypes/dist/2026-12-17-saannot-2-yqhcrj/offline.html`).
Every capability is listed in [inventory.md](inventory.md), with today's
control, what off and limited mean, the effect on people using it, whether
it can be enforced, and what round 1 missed.

Säännöt is mounted in the production `AccountSettings` as an entry of
Palvelimen ylläpito, after Käyttäjät ja pääsy, and holds all 36 inventoried
rules. Rule kinds: switch, ladder (highest allowed level, off last), allow
list (AI providers), set elsewhere (site AI key, speech key, Brave, live
limits, storage: value plus a link to that page) and fixed (declared in
`site.json` or not a switch, such as the terminal). A rule a person can get
around from the shell says so on its row.

Axis: **grouping, and how a limit is shown.**

1. **Aiheittain** — groups by subject (Tiedot agenteille, Koodipalvelut ja
   koneet, Tekoäly, Agentin työkalut, Jakaminen, Editori ja tila, Kokeilut);
   the value is a word with *Muuta*, which opens the ladder under the row.
2. **Toimijoittain** — groups by who acts (people connect, agents do,
   sharing, what the server provides); the whole ladder is in the row as a
   segmented choice.
3. **Sivuittain** — groups by the person's own settings page; a status chip
   and a dropdown per row, a summary with a "limited and off" filter, and
   *Näin henkilö näkee sen*.

The person's view (Tiedot agenteille) is the same in all three: a line at
the top naming what is narrowed, a notice in the paused IMAP and Microsoft
cards, and no connect button for providers that are off.

**Recommendation: 1, Aiheittain, taking 3's summary line and filter.** With
36 rules the page has to stay calm to read. A word with *Muuta* does that,
and the ladder still opens where the change is made. 2 shows every ladder
at once, which makes a long page noisy and wraps on a phone. 3 ties the
order of the policy to the person's navigation, which will move. Its
summary and filter answer "what have I narrowed?", which 1 lacks.

Questions for the maintainer, besides design.md 1–9: which inventory rows
to implement first (suggested: the five from round 1 plus Google/Dropbox
ceilings, server browser, public-link and scheduled-run rules that already
exist in `site.json`); and whether rules that can only be hidden (GitHub
publishing, Taskfleet workers) belong on the page at all, marked as such,
or should be left out.

## Decision and handoff

The maintainer chose **2, Toimijoittain**. [ADR 0050](../../docs/decisions/adr-0050-site-rules.md)
records the decision. The first release covers the agreed capability groups,
not every illustrative control in the inventory. In particular Dropbox folder
access can write, so it is an alternative to read-only. Where no safe count
exists the administrator sees unknown. An operator declaration outranks a
conflicting gateway default; browser changes must resolve the conflict first.

Proposed `site-rules` order, recorded as dependencies for intake triage:
`site-rules-storage` → `site-rules-admin` → `site-rules-settings` →
`site-rules-ai` → `site-rules-mail` → `site-rules-microsoft` →
`site-rules-cloud` → `site-rules-browser` → `site-rules-editor` →
`site-rules-machines` → `site-rules-sharing` → `site-rules-experiments` →
`site-rules-schedules` → `site-rules-personal`. `tailscaled-no-logs` is
independent. Preparation is ready; intake acceptance and scheduling are separate.

Checked against the host, broker, daemon, gateway, provider registry and
round 2 sources. Verified the document index and tracker metadata. No runtime
behavior changed or was tested in this design task.
