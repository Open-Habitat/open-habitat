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
