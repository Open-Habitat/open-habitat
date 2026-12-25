# Agentin tarjoamat painikkeet: kierros 1 odottaa valintaa

Kierros: `design-system/prototypes/rounds/2026-12-25-agentin-painikkeet-1/`
(rakennus ja koko perustelu sen `NOTES.md`:ssä).
Akseli: mitä painallus tekee.

## Mihin painike sopii

Kun sama teko toistuu, ihminen itse tietää milloin, ja tuloksen ymmärtää ilman
agenttia: tarkistus omien muutosten jälkeen, esikatselu päälle ja pois, saman
sivun vieminen uudelleen, tämän hetken luvut ja sama teko eri arvolla. Pois
jäivät sivun avaaminen, kirjautuminen, valinta tiedostoista, kumoaminen,
"jatka" ja säännöllinen tarkistus, koska tuotteessa on niille jo keino.

## Suunnat

1. **Viesti** (suositus ensin): painikkeessa lukee koko viesti, ja painallus
   lähettää sen. Ei uutta valtaa. Säästää kirjoittamisen, ei odotusta.
2. **Skripti**: painallus ajaa agentin kirjoittaman skriptin heti ilman
   agenttia. Habitat näyttää, mitä skripti saa tehdä, ja estää muun.
3. **Työkalu**: kortti, jossa on kenttä, valinta ja painikkeet samoille
   skripteille. Kallein, enkä suosittele sitä.

Pienin ensiversio: enintään kolme valmista viestiä agentin uusimmassa
vastauksessa. Suunta 2 vasta, jos samaa painiketta painetaan toistuvasti, ja
silloin aluksi vain lukevana. Jos suunnasta 1 ei ole iloa, koko ominaisuutta ei
kannata rakentaa.

## Mitä näkymä olettaa hostilta

Suunta 1: valmiit viestit vastauksen mukana. Suunnat 2 ja 3: daemon ajaa
skriptin selaimen pyynnöstä, rajaa sen lukemiseen ilman verkkoa ja säilyttää
painikkeen nimen, tiedoston ja rajan. Rajausta ei ole nyt; se on turvapäätös.

## Päätettävää

1. Jatketaanko, ja tehdäänkö suunta 1 ensin?
2. Saako selaimen painallus joskus ajaa komennon ilman agenttia?
3. Jos saa: riittääkö alkuun pelkkä luku, vai tarvitaanko myös julkaisu?
4. Kuuluvatko painikkeet työtilaan vai keskusteluun?
