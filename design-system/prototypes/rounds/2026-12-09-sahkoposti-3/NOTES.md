# Sähköposti 3 · 9.12.2026

Issue `integrated-mail-workflow`. Akseli, suunnat, suositus, host-oletukset ja
kysymykset ovat sen `result.md`:ssä.

Kehys on kierroksen 2 päätös: tavallisen keskustelun "Postin läpikäynti"
oikealla paneeli, jossa on kaksi näkymää. **Viestilista** on mukautuva joukko
(tässä "Käsittelemättä · viimeiset 12 h" ja haku "Liisa Esimerkki, syksy
2026"), ja sen otsikko kertoo joukon ja sen, kuka sen rajasi. Listassa voi
katsoa viestiä, mutta ei muokata. **Luonnosnäkymä** on yhden viestin vastaus:
aina muokattava teksti, agentin viimeisimmän muutoksen korostus tekstin alla ja
selitys sen yllä, kaksivaiheinen lähetys. Agentti ohjaa paneelia: avaa sen
listalla, arkistoi, merkitsee, avaa luonnosnäkymän. Jarin teot näkyvät
agentille "Näkymästä agentille" -riveinä, ja kentän yllä on "Agentti näkee".

Akseli: **miten agentin elävä työ näkyy paneelissa** ja paljonko siihen voi
tarttua kesken.

- **1 · Suora**: teot tapahtuvat listassa sellaisinaan (rivi liukuu pois,
  merkintä ilmestyy), paneeli vaihtaa näkymää agentin mukana. Puhelin: paneeli
  vie keskustelun paikan, kenttä ja agentin viimeisin vastaus jäävät alle,
  Keskustelu-painike näyttää ketjun.
- **2 · Kohdistus**: agentin rivi on korostettu ("Agentti käsittelee"),
  arkistointi odottaa rivillä sekunnin Peru-painikkeen ja kutistuvan palkin
  kanssa, ja agentti vaihtaa näkymää vain, kun Jari ei ole itse muualla;
  muuten se tarjoaa ("Avaa luonnos" / "Myöhemmin"). Luonnosnäkymässä listan
  työ näkyy rivinä Perun kera. Puhelin: paneeli on arkki keskustelun ja
  kentän välissä; pienennetty arkki näyttää agentin teon ja Perun.
- **3 · Kooste**: lista pysyy ennallaan (himmennettynä) erän ajan, sitten
  päivittyy kerralla ryhmiksi "Agentti arkistoi 6 · luonnosteli 2 · jätti 3
  sinulle"; arkistoidut voi palauttaa yksitellen tai kaikki, luonnokset
  hylätä. Puhelin: keskustelu pysyy, erä on kortti kentän yllä, ja paneeli
  avautuu luonnosnäkymään tai Näytä lista -painikkeella.

Sisältö (`text.ts`) on kierrosten 1–2 keksitty posti (kaksi tiliä), johon on
lisätty yön joukko (11 viestiä) ja Liisa Esimerkin syksyn viestit. Tila,
agentin käsikirjoitettu läpikäynti ja kaikki teot ovat `mail.tsx`:ssä samana
kaikille suunnille; suunta valitsee vain esityksen. Tarina: ehdotus
"Käydään yön postit läpi" → agentti käy listan läpi → avaa Tuomaksen
luonnoksen → "Ehdota torstaita" → käsin muokkaus → lähetys → paneeli palaa
listaan → "Näytä kaikki viestit Liisa Esimerkiltä tänä syksynä" → paluu
"Käsittelemättä 12 h" -joukkoon.

Tuotannosta: `AppShell`, `WorkspaceRail`, `NowSections`, `LinkRow`,
`AccountShelf`, `AgentHeader`, `ConversationFrame`/`Stream`/`Timeline`,
`UserMessage`, `AssistantMessage`, `Markdown`, `Composer`, `ViewSplit`,
`ViewHeader`, `ControlButton`, `Icon`. Mitään ei lähetetä. Vain suomeksi.
URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-09-sahkoposti-3
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-09-sahkoposti-3 --out <kuvahakemisto>
```

Agentin läpikäynti kulkee ajastimilla, joten klikkauslistat odottavat sen
merkkejä (`mark-*`, `offer-open`) ennen seuraavaa tekoa. Kohdistuksen
tarjous (Jari luonnosnäkymässä, kun agentti valmistuu), käsin muokkaus ja
puhelimen arkki pienennettynä kokeiltiin lisäksi erikseen.
