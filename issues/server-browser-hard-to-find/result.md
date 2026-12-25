# Palvelimen selaimen löytyminen: kierros 2 odottaa valintaa

Kierros: `design-system/prototypes/rounds/2026-12-25-palvelimen-selain-ja-paikat-2/`
(mitat, perustelut ja rakennus sen `NOTES.md`:ssä).
Akseli: miten kaikki sivupalkin paikat pitävät nimensä, kun palkki on täynnä.
Kierros 1 (`2026-12-25-palvelinselaimen-loytyminen-1`) nosti selaimen muiden
yli, eikä se ollut oikea suunta.

## Suunnat

1. **Kaksi riviä**: kaikki kuusi nimeä kahdella matalalla rivillä. Vie 30 px,
   tavallisena aamuna kaksi keskustelua kymmenestä. Kapeassa palkissa nimet
   katoavat.
2. **Oma reuna** (suositus): paikat omassa kaistassaan luetteloiden vieressä.
   Nimet näkyvät aina, myös kapeassa palkissa, eikä yhtään riviä katoa.
   Luetteloiden leveys putoaa 356 pikselistä 284:ään.
3. **Omat valinnat**: valitut paikat nimineen, loput *Muut paikat* -painikkeen
   takana. Ei vie rivejä, mutta paikat eivät ole tasavertaisia.

Puhelimen valikko on kaikissa sama, ja luettelot alkavat samasta kohdasta kuin
nyt. *Iso plus* näyttää suunnat yhdessä kierroksen `2026-12-25-ensisilmays-1`
plussan kanssa.

## Agentilta pyytäminen

*Avaa selain näkyviin*: agentti vastaa, ja selain aukeaa viereen, jos ihminen
katsoo yhä keskustelua. Muuten mikään ei aukea, ja vastauksessa on *Näytä*.

## Mitä näkymä olettaa hostilta

Paikat käyttävät nykyisiä tietoja. Suunta 3 tarvitsee tallennetun valinnan.
Pyytäminen tarvitsee agentille yhden komennon (esimerkiksi
`agent browser show`), kortin tiedon keskusteluun ja selaimeen säännön siitä,
milloin kortti aukeaa itsestään.

## Päätettävää

1. Mikä suunta?
2. Jos 2: saako luetteloiden leveys pudota 284 pikseliin?
3. Vaihtuvatko nimi *Oma selain* ja osoittimen kuva kaikkialla?
4. Saako agentti tuoda selaimen näkyviin näillä ehdoilla?
5. Riittääkö muille paikoille kortti, joka ei aukea itsestään?

Suunnasta riippumattomat virheet kierrokselta 1 on kirjattu erikseen:
@phone-browser-behind-drawer, @rail-browser-missing-collapsed ja
@rail-browser-tile-looks-disabled.
