# Opasta vaihe kerrallaan · 1

Kokeile ensin jakamista. Avaa lukosta **Valitut henkilöt**, valitse **Meeri Mallikas** ja pysähdy ennen **Jaa**-painiketta. Tähän asti olet muuttanut vain omaa näkymääsi. Vasta viimeinen painallus näyttää tiedoston myös toiselle. Siksi kaikissa kolmessa lukee juuri siinä, kuka näkee mitä. Vaihda valintaa ja katso, miten nimet muuttuvat. Sivulla ei jaeta oikeasti mitään.

## Missä ohje jatkuu ja kuka pitää siitä kiinni?

| Suunta | Mitä ihminen saa | Mitä se maksaa |
| --- | --- | --- |
| 1 Kohdassa | Yksi toimintaohje ja sen numero siellä, missä sitä tarvitaan. Selain siirtää ohjetta heti. | Seuraavaa vaihetta ei voi ennakoida. Kun laatikko on poissa, kysymyksestä ei näe, miten asia tehtiin. |
| 2 Vastauksessa | Vastaus kertoo koko reitin. Selain merkitsee tehdyt vaiheet ja korostaa nykyisen. Aiemman tai tulevan rivin painallus näyttää sen ohjeen tekemättä mitään. **Lopeta osoitus** jättää listan käyttöön. | Lukemista on enemmän. Puhelimessa osa vastauksesta jää vierityksen taakse. |
| 3 Mukana | Agentti vastaa sen mukaan, mitä juuri tapahtui. Avaa vaikka tiedoston esikatselu lukon sijaan tai kysy viestissä ”mitä tämä tarkoittaa?”. Seuraavaa vastausta odotellessa saa toimia itse. | Jokaisessa välissä odotetaan mallia. Tässä 2,6 s kerrallaan, ei mitattu palveluaika. Jaossa 7,8 s, liitteessä 5,2 s ja mallissa 2,6 s ensimmäisen ohjeen jälkeen, jos odottaa jokaisen vastauksen. |

**Suosittelen Vastauksessa.** Viikon päästä saman työn voi tehdä edellisestä vastauksesta avaamatta osoitusta. Ja jo ennen ensimmäistä painallusta näkee, että vastaanottajan valinta ja jakaminen ovat eri asioita. Vaiheiden välillä ei tarvitse odottaa. Puhelimessa pitäisin viimeisen painalluksen seurauksen aina myös painikkeen vieressä.

Ratkaistavaksi: jääkö ohje vastaukseen vai riittääkö pelkkä osoitus? Riittääkö aluksi selaimen tuntema rajattu tehtäväjoukko vai tarvitaanko mallin vastausta joka välissä? Jälkimmäinen muuttaisi myös sitä, mitä agentille saa kertoa. Ehdotan aluksi rajattuja tehtäviä ja uutta mallivastausta vain ihmisen kysyessä.

## Kun työ keskeytyy

- Kokeile yläreunan tilannevalitsinta. Se asettaa esimerkkitilanteen, ei suorita vaiheita. Viiden minuutin tauko ei sulje ohjetta. Keskustelun tai sivun vaihto ja uudelleenlataus jättävät osoituksen pois, kunnes ihminen jatkaa sitä. Viikon päästä tarjolla on myös lyhyt ohje ilman laatikkoa.
- Eri reitti samaan tulokseen kelpaa. Avaa tiedosto ja jaa esikatselusta. Suljettu valikko palauttaa osoituksen avaajaan. Kun kohde vierii pois, **Näytä kohta** tuo sen takaisin käyttäjän pyynnöstä. Jos toimintoa ei ole, vastaukseen jää syy ja vaihtoehto, ei osoitusta. Valmista ei tarjota tehtäväksi uudestaan.
- Kirjoittaminen ei lopeta ohjetta. Uusi erillinen viesti keskeyttää sen, tarkentava kysymys ei. Kun liite on mukana, lähetys on itse tehtävä. Tiedostovalinnan aikana sivulla ei ole osoitusta. Kokeile myös peruuttamista. Laitteen valitsin on tässä merkitty esimerkki, jossa on yksi tiedosto. Oikeaa tiedostoa ei pyydetä.
- **Lopeta opastus**, rastipainike, **Sulje** tai Esc lopettaa heti, myös kesken odotuksen. Sulkeminen ei kumoa valintoja. Laitteen ikkunassa Esc peruu tiedostovalinnan. Kierroksen nimivalinta on osa sivua, ei erillinen ikkuna.

## Näppäimistö ja ruudunlukija

Osoitus ei siirrä kohdistusta. `role=status` ilmoittaa vaiheen numeron ja määrän (paitsi Mukana), nimen, toimintaohjeen ja Escin. Odotuksesta, keskeytyksestä ja tuloksesta tulee oma ilmoitus. `aria-details` yhdistää osoitetun kohdan tuotannon huomautukseen. Vastauksen nykyisellä rivillä on `aria-current=step`.

| Oma teko | Kohdistus ja seuraava ilmoitus |
| --- | --- |
| Avaa lukko | Valitut henkilöt. Valitse se nähdäksesi nimet. |
| Avaa nimiluettelo | Haku. Valitse Meeri Mallikas. Kirjoita Meeri, sarkain ruutuun, välilyönti valitsee. |
| Valitse nimi | Kohdistus pysyy ruudussa. Jaa näyttää nimetyn tiedoston nimetylle henkilölle. Sarkaimella pääsee myös Peruuta-painikkeeseen. |
| Vahvista jako | Viestikenttä. Vahvistettu tulos ja nimet. |
| Avaa liitevalinta | Laitteen ikkuna ottaa kohdistuksen. Palatessa viestikenttä: kirjoita kysymys. Peruminen palauttaa liitepainikkeen. |
| Kirjoita ja lähetä | Kohdistus säilyy kentässä kirjoittaessa. Lähetyksen seuraus, sitten kuittaus. Enter käy nuolen sijaan. |
| Avaa mallivalinta | Nykyinen malli. Valitse Sonnet 4.6. Sarkain ja Enter vaihtavat mallin, kohdistus palaa mallin nimeen. |

## Mitä toteutus tarvitsisi

ADR 0056 antaa omistajan aloittamalle vuorolle yhden tarjouksen ja enintään yhdelle aktiiviselle välilehdelle oikeuden näyttää sen. Kiinnitetty pitää selityksen paikallaan. Tuotannon `PinnedNote` antaa Noston, laskurin paikan, sulkemisen ja tiedon kohteen katoamisesta. Ne eivät vielä tiedä, mitä käyttäjä haluaa tehdä tai onnistuiko se.

1. Tarjouksen sisältö olisi tuotteen tunnistama tehtävä ja sen kohde, ei agentin kirjoittama sarja painalluksia. `attach-file` ja `model-picker` ovat jo nimettävissä. Lisäksi tarvitaan tietyn tuotoksen jakopainike (myös esikatselussa), Valitut henkilöt, haku, henkilörivi, Jaa, viestikenttä ja Lähetä sekä tietyn mallin valinta. Näkyvä nimi ei yksilöi ihmistä. Epäselvässä tilanteessa ihminen valitsee itse. Piilossa olevan painikkeen sijaan osoitetaan avauskohtaa. Agentti ei avaa valikkoa tai sivupalkkia.
2. Selain tuntee auki olevan valikon, valinnan ja luonnoksen. Se tunnistaa saman tuloksen myös toista reittiä ja tarkistaa tilanteen uudestaan palatessa. Tiedoston valinta ei ole latauksen onnistuminen. Vasta palvelimen vahvistama jako, vastaanotettu viesti liitteineen tai vaihtunut malli päättää tehtävän. Virheessä näytetään syy, ei valmista. Viimeistä painallusta ei koskaan toisteta.
3. Suunnissa 1 ja 2 välivaiheista ei tarvitse lähettää agentille mitään. Kuittaus voi olla selaimen näyttämä tulos. Kolmas tarvitsisi erikseen sovitun luvan ja jatkotavan: esimerkiksi tieto *valinta auki*, *toinen reitti* tai *kohde puuttuu* sidottuna tähän tarjoukseen. Ei nimilistaa, luonnosta, tiedostoa tai kuvaa näytöstä. Nykyinen ADR ei anna painallukselle oikeutta aloittaa uutta vuoroa. Myöhäinen vastaus ei saa herättää suljettua opastusta.

## Mitä sivu esittää

Tuotannosta tulevat viestit, `OfferCard`, `OfferActions`, `ControlButton`, `PersonAvatar`, `ModelChip`, `Composer` liitteineen, `Surface` ja `PinnedNote` sijoituslaskentoineen. Jakamisen tasot ja mallivalinnat on koottu näistä sivun sisään, jotta valinta ei lukitse muuta keskustelua. Ne eivät ole tuotannon modaalisia valikoita. Lukko on esillä myös ilman hiirtä. Puhelimella valinta on keskustelussa, ei laatikon alle jäävässä sivupalkissa. Kun tekstille ei ole tilaa painikkeen vieressä, kehys jää kohtaan ja teksti nousee erilleen, etenkin kirjoitusalueen yläpuolelle.

Sisältö, palvelimen tulokset, keskeytykset, ajan kuluminen ja kolmannen suunnan vastaukset ovat esimerkkejä. Sivulla ei ole mallia, pysyvää muistia, oikeaa tiedoston siirtoa tai verkkoa. Uudelleenlataus ja viikon päästä palaaminen valitaan tilanteina. Tilannevalitsimen esimerkit on helpoin verrata jakamisessa.

## Videota varten

`window.guide.show({v:2, task:'share', step:4})` näyttää viimeisen painalluksen edeltävän tilanteen. Odota valitsimen vaihdon jälkeen kaksi `requestAnimationFrame`-kierrosta ja liikkeen loppuun 250 ms. `v` on 1–3. Tehtävä ja tilanne palautuvat kutsussa alkuun, ellei niitä anna. `window.guide.tasks` ja `window.guide.moments` antavat valitsinten tekstit. Myös `?v=2&task=share&step=4` toimii erillisessä tiedostossa. Näkymäkehyksessä käytä kutsua.

- `share`: 1 lukko, 2 Valitut henkilöt, 3 Meeri, 4 Jaa, 5 valmis. Painallukset `[data-go=share]`, `named`, `meeri`, `save` samalla attribuutilla.
- `file`: 1 liitä, `dialog:true` laitteen valitsin, 2 kirjoita, 3 lähetä, 4 valmis. `[data-testid=attach-file]`, `[data-go=sample]`, `textarea`, `[data-testid=send]`.
- `model`: 1 nykyinen malli, 2 valinta, 3 valmis. `[data-go=model]`, `[data-go=sonnet]`.
- `at`: `start`, `wrong`, `route`, `done`, `pause`, `away`, `reload`, `scroll`, `closed`, `page`, `unavailable`, `message`, `why`, `exit`, `week`. Anna tilanne ilman `step`-arvoa. Esimerkiksi `guide.show({v:3,at:'why',wait:true})`. `wait:true` näyttää myös odotuksen. `main[data-wait=true]` kertoo, että vastaus on kesken.

`design-system/prototypes/`-hakemistossa, kun web-riippuvuudet ja Playwrightin Chromium on asennettu:

```sh
r=2026-12-28-opasta-1
node build-round.mjs rounds/$r
node check-round.mjs rounds/$r --out "$TMPDIR/picker"
for mode in play shots cases; do
  node rounds/$r/check-view.mjs dist/$r/offline.html "$TMPDIR/$mode" "$mode"
done
```

`play` tekee tehtävät loppuun, `shots` avaa vaiheet suoraan ja tallentaa kuvat, `cases` käy läpi poikkeukset sekä kokeilee näppäimistöä, sivukysymystä ja keskeytystä. Skripti avaa sivun Habitatin sisältörajauksilla, mittaa laatikot ja tarkistaa, että painike on osuttavissa. Se tarkistaa ilmoitustekstiä, ei ruudunlukijan ääntä.
