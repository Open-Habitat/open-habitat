# Moninpeli: keskustelut vasemmassa palkissa · kierros 2 · 9.12.2026

Issue `multiplayer-conversations-in-rail`. Muunnelmat, host-faktat,
päätökset ja kysymykset Jarille ovat issuen `result.md`:n osiossa
"Kierros 2".

Jari valitsi kierroksella 1 suunnan 3 Vuorossa: kutsu on Sinun vuorosi
-rivi, liitytyt moninpelit ovat tavallisissa osioissa ja koko palkki vierii
yhtenä. Tämä kierros pitää sen ja vertaa neljää avointa kohtaa, yksi näkymä
kutakin. Valitsin vaihtaa näkymää, ja jokainen näkymä näyttää 2–3
muunnelmaa rinnakkain osallistujan (Ville) palkissa:

- **1 Tilat**: mikä kertoo moninpelirivin tilan. A kuvake ja luku (kirje =
  kutsu, ihmiset = mukana, täytetty = oma, piste = uusi, luku =
  lukemattomat), B kasvot (omistajan kasvot rivin alussa, kirjoittajan ja
  pyytäjän kasvot lopussa), C sanat rivin lopussa ("Aino kutsui", "Ainon
  pyynnöstä", "odottaa Maijaa", "Maija: 2 uutta", "+2"). Alla on luettelo,
  joka nimeää jokaisen rivin tilan.
- **2 Kutsu**: tarvitseeko avaamaton kutsu oman tilan ja miten kutsut eivät
  roskaa. A pelkkä lihavoitu rivi (uudelleenkutsu nostaa rivin ja tekee
  siitä taas uuden), B Uusi-merkki ja saman ihmisen kolmannesta kutsusta
  alkaen nippu, C saman ihmisen kutsut aina yhtenä rivinä. Kunkin
  muunnelman yllä on puhelimen valikkomerkin luku.
- **3 Toiminnot**: kutsun hylkääminen, keskustelusta poistuminen ja
  omistajan oma rivi. A yksi painike rivin päällä (puhelimessa pitkä
  painallus avaa alalaatikon), B …-valikko (puhelimessa aina näkyvissä), C
  kutsurivillä Liity ja Hylkää suoraan, muuten B:n valikko. Rivi lähtee
  heti ja Kumoa on näkyvissä 8 s; "Mitä omistaja näkee" näyttää rivin, joka
  kirjoitetaan omistajan keskusteluun vasta sen jälkeen.
- **4 Nappi**: A ilman omaa paikkaa (oikealla milloin sitä tarvittaisiin),
  B Moninpelit-paikka palkin yläosassa ja sen oma sivu (kutsut, mukana,
  omat, hylätyt ja poistutut).

Näkymissä 2–4 rivit käyttävät näkymän 1 muunnelman A merkkejä, jotta vain
näkymän oma kohta vaihtelee.

## Rajaus

Tuotannon osat: `NowSections`, `QuietSection`, `AgentNavItem` (näiden
kautta), `WorkspaceRail`, `WorkspaceNavRow`, `AccountShelf`, `Menu`
(alalaatikkona puhelimessa), `ControlButton`, `LinkRow`, `PersonAvatar`,
`Icon` ja tuotannon `.ah-nav-archive`-säännöt rivin painikkeille (hoverilla
ajan paikalla, kosketusnäytöllä aina näkyvissä). Kierroksen omia ovat
merkit, kasvot ja sanat riveillä, nippurivi, Uusi-merkki, kutsurivin
napit, Kumoa-ilmoitus, omistajan rivi ja Moninpelit-sivu. Merkit viedään
tuotannon rivin sisään (`Decor`, MutationObserver), joten rivi pysyy
tuotannon `AgentNavItem`ina. Moninpelit-paikan kuvake lisätään kierroksen
omassa koodissa `PLACE_ICONS`-taulukkoon; tuotantoa ei muuteta. Ihmiset,
työtilat ja viestit ovat synteettisiä.

Puhelin-valinta näyttää jokaisen muunnelman 390 px leveässä
`srcdoc`-kehyksessä (sama sivu, tila yläsivulta). Kehykset näyttävät rivin
painikkeet aina, kuten tuotanto kosketusnäytöllä, vaikka selain ilmoittaa
hiiren. Pitkän painalluksen voi kokeilla hiirellä painamalla pitkään tai
oikealla painikkeella. URL: `?v=1..4&phone=1&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-09-moninpeli-rail-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-09-moninpeli-rail-2 --out <kuvahakemisto>
```
