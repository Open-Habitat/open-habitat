# Moninpeli: ihmisten käsittely 1 · 9.12.2026

Issue `proto-multiplayer-views`. Suunnat, suositus, kysymykset ja myöhemmin
tarkistettavat päätökset ovat sen `result.md`:ssä.

Jari linjasi 9.12., ettei keskustelun päällä ole erillistä *Vain sinä /
Kutsu* -palkkia (tuotannon `OwnerPeopleBand`), vaan ihmiset ovat joko
otsakkeessa tai siruna, ja sieltä aukeaa valikko ihmisille ja moninpelin
muille asetuksille. Kierros jatkaa sovittuja kierroksia: moninpelin merkki ja
Ketä kutsut -sanasto kierroksista 3 ja 5, muiden viestit vasemmalla nimen ja
nimikirjainten kanssa (tuotanto), palvelimen malli (7.12. päätös).

Akseli: **missä keskustelun ihmiset ovat**. Valikon sisältö on sama
molemmissa, jotta vertailu koskee vain paikkaa.

- **1 Otsakkeessa**: kasvopino ja sana "2 paikalla" otsakkeen oikeassa
  reunassa (AgentHeaderin `guideControl`-paikka, erottimen jälkeen); valikko
  aukeaa alas. Puhelimessa kaksi kasvoa ilman sanaa.
- **2 Siruna**: sama kirjoituskentän työkalurivillä mallisirun vieressä
  (Composerin `modelPicker`-paikka); valikko aukeaa ylös. Otsakkeessa on vain
  kierroksen 5 pieni Moninpeli-merkki.
- **Rinnakkain**: 1 ja 2 vierekkäin samassa tilassa.

Valikko, omistaja: ihmiset paikalla-tiloineen (paikalla, kirjoittaa, mukana
mutta ei paikalla, kutsuttu), rivin `…`-toiminnot (Muista luvat…, Anna
täydet oikeudet tuotannon vahvistusikkunalla, Ota oikeudet pois, Poista
keskustelusta, Peru kutsu), Kutsu lisää, sekä osio *Tämä moninpeli*: malli
palvelimen mallina ja muistetut luvat (Unohda). Valikko, osallistuja: *Sinun
oikeutesi* selkokielellä, mitä Pysäytä pysäyttää, ihmiset ja malli; ei
muutostoimintoja. Vuoron tila on erillään: otsakkeen tila, kirjoituskentän
Pysäytä ja keskustelun rivi.

Yläpalkki: *Villen oikeudet* (Osallistuja / Täydet oikeudet), *Agentti*
(Vapaa / Työskentelee), Teema, Alusta. URL: `?v=1|2|3&theme=light|dark`.

## Rakenne

Jokainen näkymä on tuotannon asettelu oikeassa leveydessä (työpöytä 1280 px,
puhelin 390 px), skaalattuna sivulle. Sivu kehystää itsensä
`<iframe srcdoc>`-kehyksiin, jotka ajavat saman skriptin, ja kehyksen asetus
kulkee `window.name`issa (`mpf:{…}`). Näin tuotantokomponenttien
mediakyselyt ja `matchMedia` näkevät puhelimen tai työpöydän, ja Habitatin
näkymähiekkalaatikko sallii kehykset. Kehys ilmoittaa valmistumisestaan
`postMessage`lla, ja sivu merkitsee `data-frames-ready`, kun kaikki ovat
valmiita.

Tuotannon osat: `AppShell`, `WorkspaceRail`, `AgentNavItem`,
`WorkspaceNavRow`, `AccountShelf`, `AgentHeader`, `ConversationFrame`,
`ConversationTimeline`, `UserMessage`, `AssistantMessage`,
`ParticipantMessage`, `ConversationLine`, `PersonAvatar`, `SharedViewer`,
`Composer`, `ModelChip`, `ControlButton`, `Checkbox`, tuotannon
`multiplayerText`-sanasto sekä react-arian `Popover`/`Dialog`/`Modal`
tuotannon `ah-popover`-, `ah-overlay`-, `ah-modal`- ja `ah-dialog`-luokilla.
Kierroksen omia: ihmispainike ja -siru, valikko, muistettujen lupien paneeli,
Moninpeli-merkki ja Habitatin rivit, joita tuotannossa ei vielä ole (aloitus,
kutsu, muistetut luvat, odottava pyyntö). Ihmiset, työtila, toiminnot ja
viestit ovat keksittyjä (`text.ts`). Vain suomeksi.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-09-moninpeli-ihmiset-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-09-moninpeli-ihmiset-1 --out <kuvahakemisto>
```

`check-round` klikkaa vain sivun yläpalkkia, koska kehysten sisältö on eri
dokumentissa. Kehysten sisäiset toiminnot kokeiltiin erikseen Playwrightin
`frameLocator`illa; tulos ja kuvat ovat issuen `result.md`:n nimeämässä
evidenssihakemistossa.
