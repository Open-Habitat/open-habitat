# Agentin tarjoamat painikkeet: kierros 2 odottaa valintaa

Kierros: `design-system/prototypes/rounds/2026-12-26-agentin-painikkeet-2/`
(rakennus ja koko perustelu sen `NOTES.md`:ssä).
Akseli: mitä skriptin tulos tekee agentin silmukalle.

## Ylläpitäjän palaute kierroksesta 1 (26.12.2026)

Skripti (suunta 2) kiinnosti, mutta kysymys oli, milloin se ajetaan, miten se
liittyy agentin silmukkaan ja mistä agentti saa siitä tiedon. Hän kallistuu
skriptiin. Rakentamisesta hän ei ole päättänyt.

## Vastaus

Skripti ajetaan heti, kun ihminen painaa, eikä agentin silmukka huomaa sitä.
Yksinkertaisin painike on sama kuin kenttään kirjoitettu `!komento`, joka toimii
jo: tulos jää historiaan, ja agentti lukee sen seuraavan viestin mukana. Kierros 1
piti tätä virheellisesti uutena valtana. Uutta ovat tarjous, sen elinikä ja
mahdollinen raja.

## Suunnat

1. **Jää** (suositus): tulos odottaa keskustelussa, kunnes ihminen kirjoittaa.
   Mitään ei käynnisty eikä kulu.
2. **Herättää**: epäonnistunut komento aloittaa agentin vuoron heti, onnistunut
   vain merkitään. Painike sanoo tämän ennen painallusta.
3. **Odottaa**: agentti pysähtyy kesken työn, ja tulos jatkaa samaa työtä.
   Muu työ seisoo sen ajan.

Pienin ensiversio: suunta 1, koko komento näkyvissä, enintään kolme tarjousta
keskustelussa, ei hiekkalaatikkoa eikä lupausta rajoista.

## Mitä näkymä olettaa hostilta

Suunta 1: tarjous keskustelun historiassa ja nykyinen `!`-ajo. Suunta 2: lisäksi
sääntö, vuoron aloitus tuloksesta ja jono. Suunta 3: työkalu, joka pitää vuoron
auki painallukseen asti.

## Päätettävää

1. Tehdäänkö suunnan 1 ensiversio, vai jätetäänkö idea tähän?
2. Riittääkö koko komennon näyttäminen ilman hiekkalaatikkoa? (Suositus: kyllä.)
3. Saako painallus joskus aloittaa agentin vuoron? (Suositus: vasta, kun
   ensiversiota on käytetty.)
4. Kuuluuko painike keskusteluun? (Suositus: kyllä.)
