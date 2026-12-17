# Käyttö 6 · Tahti Kohdassa-renkaissa

Jatkaa kierrosta `2026-12-17-kaytto-5-typss0`, josta Jari valitsi
**Kohdassa**: tiukimman jakson renkaat tilivalikon Käyttö-kohdan sisältönä,
koko kohta yksi painallus Käyttö-sivulle. Kohdassa pysyy ennallaan; lisäys on
**tahti**: paljonko käyttö on edellä tai jäljessä tasaista kulutusta, jossa
jakson kulunut aika ja käytetty osuus kulkisivat yhtä matkaa (kierroksen 3
Tahti-suunta).

Akseli: **miten tahti näkyy renkaassa, sen hover-kortissa ja Käyttö-sivun
kortissa**.

| Suunta | Renkaassa (24 px) | Kohdan toinen rivi | Hover-kortti ja sivun kortti | Hinta |
| --- | --- | --- | --- | --- |
| 1 Merkki | Poikittainen viiva renkaan yli kohdassa, jossa käytön kuuluisi olla (jakson kulunut aika). Kaari viivan yli = tahtia edellä; reilusti edellä kaari on oranssi. | Vain kun jokin vaatii huomiota, nyt myös "Claude: tällä tahdilla täynnä huomenna n. 13.40". | Palkissa sama viiva; rivillä "aikaa kulunut 46 %", ja edellä olevalle lause "Tällä tahdilla täynnä …, 3 päivää ennen uusiutumista." | Viiva on pieni, ja sen asento kellotaulussa pitää tulkita; alussa ja lopussa se osuu kaaren päähän. |
| 2 Aikakaari | Ohut tumma ulkokaari on kulunut aika (kuin sekuntiviisari), sisempi kaari käyttö. Kumpi kaari on pidempi, kertoo tahdin. | Kuten Merkki. | Kaksi palkkia päällekkäin: käyttö ja ohut ajan palkki; teksti kuten Merkki. | Kaksi kaarta ja logo 24 pikselissä; pieni ero kaarien päissä ei erotu. |
| 3 Sanoin | Rengas ennallaan; alla etumerkillinen luku: "+29", "−42", "±0", täynnä aukeamisaika, juuri alkanut "uusi". | Aina lause: eniten edellä oleva ("Claude 12 pistettä edellä tahdista"), huomio kuten muissa, tai "Kaikki tahdissa tai jäljessä". | Rivillä merkki "+27" ja lause "27 pistettä edellä: tällä tahdilla täynnä tänään noin klo 12.40, 2 tuntia ennen uusiutumista." | Kohta kasvaa rivin verran, ja luku vaatii tietää, mitä "pistettä edellä" tarkoittaa. |

Yhteistä kaikille:

- Tahti on suora viiva jakson alusta: `ero = käytetty % − kulunut %`.
  Jäljessä yli 10 pistettä = "reilusti jäljessä", −10…+5 = "tahdissa",
  +5…+15 = "edellä", yli 15 = "reilusti edellä" (oranssi, nousee kohdan
  huomioriville). Kun jaksosta on kulunut alle 10 %, tahtia ei arvioida ("jakso
  alkoi juuri"), koska yksi alun purske näyttäisi loppumiselta. Täysi jakso
  näyttää aukeamisajan, ei tahtia. Ennuste sanotaan aina "tällä tahdilla" ja
  aika "noin", koska se ei ennusta yhtään tehtävää.
- **Mitä jaksoa rengas seuraa** on yläpalkin valinta "Tahti seuraa":
  *Kiireisintä* (oletus): täysi jakso, muuten se, joka on eniten tahtiaan
  edellä (tasatilanteessa viikko); *Viikkoa*: aina tiukin pitkä jakso, ja
  5 tunnin jakso tulee renkaaseen vain täynnä. Kortissa seurattu jakso on
  merkitty "renkaassa". Tilanne "5 h kiirehtii, viikko ei" näyttää eron.
- Rengashover (vain hiiri) avaa kortin valikon viereen: kaikki jaksot
  tahteineen. Kohdan nimi sisältää samat tiedot ruudunlukijalle, ja
  puhelimessa ne ovat sivulla, koska kosketuksella ei ole hoveria.
- Tuntematon (Google AI Ultra) ja kirjautunut ulos: katkoviivarengas, ei
  tahtia. Vanha tieto: tahti lasketaan vanhasta luvusta, ja se sanotaan.

Yläpalkki: Näkymä, Sivupalkki, Nimessä (kierroksen 5 mukaan), Tahti seuraa,
Tilanne (Reilusti jäljessä, Tahdissa, Edellä, Reilusti edellä, Täynnä, 5 h
kiirehtii viikko ei, Vanha tieto, Kirjautunut ulos). Luvut ovat keksittyjä;
"nyt" on to 17.12. klo 12.00, viikko alkoi ma 14.12. klo 7 (kulunut 46 %).

Tuotantoon tarvittava muutos kuten kierroksella 5: `Menu`-kohdan
`description` levenee elementiksi. Hover-kortti on portaalissa kohdan
ulkopuolella, koska valikkokohdan sisällä ei voi olla toista interaktiivista
elementtiä.

## Rakentaminen

Hakemistossa `design-system/prototypes`:

```sh
node build-round.mjs rounds/2026-12-17-kaytto-6-p7ahx2
node check-round.mjs rounds/2026-12-17-kaytto-6-p7ahx2 --out <oma-hakemisto>
```

Korkea kontrasti: `?theme=contrast`.
