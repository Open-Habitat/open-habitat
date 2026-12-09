# Moninpeli: keskustelut vasemmassa palkissa · kierros 1 · 9.12.2026

Issue `multiplayer-conversations-in-rail`. Suunnat, host-faktat, päätökset
ja kysymykset Jarille ovat issuen `result.md`:ssä.

Akseli: **missä odottava kutsu ja liitytty moninpeli ovat palkissa**.
Suunnissa 1–3 koko palkki vierii yhtenä alueena (Jarin pyyntö); Nykytila
näyttää tuotannon erikseen vierivät osat.

- **Nykytila**: tuotanto. Jaettu kanssasi (`SharedWithYouRail`:n merkintä)
  listaa jokaisen jaon omistajan nimellä ja kutsut Kutsu-merkillä; liitytty
  jää samaan listaan. Omistajan moninpelirivi on tavallinen rivi.
- **1 Laatikko**: Jaettu kanssasi on vain kutsuja, kaksirivisinä (otsikko;
  kuka kutsui ja milloin; Kutsu). Liitytty keskustelu on kerran tavallisissa
  osioissa: moninpelin kuvake otsikon edessä, paikalla olevien kasvot ja
  muiden lukemattomien määrä ajan edessä.
- **2 Oma osio**: Moninpelit-osio palkin ylimpänä: kutsut ja kaikki
  moninpelit kaksirivisinä (toinen rivi: kenen keskustelu, vuoro tai
  kirjoittaja). Tavallisissa osioissa ei moninpelejä.
- **3 Vuorossa**: kutsu on yksirivinen Sinun vuorosi -rivi (kuvake,
  otsikko, "Aino kutsui"); liitytyt kuten suunnassa 1.

Kaikissa: osallistujan vuoro ei tule omistajan odottavasta kysymyksestä.
Kun agentti kysyy Ainolta, Ville näkee keskustelun Käynnissä-osiossa
tekstillä "odottaa Ainoa"; vain agentin vastaus Villen omaan viestiin tekee
siitä Villen vuoron. Avattu keskustelu kantaa tuotannon renkaan.

## Rajaus

Tuotannon osat: `AppShell`, `WorkspaceRail`, `NowSections`,
`QuietSection`, `AgentNavItem` (näiden kautta), `WorkspaceNavRow`,
`AccountShelf`, `LinkRow`, `PersonAvatar`, `ParticipantMessage`,
`SharedCard`, `SharedViewer`, `AgentHeader`, `ConversationFrame`,
`ConversationTimeline`, `UserMessage`, `AssistantMessage`, `Composer`,
`ModelChip`, `Icon`. Kierroksen omia ovat kutsurivit, Moninpelit-osio,
moninpelin kuvake, kasvot, lukemattomien määrä, "odottaa Ainoa" -teksti ja
yhden vierityksen CSS. Merkit viedään tuotannon rivin linkin sisään
(`Decor`, MutationObserver), joten rivi pysyy tuotannon `AgentNavItem`ina.
Ihmiset, työtilat ja viestit ovat synteettisiä.

Yläpalkki: Katsoja (Aino omistaja / Ville osallistuja), Paljon työtiloja,
Puhelin (390 px kehys `srcdoc`-iframessa, sama sivu, tila yläpalkista),
Teema ja tapahtumat (Ville kirjoittaa, Agentti kysyy Ainolta, Agentti
vastaa Villelle, Ville liittyy jäsenkirjeeseen, Maija arkistoi
keskustelunsa, Alusta). Tila säilyy suunnan vaihdossa. URL:
`?v=1..4&viewer=owner|guest&many=1&phone=1&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-09-moninpeli-rail-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-09-moninpeli-rail-1 --out <kuvahakemisto>
```
