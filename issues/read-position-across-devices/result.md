# Kierros 1: luettu toisella koneella (26.12.2026)

Valittu 26.12.2026: suunta 2, *Paikallaan*, ilman taittumista. Akseli: **mitä auki jäänyt ikkuna tekee, kun luit pidemmälle
muualla**.

- **1 · Siirtyy**: ikkuna on valmiiksi uusien alussa. Takaisin pääsee yhdellä painikkeella. *Suositus.*
- **2 · Paikallaan**: ikkuna pysyy, ja yksi painike kertoo, mihin asti luit muualla, ja vie uusiin.
- **3 · Taittuu**: muualla luettu on yksi rivi, ja uudet ovat heti sen alla.

Sama kaikissa: muualla luettu ei ole missään lukematta, väliin jäänyt pysyy
lukemattomana, käytössä oleva ikkuna ei hyppää, ja jos olit vierittänyt
takaisin vanhaan, ikkuna pysyy siinä (kierroksen 10.12. *Paikallaan*).

**Löytö:** nyt viesti kuittautuu sekunnissa, vaikka kukaan ei olisi koneella.
Yhteisenä se kadottaisi viestejä muiltakin koneilta, joten luetuksi tulo vaatii
ikkunan koskettamista viimeisen minuutin aikana tai sen jälkeen.

## Päätettävä

1. Suunta.
2. Saako ihmisen oma daemon tallentaa, mitä hän on lukenut (pieni tiedosto,
   `turn-marks.json`:n malli)? Ilman tätä mikään suunta ei toimi, ja siitä
   tehdään ADR ennen toteutusta.
3. Tuleeko ”palauta lukemattomaksi” mukaan heti? Suositus: kyllä.

## Missä

- Lähde ja perustelut: `design-system/prototypes/rounds/2026-12-26-luettu-toisella-koneella-1/`
  (`NOTES.md`: hinnat, host-tiedot, videon kutsut, mihin kukin ikkuna päätyy).
- Rakennus: `node design-system/prototypes/build-round.mjs rounds/2026-12-26-luettu-toisella-koneella-1`.
- Rakennettu sivu: `~/.local/state/oh-conductor/proto/read-position-1/offline.html`.

## Tarkistettu

`check-round.mjs` ja kierroksen oma `check-view.mjs` hiekkalaatikoidussa
kehyksessä Habitatin sisältökäytännöllä: kaikki suunnat, hetket ja vaiheet
leveyksillä 390, 760, 900 ja 1280, vaaleana ja tummana. Skripti tarkistaa, mihin
kukin ikkuna päätyy, ja lukee toisella ikkunalla käsin. Safaria ja oikeaa
puhelinta ei kokeiltu.
