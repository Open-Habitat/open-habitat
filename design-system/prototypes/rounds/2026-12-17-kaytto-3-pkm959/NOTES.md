# Asetukset › Käyttö (kierros 3)

Jatkaa kierroksia `2026-12-16-kiintio-9q0a3y` ja `2026-12-16-kiintio-2-6h4aa4`.
Jarin suunta: tilivalikossa on Asetusten ja Palvelimen ylläpidon rinnalla
kohta **Käyttö**, ja se vie asetusten Käyttö-sivulle. Tämä kierros
suunnittelee sen sivun.

Akseli: **minkä kysymyksen ympärille sivu järjestyy**. Kehys, tilivalikko,
asetusten luettelo (Käyttö heti Tekoälyn alla), ensisilmäyksen laatikko,
"Miten luvut haetaan" ja keskustelun vihje ovat kaikissa samat.

| Suunta | Järjestys | Mitä se vastaa | Hinta |
| --- | --- | --- | --- |
| 1 Tilaukset | Kortti per tilaus ja API-avain, kuten Tekoäly-sivulla: jaksot palkkeina, lisäkäyttö/krediitit, "Ei tiedetä", lähde ja hakuaika. | Paljonko kustakin on käytetty ja mistä luku tulee. | Kysymys "millä mallilla voin aloittaa" jää lukijan pääteltäväksi. |
| 2 Mallit | Rivi per malli ryhmissä Voit aloittaa / Lähellä rajaa / Odottaa / Ei tietoa / Maksetaan käytöstä; lause "Fablen viikkokiintiöstä käytetty 30 %". Rivi aukeaa mallin kaikkiin rajoihin. | Millä mallilla voin aloittaa nyt. | Rivit vaihtavat ryhmää tilan mukaan; sama tilaus näkyy useamman mallin kohdalla. |
| 3 Tahti | Kortti per tilaus, jokaisessa jaksossa käyttö ja pystyviiva siitä, paljonko jaksosta on kulunut, sekä "Tällä tahdilla täyttyy su 20.12."; alla aikajana "Seuraavaksi aukeaa". Avaimet ja Google lyhyesti lopussa. | Riittääkö jakson loppuun, ja milloin tulee lisää. | Tahti on suora viiva eikä tiedä työrytmistä; luku pitää selittää. |

Yhteistä:

- Tilivalikko on tuotannon `Menu` ja `AccountIdentity`; Käyttö-kohta on
  Asetusten ja Palvelimen ylläpidon välissä. Kuvake on kierroksen oma mittari.
- Ainoa vihje sivun ulkopuolella: kentän yllä yksi rivi vain, kun valitun
  mallin raja on lähellä, täynnä tai lisäkäytön varassa, ja siinä linkki
  "Käyttö ›". Rajailmoituksen (`ServiceFailureRow`) toiminto on "Näytä
  käyttö". Mallivalitsimeen ei lisätty mitään.
- Vanha tieto pitää luvun, kellomerkin ja Päivitä-linkin. Tuntematon ei
  koskaan näytä nollaa.
- API-avaimet: OpenRouterin oma luku ja raja (`/api/v1/key`); Anthropic-
  avaimelle vain Habitatin omista keskusteluista laskettu summa, ja sivu
  sanoo, ettei se ole Anthropicin luku eikä kata muuta käyttöä.

Yläpalkki: Näkymä (Käyttö, Keskustelu), Liitetty (kaikki, vain Claude) ja
tilanne (Tavallinen, Fable lähes täynnä, Claude täynnä, Lisäkäyttö kantaa,
Vanha tieto). Luvut, ajat ja summat ovat keksittyjä; "nyt" on to 17.12.
klo 12.00.

## Rakentaminen

Hakemistossa `design-system/prototypes`:

```sh
node build-round.mjs rounds/2026-12-17-kaytto-3-pkm959
node check-round.mjs rounds/2026-12-17-kaytto-3-pkm959 --out <oma-hakemisto>
```

Korkea kontrasti: `?theme=contrast`.
