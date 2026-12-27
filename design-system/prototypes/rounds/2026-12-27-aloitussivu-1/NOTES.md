# Aloitussivu uudessa keskustelussa

**Kuinka paljon työtilasta näkyy ennen kuin kirjoitan?** Vertaa ensin hetkeä 1 ja sitten hetkeä 5. Kirjoita pari sanaa ja vaihda työtilaa. Työtilan valinta, oletus, pikavalintojen muokkaus ja viestin alun `#` ovat kaikissa samat kuin nyt.

| Suunta | Mitä näen heti | Mitä se maksaa |
| --- | --- | --- |
| 1 Tavoitteet | Valmiit aloitukset, yksi rivillä. Yksi painallus tuo viestin kenttään. | Otsikon pitää riittää valintaan. Kahdeksan riviä on jo pitkä lista. |
| 2 Koko sivu | Työtilan oma esittely ja tavoitepainikkeet. Pitkän esittelyn saa auki kuten työtilan sivulla. | Ensikertalainen saa eniten apua. Tuttu esittely näkyy joka kerta, ja matalassa ikkunassa tavoitteisiin joutuu vierittämään. |
| 3 Rivi | Esittelyn alku ja aloitusten määrä. Paina riviä, niin saat saman sisällön kuin suunnassa 2. | Ensin tarvitaan yksi painallus enemmän. Puhelimessa esittelystä mahtuu näkyviin vain alku. |
| 4 Lähtökohta | Nykyinen uusi keskustelu. | Kirjoittajalla on rauha, mutta aloituksia pitää osata etsiä työtilan omalta sivulta. |

**Suosittelen riviä.** Jos tiedän jo asiani, voin kirjoittaa heti. Jos opettelen yhtä työtilaa, jätän sen esittelyn auki. Valinta ei muuta muiden työtilojen näkymää. Kokeile avaamalla Kylälehti, käymällä Retkissä ja palaamalla. Kierros muistaa tämän saman hetken sisällä.

## Kun alan kirjoittaa

Kaikissa ehdotuksissa sisältö väistyy yhden rivin taakse. Tyhjennys palauttaa entisen näkymän. Ilman aloitussivua ei näy mitään sen tilalla. Viestikenttä ja työtilanapit pysyvät paikoillaan, vaikka esittelyä vierittää. Matalaan ikkunaan ei mahdu kaikkea: pikavalinnoillakin on silloin oma vieritys.

Tyhjään kenttään tulee tavoitteen viesti muokattavaksi, ei lähetystä. Jos kentässä on jo tekstiä, avaa rivi ja paina tavoitetta. Näet lisättävän tekstin. **Lisää loppuun** jättää oman viestin ensin ja väliin tyhjän rivin. **Peru** ei muuta viestiä. Kirjoittaminen tai työtilan vaihto sulkee kysymyksen lisäämättä mitään. Työtilan vaihto ei kirjoita luonnosta uudestaan. `#`-valinnasta poistuu vain valitsin.

## Toteutukseen

- Lue valitun työtilan `.agents/start-page.md` nykyisellä `readStartPage`-luvulla kuten `WorkspaceLanding`. Älä odota lukua ennen kentän näyttämistä. Vaihdossa poista vanha sisältö heti ja hylkää myöhästynyt vastaus. Sivun puuttuminen ei ole virhe. Epäonnistuneen luvun voi tarjota uusittavaksi estämättä kirjoittamista.
- Käytä samaa `WorkspaceIntro`-sisältöä ja samaa luonnosta kuin muualla. Tavoitteen otsikko ja valmisteltu viesti ovat eri tietoja. Oikeassa tuotteessa säilytä myös taidon tarkistus, mahdollinen täyttökohta, nimi, opas, malli ja liitteet. Älä liitä taitokomentoa sellaisenaan kesken tekstiä. Esimerkeissä on tavalliset tekstiviestit. Nykyisen työtilasivun `start: immediate` voi lähettää heti; ehdotan tässä kentässä aina muokkausta ensin, muuttamatta työtilasivua.
- Suunnassa 3 muista nimenomainen avaus tai sulkeminen työtilan tunnisteella käyttäjän omissa näkymäasetuksissa. Kirjoittamisen ajaksi sulkeminen ei ole valinta. Ei uutta työtilaluetteloa tai sivun kopiota.

**Päätettävä:** mikä neljästä avautuu uuteen keskusteluun? Käykö, että tässä paikassa myös heti käynnistyvä tavoite odottaa Lähetä-painallusta ja keskeneräiseen viestiin saa vain lisätä?

## Katselu ja video

Rakenna repojuuresta `node design-system/prototypes/build-round.mjs rounds/2026-12-27-aloitussivu-1`. Avaa `design-system/prototypes/dist/2026-12-27-aloitussivu-1/offline.html`. Valitse suunta yläreunasta tai kentän ulkopuolella numerolla 1–4 tai nuolin. Hetki vaihtuu valikosta tai sen vierestä. ↻ palauttaa hetken alkuun. Teema tulee kehyksestä (`#ah-theme=light` tai `#ah-theme=dark`).

Suoraan esimerkiksi `?v=3&m=5` tai sivulla `await window.startRound.show(3, 5)`. Molemmat numerot alkavat yhdestä. Kutsu palauttaa hetken alkutilan; `window.startRound.names` ja `.moments` antavat nimet. Kuvaa `main[data-m]`. Paina `#reveal` avataksesi rivin, `.goal` tai `.ah-start-goal` valitaksesi tavoitteen. Kenttä on `[data-testid="message-input"]`.

1. Kylälehti, kolme tavoitetta.
2. Retket napista vaihdettuna. Vaihda takaisin painamalla Kumoa tai Kylälehti.
3. `#ret` kirjoitettu. Paina Enter tai ehdotusta, niin Retket tulee tilalle.
4. Vihko ilman aloitussivua.
5. Kesäteatteri, pitkä esittely ja kahdeksan tavoitetta. Vieritä `.preview`.
6. Oma teksti ja ensimmäinen tavoite jo painettuna (`#append`, `#cancel`). Lähtökohdassa vain oma teksti.
7. Ensikäynti: vain yksi työtila, ei vaihtonappeja.
8. Matala ikkuna (470 px).
9. 900 px:n keskustelu, kapeassa katseluikkunassa pienennettynä.
10. Puhelin ja toimiva esimerkkinäppäimistö. Oikean puhelimen kuvasuhteeseen käytä 390 × 844 px:n selainikkunaa.

Kierros näyttää keskustelualueen, ei sivupalkkia. Työtilat, sanelu ja lähetyksen jälkeinen esikatselu ovat paikallisia esimerkkejä. Ei agenttia, tiedoston siirtoa, päätettä, muokkainta tai siirtymistä muille sivuille.
