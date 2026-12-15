# Mistä kiinnitys alkaa?

- **Kansiot** tuo päätöksen Microsoft-yhteyden kansioriville. Sama paikka löytyy myöhemmin poistoa varten, mutta tilannetta katsotaan kansio kerrallaan.
- **Tila** näyttää rastitettujen kansioiden yhteisvaikutuksen kotihakemiston vapaaseen tilaan. Hyödyllinen usealle kansiolle, mutta käyttäjän pitää löytää toiminto tallennustilan kautta. Poisto alkaa poistamalla rasti.
- **Keskustelu** antaa jatkaa juuri noudetusta tiedostosta. Asiayhteys on valmiina, mutta vanha keskustelu on huono pysyvä hallintapaikka.

Kokeile ensin Arkistoa, sitten Syksyä. Kun tiedostot ovat ajan tasalla, simuloi paikallinen muutos ja yritä poistaa kiinnitys. R palauttaa alkutilan.

Oletukset: Microsoft-yhteydellä on kirjoitusoikeus. Palvelin tietää kansioiden koot, kiintiön ja odottavat muutokset. Erikseen noudettu kopio sisältyy jo käytettyyn tilaan eikä korvaa yhtään synkronoitavan kansion tiedostoa. Poisto edellyttää onnistunutta synkronointia ja erillistä vahvistusta. Ristiriitojen ratkaisu ja tilan muuttuminen kesken kopioinnin jäävät avoimiksi. Kokeilu ei yhdistä tiliin eikä muuta tiedostoja.
