# Sähköposti 2 · 8.12.2026

Issue `integrated-mail-workflow`. Akseli, suunnat, host-oletukset ja
kysymykset ovat sen `result.md`:ssä.

Kehys on kierroksen 1 Paneeli: tavallinen keskustelu "Postin läpikäynti" on
postiagentti, ja posti on sen oikea `ViewSplit`-paneeli. Akseli: **miten
posti käydään läpi paneelissa**. Jokainen suunta ratkaisee myös puhelimen
omalla tavallaan, koska kierroksen 1 heikkous oli paneeli, joka peittää
keskustelun.

- **1 · Lista**: Saapuneet tileittäin, agentin lajittelu ryhminä; valittu
  viesti ja luonnos aukeavat rivin alle (lista pysyy, ei erillistä
  lukunäkymää). Puhelin: *pino*. Paneeli peittää keskustelun kuten
  tuotannossa, mutta sen alalaidassa on agentin viimeisin vastaus ja
  "Ohjaa keskustelussa"; keskustelussa kentän yllä on kiinnitetty kortti
  ohjattavasta viestistä luonnoksineen ja "Takaisin postiin".
- **2 · Jono**: vastattavat yksi kortti kerrallaan molemmilta tileiltä
  (luonnokset ensin), lista Lista-segmentin takana, tyhjä jono tarjoaa
  Vastaa myöhemmin -pinon. Puhelin: *arkki*. Paneelia ei ole; kortti on
  arkki keskustelun ja kentän välissä (pienennä yhdeksi riviksi / kortti /
  koko ruutu), joten agentin vastaus näkyy kortin yllä.
- **3 · Luonnospöytä**: paneeli on luonnos. Vastattavat siruina, viesti
  tiivistettynä (ydin, alkuperäinen avattavana), aina muokattava teksti ja
  elävä esikatselu, joka korostaa agentin viimeisimmän uudelleenkirjoituksen
  muuttamat kappaleet. Ei luonnoskohtaista ketjua: ohjeet tulevat
  keskustelusta, ja agentin selitys näkyy luonnoksen yllä. Kaikki viestit
  -segmentti näyttää listan. Puhelin: *kenttä mukana*. Keskustelun kenttä
  pysyy luonnoksen alla, Teksti/Esikatselu vaihtuvat segmentillä, ja muutos
  lainataan korostettuna agentin selitykseen; Keskustelu-painike näyttää
  koko ketjun.

Kaikissa sama sisältö (`text.ts`), sama tila ja teot (`mail.tsx`, kierroksen
1 malli): tilin vaihto, laatikot, agentin lajittelu ilman omaa arkistointia
(Arkistoi kaikki), peruttava arkistointi, uudelleenkirjoitus nykyiseen
tekstiin, käsin muokkaus ilmoitettuna kerran, lähetys vahvistuksen jälkeen,
"Agentti näkee" ja "Näkymästä agentille" -rivit. Kierroksen 1 lisäksi
`mail.tsx` muistaa luonnoksen edellisen version ja agentin selityksen
(muutosmerkinnät) ja osaa avata viestin listarivin alle.

Tuotannosta: `AppShell`, `WorkspaceRail`, `NowSections`, `LinkRow`,
`AccountShelf`, `AgentHeader`, `ConversationFrame`/`Stream`/`Timeline`,
`UserMessage`, `AssistantMessage`, `Markdown`, `Composer`, `ViewSplit`,
`ViewHeader`, `ControlButton`, `Segmented`, `Icon`. Ihmiset, osoitteet ja
viestit ovat keksittyjä; mitään ei lähetetä. Vain suomeksi.
URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-08-sahkoposti-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-08-sahkoposti-2 --out <kuvahakemisto>
```

`check-round.mjs` ajaa saman klikkauslistan työpöydällä ja puhelimella, joten
listoissa on vain molemmissa olevia tekoja. Puhelimen omat ohjaimet (arkin
koko suunnassa 2, Teksti/Esikatselu ja Keskustelu suunnassa 3) kokeiltiin
erikseen samalla tavalla 390 px leveänä.
