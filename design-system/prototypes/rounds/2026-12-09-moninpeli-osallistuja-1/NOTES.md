# Moninpeli: osallistujan näkymä · 9.12.2026

Issue `proto-multiplayer-views`, sovitun järjestyksen vaihe 4. Suunnat,
kysymykset ja myöhemmin tarkistettavat päätökset ovat issuen `result.md`:n
ensimmäisessä osiossa.

Sovittu ja näytetty sellaisenaan: ihmisten siru Merkki (ihmiset-kierros 2,
suunta 2) rivin viimeisenä kentän yllä ja sen valikko (osallistujalla
"Sinun oikeutesi" ja "Pysäyttäminen" kierroksesta 1). Omistajan valikko on
tässä lyhennetty ihmislistaan ja malliin, koska se ei ole kierroksen alue.
Tuotannon osallistujan tilalaatikkoa (`ah-mp-strip`), joka sekoitti oikeudet
ja vuoron, ei ole kummassakaan suunnassa.

Akseli: **missä vuoron kaksi tietoa ovat**, eli odottaako pyyntö omistajaa
ja kenen pyynnöstä agentti juuri nyt työskentelee.

- **1 Keskustelussa**: odotus on Habitatin rivi agentin tekstivastauksen
  alla, ja rivi kirjoitetaan uudelleen, kun omistaja päättää. Rivi "Agentti
  vastaa · Pyytäjä: Eero" on agentin elävän vastauksen yläpuolella.
- **2 Kentän luona**: odotus on merkintä osallistujan omassa viestissä
  (Odottaa omistajan päätöstä → Aino salli / Aino ei sallinut). "Agentti
  työskentelee · Pyytäjä: Eero" on kentän yllä sirurivin alussa.
- **Rinnakkain**: molemmat osallistujan näkyminä vierekkäin.

Pysäytä on molemmissa tuotannon kirjoituskentän oma Stop. Pysäytys näkyy
kaikille rivinä "Ville pysäytti agentin vastauksen. Pyytäjä: Eero."

Yläpalkin *Vaihe* valitsee tarinan kohdan (1 kirjoittaa, 2 tekstivastaus,
3 agentti työskentelee Eeron pyynnöstä, 4 omistaja salli tai ei sallinut,
5 täydet oikeudet); oletus on 3, jossa molemmat erot näkyvät. URL:
`?v=1|2|3&theme=light|dark`.

## Rakenne

Kehykset ovat ihmiset-kierrosten tapaan tuotannon asetteluja oikeassa
leveydessä `<iframe srcdoc>`-kehyksissä. Tarinan tila on arviointisivulla ja
lähetetään kaikille kehyksille `postMessage`lla, joten kehykset eivät lataudu
uudelleen: Villen Lähetä (vaihe 1), Ainon kortin Salli kaikki / Hyväksy
yksitellen / Älä salli ja kummankin Pysäytä muuttavat molemmat näkymät.

Tuotannon osat: `AppShell`, `WorkspaceRail`, `AgentHeader`,
`ConversationTimeline`, viestit, `ParticipantMessage`, `ConversationLine`,
`SharedCard`, `Composer`, `BackgroundStrip`-luokat ja tekstit
`web/src/text/multiplayer.ts`:stä. Omistajan odotuskortti on tuotannon
`WaitingCard` rakennettuna samasta `SharedCard`ista ja samoista sanoista.
Kierroksen omia: odotusrivi ja -merkintä, vuoron rivi ja tila, pysäytysrivi
sekä osallistujalle osoitetut ratkaisurivit. Ihmiset, työtila ja viestit
ovat keksittyjä (`text.ts`). Vain suomeksi.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-09-moninpeli-osallistuja-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-09-moninpeli-osallistuja-1 --out <kuvahakemisto>
```

`check-round` klikkaa vain yläpalkin vaiheita. Kehysten sisäiset toiminnot
kokeiltiin erikseen Playwrightin `frameLocator`illa; kuvat ovat issuen
`result.md`:n nimeämässä evidenssihakemistossa.
