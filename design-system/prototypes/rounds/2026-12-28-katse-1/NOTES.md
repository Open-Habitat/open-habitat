# Mihin katsoa?

Katso ensin viestikenttää, älä vasenta yläkulmaa. Kun vastaus tulee, mitä silmä seuraa? Kokeile samaa vielä koko näytöllä ja vaihda sitten kohteeksi Liite. **Mallista liitteeseen** jatkuu, kun painat mallin nimeä ja valitset toisen mallin.

**Suosittelen Jälkeä** agentin näyttämiin kohtiin ja opastuksen vaihtuviin vaiheisiin. Alun voi missata lukiessaan. Viiva näyttää vielä hetken, mistä mihin katse siirretään, ja renkaan ehtii nähdä myöhemmin. Ohje on heti luettavissa. Tavallista osoittimella avattua selitystä ei tarvitse etsiä, joten siihen en lisäisi mitään.

- **Matka**. Vastausriviltä lähtevä laatikko kasvaa matkalla Noston kokoiseksi. Alle 300 pikselin matka vie 230 ms, pidempi 340 ms + 0,44 ms/pikseli, enintään sekunnin. Kymmenennellä kerralla liikkuva teksti kulkee yhä sen yli, mitä olit lukemassa. Ohjetta on vaikea lukea ennen pysähdystä.
- **Rajaus**. Näkymä himmenee ja neljä reunaa sulkeutuu painikkeen ympärille 690 millisekunnissa. Lähellä rajaus alkaa vain 55 pikselin päästä ja kestää 260 ms. Tämän huomaa vaikka lukisi muuta kohtaa. Jo muutaman vaiheen jälkeen koko näkymän toistuva tummuminen häiritsee ja voi näyttää siltä, ettei muualla saisi painaa.
- **Jälki**. Piste vetää viivan samassa ajassa kuin Matka. Viiva häviää 200 ms:ssa. Rengas leviää kolmesti 1,1 sekunnin välein, viimeinen sammuu 3,05 s saapumisesta. Lähellä riittää yksi 850 ms:n rengas. Kun osoitin tulee lähelle painiketta tai ohjeeseen, kutsu loppuu heti. Katsetta ei mitata. Jos lukee liikuttamatta hiirtä, viimeiset renkaat voivat kymmenennellä kerralla tuntua turhilta.

Painike toimii alusta asti. Mikään suunta ei siirrä kohdistusta. Näppäin, painallus, kirjoitus, kosketus, rulla tai ikkunan koon muutos lopettaa liikkeen suoraan valmiiseen Nostoon eikä kuluta tapahtumaa. Esc sulkee ohjeen. Vierityksessä Nosto seuraa painiketta niin kauan kuin se näkyy. Vaiheen vaihtuessa lähtö on edellinen valinta, ei keskustelun loppu.

## Kun liikettä ei näe

Vastauksessa pysyvät sama vihreä pinta, nuoli ja nimi paikkoineen: ”Selain on ylhäällä vasemmalla.” Järjestelmän vähennetty liike tai **Ei liikettä** antaa tämän ja valmiin Noston ilman lentoa, himmennystä tai sykettä. Selain laskee suunnan näkyvän painikkeen keskikohdasta; liitteen ja lukon tunnistaa parhaiten viestikentästä ja tiedoston nimestä. Suunta päivitetään ikkunan muuttuessa ja vieritettäessä. Piiloon vieritettyyn lukkoon ei jää nuolta. Sijainti ei ole agentin sanelemaa eikä keskusteluhistoriaan tallennettavaa tekstiä.

Ruudunlukijalle yksi `role=status`-ilmoitus: ”Selain on ylhäällä vasemmalla. Avaa selain keskustelun rinnalle. Esc sulkee ohjeen.” Vaiheessa ensin vaiheen numero. Painikkeella on Noston `aria-details`. Viiva ja nuoli eivät puhu. Ilmoitus on tarkistettavissa DOMista; oikealla ruudunlukijalla kuuntelu ja ensikertalaisen havainto jäävät kokeiltaviksi.

## Yhden toteuttajan rajaus

Kytke valittu liike selaimessa agentin näyttöpyyntöön. Välitä näkyvän vastauksen tai edellisen painalluksen suorakulmio ja kohde Noston sijoituksen yhteyteen. Jos lähtö ei näy tai ihminen jo kirjoittaa, näytä valmis Nosto. Korvaa vain tämän avauksen `enter`, älä käynnistä liikettä uudelleen sijoitustiedon päivittyessä. Pidä koristeet irti asettelusta ja osumatestistä; peru animaatiot myös kohteen vaihtuessa tai kadotessa. Johda vastausrivin paikallinen vihje ja yksi ilmoitus samasta tiedosta molemmilla kielillä. Testaa erityisesti ensimmäinen painallus, kirjoittamisen jatkuminen ja kadonnut kohde. Ei uutta host-tietoa tai opastuksen tilakonetta. Vaiheiden toteutus voi myöhemmin käyttää samaa kutsua.

## Avaaminen ja tarkistus

`1` Matka, `2` Rajaus, `3` Jälki, nuolet vaihtavat ja `R` toistaa. Kehyksen sisällä esimerkiksi `window.eye.show({v:3, place:'browser', at:'play', slow:true})`. Sama tiedostoa avattaessa `?v=3&place=browser&at=play&slow`.

- `place`: `browser` selain, `model` malli, `attach-file` liite, `share` lukko, `drawer` valikkopainike, `steps` kaksivaiheinen tehtävä.
- `at`: `play` alusta, `question` kenttä, `reply` vastaus ilman näkyvää Nostoa, `start` liikkeelle heti, `middle` pysäytys puolimatkaan, `end` valmis, `next` tehtävän toinen vaihe. `slow:true` puolittaa liikenopeuden, `still:true` poistaa liikkeen. Teeman saa myös parametrilla `theme=dark` tai `theme=light`.

Aja `design-system/prototypes`-hakemistossa, `OUT` on oma tyhjä kuvahakemisto:

```sh
r=2026-12-28-katse-1
node build-round.mjs rounds/$r
node check-round.mjs rounds/$r --out "$OUT/shared"
for mode in all frames perf; do
  node rounds/$r/check-view.mjs dist/$r/offline.html "$OUT/$mode" "$mode"
done
```

Kierros lainaa Opasta-kierroksen näyttämöä, ohjetta ja painikkeita. Tiedostot, mallinvaihto ja selain ovat paikallisia esimerkkejä. Tarkistus ajaa Habitatin hiekkalaatikossa ja sisältöpolitiikalla molemmat teemat; `frames` pysäyttää selainpainikkeen liikkeet 50 ms:n välein ja `perf` mittaa piirtoaikojen välit sekä kuuden elementin sijainnit nelinkertaisella CPU-hidastuksella. Yli 25 ms:n välit näkyvät `missed`-listassa. Mittaus kertoo Chromiumin `requestAnimationFrame`-tahdista, ei fyysisen näytön päivityksestä.
