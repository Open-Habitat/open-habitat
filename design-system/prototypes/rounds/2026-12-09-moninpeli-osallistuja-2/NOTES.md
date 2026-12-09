# Moninpeli: agentti pysähtyy osallistujan pyyntöön · 9.12.2026

Issue `proto-multiplayer-views`, sovitun järjestyksen vaihe 4, kierros 2.
Suunnat, kysymykset ja myöhemmin tarkistettavat päätökset ovat issuen
`result.md`:n ensimmäisessä osiossa.

Jari kierroksen 1 jälkeen: kun osallistujan pyyntö tarvitsee työkaluja,
agentti pysähtyy siihen ja odottaa omistajan päätöstä. Odottava pyyntö on
keskustelun nykyinen tila keskustelun lopussa, ei lohko keskellä lankaa.

Yhteistä molemmille suunnille:

- Agentti sanoo yhdellä tai kahdella lauseella, mitä se tekisi, ja että se
  pysähtyy. Agentti ei vastaa tekstillä pyynnön ohi.
- Omistajalla on tuotannon odotuskortin sanat (Salli kaikki / Hyväksy
  yksitellen / Älä salli) ja jonon viestien määrä; osallistujalla "Pyyntösi
  odottaa omistajan päätöstä", mitä hän voi tehdä (kirjoittaa lisää) ja
  Peru pyyntö.
- Sillä välin kirjoitetut viestit näkyvät kaikille heti, ja niiden alla on
  merkintä "Jonossa · agentti lukee tämän, kun jatkaa". Kirjoituskentän
  paikkateksti sanoo saman.
- Päätöksen jälkeen tila on yksi Habitatin rivi, agentti jatkaa siitä ja
  vastaa jonoon järjestyksessä. Päätöksen jälkeen suunnat näyttävät samalta.

Akseli: **missä odottava pyyntö on odottaessaan**.

- **1 Lopussa**: keskustelun viimeinen kortti. Uudet viestit lisätään sen
  yläpuolelle, joten kortti pysyy viimeisenä ja vierii langan mukana.
- **2 Kentässä**: telakoituna kirjoituskentän ylle ihmisten sirurivin
  päälle. Lanka päättyy agentin sanoihin ja jonoon; telakka on näkyvissä,
  vaikka lukija vierittäisi ylös.
- **Rinnakkain**: molemmat suunnat puhelimessa, osallistuja ja omistaja.

Yläpalkin *Vaihe*: 1 Ville kirjoittaa, 2 agentti pysähtyi, 3 muut
kirjoittavat odottaessa (oletus), 4 Aino salli / ei sallinut / Ville perui,
5 myöhemmin. Kehyksissä toimivat Ainon Salli kaikki, Hyväksy yksitellen ja
Älä salli, Villen Peru pyyntö sekä kummankin Lähetä (odotuksen aikana viesti
menee jonoon molempiin näkymiin). URL: `?v=1|2|3&theme=light|dark`.

## Rakenne

Kierroksen 1 rakenne: tuotannon asettelut oikeassa leveydessä
`<iframe srcdoc>`-kehyksissä, tarinan tila arviointisivulla ja kehyksille
`postMessage`lla. Tuotannon osat: `AppShell`, `WorkspaceRail`,
`AgentHeader`, `ConversationTimeline`, viestit, `ParticipantMessage`,
`ConversationLine`, `SharedCard`, `Composer`, `BackgroundStrip`-luokat ja
tekstit `web/src/text/multiplayer.ts`:stä. Kierroksen omia: pysähtymistila
(kortti ja telakka), jonomerkintä, osallistujan päätös- ja perumisrivit.
Ihmiset, työtila ja viestit ovat keksittyjä (`text.ts`). Vain suomeksi.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-09-moninpeli-osallistuja-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-09-moninpeli-osallistuja-2 --out <kuvahakemisto>
```

`check-round` klikkaa vain yläpalkin vaiheita. Kehysten sisäiset toiminnot
(jonoon kirjoittaminen, Salli kaikki, Peru pyyntö) kokeiltiin erikseen
Playwrightin `frameLocator`illa; kuvat ovat issuen `result.md`:n nimeämässä
evidenssihakemistossa.
