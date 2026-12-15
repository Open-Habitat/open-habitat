# Signal: monta keskustelua kerralla · 15.12.2026

Issue `signal-chat-picker-numbers-no-names`. Riffi valitusta suunnasta
**Rivillä** (`rounds/2026-12-15-signal-nimihaku-snt8gg`). Ennallaan pysyvät
samannimisten ja nimettömien erottava lisärivi, haku, kymmenen viimeisintä,
A–Ö pyynnöstä, valittujen sirut, yksityisyysrivi ja viiveellä tuleva
synkronointi. Tämä kierros lisää tavan valita monta keskustelua kerralla.

Akseli: **kuinka paljon yksi painallus valitsee**.

- **1 · Kaikki listatut**: painike *Valitse kaikki listatut (109)…* avaa
  esikatselun: montako, millä havaitulla aktiivisuudella, montako pelkkää
  numeroa ja samannimistä, ryhmiä ei valita. *Valitse 109* valitsee, *Kumoa*
  palauttaa edellisen valinnan. Pois rastitut näkyvät rivillä *Joukosta
  jätetty pois 2: …*. Synkronoinnin tuomat uudet keskustelut eivät tule
  mukaan; painike kertoo *Joista 3 tuli listaan valinnan jälkeen; niitä ei
  valittu.*
- **2 · Rajaa ja poimi**: rajaus *Kaikki / Viesti 7 pv sisällä / Viesti 30 pv
  sisällä / Aktiivisuus ei tiedossa*, määrät näkyvissä. Jokainen keskustelu
  rastitaan itse; joukkovalintaa ei ole. *Ei tiedossa* sanoo, ettei se
  tarkoita hiljaista.
- **3 · Valitse osumat**: sama rajaus ja haku; kun jompikumpi on päällä,
  *Valitse kaikki N osumaa…* avaa saman esikatselun. Esikatselun joukko
  lukitaan avaushetkellä: jos synkronointi tuo uuden osuman, esikatselu
  sanoo sen eikä valitse sitä.

Sama kaikissa: valittu, joka ei näy nykyisessä haussa tai rajauksessa,
pysyy valittuna ja lasketaan (*3 valittua ei näy tässä rajauksessa*).
Sirurivi näyttää määrän ja kuusi ensimmäistä (*+101 muuta*). Synkronointi ei
lisää eikä poista valintaa. Tallennettu kortti kertoo määrän ja *Uudet
keskustelut eivät tule mukaan itsestään.* Mitään ei anneta ennen Tallennaa.

Suositus: **2 · Rajaa ja poimi**. Data tuntee aktiivisuuden vain niistä
yksityiskeskusteluista, joissa adapteri on nähnyt viestin käynnistymisensä
jälkeen (tässä 29/109). Aikarajaus lyhentää listan juuri siihen, mitä
yleensä etsitään, eikä joukkovalinta tuo siihen paljon: 7 päivän joukko on
kymmenen riviä, jotka ovat jo Viimeisimmät. Agentti voi kirjoittaa jokaiseen
valittuun nimissäsi, joten yksittäinen rasti on oikea hinta. Jos
joukkovalinta halutaan, 3 on rajatumpi kuin 1: se valitsee näkyvän joukon,
ei koko listaa, jonka suurin osa on *ei tiedossa*.

## Mitä näkymä olettaa hostilta

Vain nykyinen sopimus: enintään 128 keskustelua, valinnainen
`last_activity` (adapterin havaitsema suora viesti, ei historiaa; ryhmillä
ei koskaan), `group`. Havaintojakson alku (*1.11. klo 8.12 alkaen*) on
oletus: host ei nyt kerro, milloin adapteri aloitti havainnoinnin, ja
uudelleenkäynnistys nollaa sen. Ilman tätä tietoa rivi sanoo vain *vain
havaitut viestit*. Samannimisten numerot ja nimen lähde kuten
Rivillä-kierroksessa. Valinta tallentuu keskustelujen tunnisteina; mikään
suunta ei tallenna sääntöä (*kaikki*, *7 pv*), joten tulevat keskustelut
eivät saa oikeutta itsestään.

## Aineisto

Keksitty: 115 keskustelua (118 synkronoinnin jälkeen), joista 6 ryhmää;
havaittu aktiivisuus 29:llä, 80 ei tiedossa. Rajatapaukset: Rasmus Rajala
7 pv − 1 min (sisällä), Siru Rajala 7 pv + 1 min (ulkona), Kalle ja Kerttu
Kuukausi samoin 30 päivän rajalla. Kaksi Aino Esimerkkiä, nimettömiä
numeroita, profiilinimi, kaksi myöhemmin nimettävää ja kolme myöhemmin
tulevaa keskustelua. Numerot `+999 •• ••• xxxx` (+999 ei ole maatunnus).

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-15-signal-valinnat-vj2da1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-15-signal-valinnat-vj2da1 --out <kuvahakemisto>
```
