# Missä uusi repo tulee vastaan?

Issue `terminal-clone-looks-missing`. Ihminen kloonasi repon Habitatin päätteessä, ei löytänyt sitä sivupalkista ja luuli kloonauksen epäonnistuneen.

Paina **Kloonaa**. Pääte kloonaa seuraavan repon, ja näet, missä se tulee vastaan. Päätteeseen voi myös kirjoittaa oman `git clone` -komennon. Mikään ei käytä verkkoa.

1. **Keskustelu.** Uusi repo on omalla rivillään työtilanappien alla, kun aloitat keskustelua.
2. **Pääte.** Kun kloonaus valmistuu, päätteen yläreunaan tulee rivi, josta keskustelu alkaa.
3. **Sivupalkki.** Uusi repo on sivupalkissa, kunnes sen ensimmäinen keskustelu alkaa.

**Suosittelen Sivupalkkia.** Repoa etsittiin sieltä, ja vain tämä suunta vastaa siellä. Se näkyy päätteen vieressä heti ja on paikallaan vielä huomenna. Kun keskustelu alkaa, rivi vaihtuu keskusteluksi, joten ihminen näkee samalla, mitä sivupalkki näyttää. Hinta on, että sivupalkissa on hetken jotain muuta kuin keskusteluja. Jos sitä ei haluta, valitse Keskustelu.

## Mitä tuote tekee nyt

**Nykyinen** näyttää tämän. Tieto on luettu koodista, ei ajetusta palvelimesta.

- Uusi keskustelu tarjoaa viittä työtilaa. Jos työtiloja on enintään viisi eikä omaa listaa ole, kloonattu repo on niiden joukossa ilman merkkiä. Muuten se on kohdan *Muut* takana. Nykyinen tuote ei siis vastaa kysymykseen.
- Palvelin ei seuraa `~/src`-hakemistoa. Avoin sivu saa tietää uudesta reposta vasta, kun jokin muu muutos, kuten agentin vastaus, päivittää sen. Hiljaisella sivulla repo voi puuttua myös Työtilat-sivulta ja uudesta keskustelusta. **Tämä on korjattava kaikissa suunnissa ensin.**
- Päätepaneeli on vain avatussa keskustelussa. Ihminen, jolla ei ole yhtään keskustelua, on kloonannut muualla (SSH, agentti) tai arkistoinut keskustelunsa.

## Mitä suunnat maksavat

| | Keskustelu | Pääte | Sivupalkki |
| --- | --- | --- | --- |
| Kloonaus valmistuu, pääte auki | Ei näy mitään | Rivi päätteen yllä | Rivi sivupalkissa |
| Myöhemmin uusi keskustelu | Nappi, merkki *uusi* | Ei näy mitään | Rivi sivupalkissa |
| Ei yhtään keskustelua | Merkki napissa | Ei näy mitään | Ainoa rivi sivupalkissa |
| Kymmenen kloonausta | Uusin ja *9 muuta uutta…* | Uusin ja *9 muuta* | Uusin ja *9 muuta* |
| Puhelin | Näkyy sivulla | Näkyy päätteessä | Valikon takana |
| Painalluksia kirjoituskenttään | 1, kun uusi keskustelu on auki; päätteestä 2 | 1 | 1, puhelimessa 2 |
| Mitä liikkuu | Ei mitään avoimella sivulla | Keskustelu nousee 42 px, pääte pysyy; puhelimessa pääte lyhenee | Hiljaiset siirtyvät alas |
| Heikkous | Ei kerro kloonauksen onnistuneen | Katoaa, kun sivu ladataan uudestaan tai rivi suljetaan | Sivupalkki ei ole enää pelkkiä keskusteluja |

Monesta kloonista näkyy aina yksi rivi, uusin. Muut ovat yhden painalluksen takana.

## Milloin merkki poistuu

Uusi on työtila, jossa ei ole yhtään keskustelua ja jonka hakemisto on alle viikon vanha. Merkki poistuu, kun ensimmäinen viesti lähetetään, tai viikon kuluttua. Silloin repo on tavallinen työtila. Pelkkä avaaminen ei poista merkkiä, koska mitään ei ole vielä aloitettu. Sääntö lasketaan hakemistosta ja keskusteluista, joten luettujen listaa ei tarvitse tallentaa. Kaikissa selaimissa on sama tulos. Päätteen rivin voi lisäksi sulkea; se koskee vain avointa sivua, ja seuraava kloonaus tuo rivin takaisin.

Sama merkki tulee myös agentin kloonaamaan repoon ja käsin tehtyyn hakemistoon. Siksi tekstit eivät puhu kloonauksesta.

## Toteutus

Kaikki suunnat:

1. Palvelin seuraa `~/src`-hakemistoa (yksi inotify-seuranta: luonti, siirto, poisto) ja pyytää sivuja lukemaan työtilat uudestaan. Kymmenen kloonausta peräkkäin yhdistetään muutamaksi luvuksi.
2. Kesken oleva kloonaus ei ole uusi. `git clone` luo hakemiston heti, joten hakemiston ilmestyminen ei riitä. Toteutuksessa on todettava valmistuminen Gitin omista tiedostoista. Kokeile iso repo, keskeytetty kloonaus ja tyhjä repo.
3. Snapshotin työtilaan tulee hakemiston syntyaika (`statx`). Jos tiedostojärjestelmä ei kerro sitä, merkkiä ei näytetä. Keskusteluttomuus lasketaan selaimessa, arkistoidut ja työpuiden keskustelut mukaan lukien. Jos historiaa ei saatu luettua kokonaan, merkkiä ei näytetä.
4. Painallus avaa tavallisen uuden keskustelun työtilassa. Keskustelua ei luoda ennen lähetystä.
5. Nimen alla lukee silloin *Ei vielä keskusteluja*. Nyt siinä lukisi *Käytät tätä eniten*.
6. Tekstit kaikilla kielillä ja selitystilan kortti uudelle riville.

Keskustelu: rivi viiden napin ja *Muut*-napin alle. Omat napit eivät vaihda paikkaa, eikä omaa listaa täydennetä. Jos uusi on jo nappien joukossa, merkki tulee nappiin. *Muut*-listassa uudet ovat heti nappien työtilojen jälkeen. Yhden työtilan ihmiselle nappeja ei näytetä nytkään, ja kentän teksti nimeää repon.

Pääte: rivi paneelin `feedback`-paikkaan. Paneeli kasvaa rivin verran, jotta päätteen rivit eivät siirry. Rivi ei vie kohdistusta päätteestä, ja sulkeminen palauttaa sen sinne. Muiden valikon korkeus rajataan, ettei se peitä omaa painikettaan.

Sivupalkki: osasto Käynnissä- ja Hiljaiset-osastojen väliin, ei lainkaan kun uusia ei ole. Suppeassa palkissa uusin työtila ja plus, muut näkyvät palkin avattua. Puhelimen valikon luku ei kasva uudesta reposta, koska se kertoo, mikä odottaa ihmistä.

## Rakentaminen ja kuvaus

```sh
P=design-system/prototypes
R=2027-01-01-terminal-clone-1
node "$P/build-round.mjs" rounds/$R
node "$P/check-round.mjs" rounds/$R --out "$TMPDIR/picker"
node "$P/rounds/$R/check-view.mjs" "$P/dist/$R/offline.html" "$TMPDIR/view"
```

Osoite avaa tilanteen, esimerkiksi `?v=3&at=ten&w=900&theme=dark`. Näppäimet 1–3 ja nuolet vaihtavat suuntaa, R palauttaa tilanteen alkuun.

```js
const t = window.terminalClone;
await t.show({v:3, at:"clone", w:900, theme:"light", now:false});
await t.show({v:1, at:"many", page:"new"}); // page: "talk" tai "new"
await t.show({v:3, at:"before"});
await t.clone();   // soittaa seuraavan kloonauksen, palaa kun se on valmis
t.state();         // tilan kopio
```

`v`: 1 Keskustelu, 2 Pääte, 3 Sivupalkki. `w`: 0 = ikkuna, 390, 760, 900, 1280, 1920. `theme`: light, dark, contrast. `now:true` = Nykyinen. `at`: clone, before, cloning, back, chosen, empty, many, ten, started, old, menu (390 tai 760), fold (900 tai leveämpi). Ilman `page`-arvoa many ja ten avautuvat suunnassa 1 uuteen keskusteluun ja muissa päätteeseen. Luettelot: `t.cases`, `t.widths`, `t.names`. Kuvaa `.product`.

Painettavat kohdat, `data-testid`: `new-place`, `new-places-more`, `terminal-start`, `terminal-others`, `terminal-dismiss`, `rail-new-workspace`, `rail-new-more`. Puhelimen valikko: `navigation-open`.
