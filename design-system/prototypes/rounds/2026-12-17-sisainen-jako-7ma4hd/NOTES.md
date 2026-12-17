# Jakaminen palvelimen sisällä

Näkymän tai tiedostojen jakaminen nimetyille ihmisille tai kaikille saman
palvelimen käyttäjille, vain luettavana ja samana jäädytettynä kopiona kuin
julkaistaessa. Malli ja Jarin päätökset ovat
`issues/share-within-server/design.md`:ssä.

Akseli on se, **missä jako tehdään ja missä se vastaanotetaan**. Ihmiset,
jäädytetty kopio ja ylläpitäjän lista ovat kaikissa suunnissa samat.
Yläpalkin vaiheet 1–4 käyvät koko polun läpi samalla tilalla: omistaja
(Aino Lehto) jakaa, vastaanottaja (Matti Korhonen) avaa, omistaja katsoo
kuka näkee ja perii, ylläpitäjä (Leena Mäkinen) näkee listan ja asetuksen.
Vaiheen 1 jako näkyy vaiheissa 2–4; jos vaihe ohitetaan, näytetään
valmiiksi tehty jako. Teemat vaihtuvat yläpalkista, suunta valitsimesta.

| Suunta | Omistaja jakaa | Vastaanottaja löytää | Vastaus | Hinta |
| --- | --- | --- | --- | --- |
| 1 Taso | Kortin lukko on tasovalinta: Vain sinä / Valitut henkilöt / Kaikki palvelimella / Julkinen linkki. Valitut henkilöt avaa Kutsu-listan. | Tuotokset › Jaettu sinulle, laskuri sivupalkissa. Peruttu jako jää hiljaiseksi riviksi. | Hyväksyn tai Pyydän muutoksia, valinnainen kommentti, sidottu versioon. Omistaja näkee sen tasovalinnassa ja ilmoituksena keskustelussa. | Pienin uusi pinta; vastauksen paikka on vaatimaton. |
| 2 Lähetys | Lähetä… -ikkuna: vastaanottajat, saate, Pyydä hyväksyntää. | Oma Saapuneet-lista sivupalkissa, saate edellä. | Sama vastaus, pyynnöstä; omistaja näkee tapahtumalokin. | Toinen saapuneiden lista keskustelujen rinnalle ja saate uutena viestilajina. |
| 3 Kirjanpito | Tuotokset-sivun yksityiskohdassa Kuka näkee -valinta ja henkilöt. | Tuotokset › Jaettu sinulle, jakajittain ryhmiteltynä. | Ei vastausta: vain luku. | Selkein "kenellä on mitä", mutta jakaminen on sivun päässä kohteesta. |

Ylläpitäjän näkymä on kaikissa sama (Kirjanpidossa jakajittain):
asetus Pois / Valituille henkilöille / Myös kaikille palvelimella, julkisten
linkkien tila ja jaot ilman sisältöä, Lopeta jako.

## Mitä näkymä olettaa hostilta

- Gateway pitää jaon henkilölistan ja vastaukset osoitteen rinnalla ja
  tarkistaa luvan jokaisella sisältöpyynnöllä; omistajan daemon antaa
  edelleen vain tavut. Tämä on ADR 0032:n muutos (päätös 1 design.md:ssä).
- Henkilölista luetaan tilitasolla, ei keskustelukohtaisesti kuten Kutsu
  nyt tekee.
- "Avasi 10.58" vaatii, että gateway kirjaa ensimmäisen avauksen per
  henkilö.
- Agentti ei jaa, päivitä eikä peru jakoa; kaikki on selaimen tekoja.
