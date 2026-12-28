# Missä palvelimen tila näkyy?

**Suosittelen Sivua ja sen varoitusta kirjoituskentän luona.** Ylläpitäjä voi katsoa jo aamulla, jäikö yöllä muistia vapaaksi. Kuvia tekevä ihminen taas voi päättää ennen seuraavaa viestiä, kannattaako odottaa. Hänen ei tarvitse seurata mittaria.

1. **Sivu.** Sulje ylläpito rastista ja palaa sivulle varoituksesta tai tilivalikon kohdasta Palvelimen ylläpito. Vedä ajan valitsinta: sama hetki vaihtuu kaikissa neljässä kuvassa. Käyttäjä näkee vain työhön vaikuttavan viestin. Hinta: ylläpitäjän pitää lähteä keskustelusta tutkimaan lukuja. Siksi varoituksen pitää tulla hänelle myös sivun ulkopuolella, kerran tilanteen muuttuessa.
2. **Reuna.** Paina tilin vieressä olevaa palvelimen merkkiä. Puhelimessa se on valikon alalaidassa. Varoitus kentän luona avaa saman ikkunan. Tilan voi tarkistaa ennen ison työn aloitusta, mutta merkki vie tilaa joka päivä ja avoin ikkuna peittää osan näkymästä. Keskustelujen paikat eivät muutu.
3. **Keskustelu.** Varoitus tulee työn kohdalle ja katkon vaiheet jäävät siihen. Lukija näkee myöhemmin, mitä oli tekemässä. Tavallisena päivänä ei näy mitään. Ylläpitäjä ei voi tarkistaa tilannetta ennakkoon eikä löydä tapahtumaa, ellei tiedä mistä keskustelusta etsiä. En valitsisi tätä ainoaksi paikaksi.

Kokeile ensin vaihtaa suuntaa numeronäppäimillä 1–3. Vaihda sitten rooli ja vertaa *Oma työ vie muistia* ja *Oma työ on kevyt*. Jälkimmäisessä kuorma syntyy muualla. Käyttäjän ei tarvitse tietää missä. *Ei vastausta* säilyttää muokatun luonnoksen. *Yritä uudelleen* näyttää paluun tarkistuksen jälkeen. Tilanteessa *Mitä tapahtui klo 13.46?* paina kuvaajien alta **Katko**. Varoitus tuli klo 13.31, viimeinen vastaus klo 13.45.50 ja seuraava klo 13.49. Aikajärjestys ei todista syytä.

## Päätettäväksi

- Mihin havainto kuuluu? Valitsisin suunnan 1. Näyttäisin tavalliselle käyttäjälle jälkikäteen vain tämän keskustelun katkon, en palvelimen historiaa.
- Saako ylläpitäjä tietää tilikohtaisen käytön? **Vain palvelin** riittää vaaran ja ajankohdan tunnistamiseen. **Tileittäin** näyttää, miltä tililtä voisi pyytää apua. Samalla se paljastaa, milloin henkilö käyttää konetta. Aloittaisin ilman tilitietoja. Kytkin vertaa kahta lupapäätöstä, se ei ole ylläpitäjän itselleen myöntämä oikeus. Reunassa ja keskustelussa se näkyy mittausten yhteydessä.
- Riittääkö vuorokausi myös uudelleenkäynnistyksen yli? Suosittelen säilyttämään palvelimen yhteiset minuuttiluvut vuorokauden, en henkilöiden lukuja. Pysyvä säilytys ja mahdollinen uusi lukuoikeus vaativat arkkitehtuuripäätöksen ennen toteutusta.

## Mitä toteutus tarvitsisi

Yhdyskäytävä lukee jo koko koneen muistin ylläpidon pyynnöstä. Ehdotus: yksi yhteinen näyte viiden sekunnin välein, ei kyselyä jokaiselle välilehdelle. Muisti on Linuxin MemAvailable suhteessa MemTotaliin, suoritin kahden laskurinäytteen erotuksesta laskettu käyttö, muistipaine `/proc/pressure/memory`-tiedoston `some avg10`. Levyltä luetaan työtilojen tiedostojärjestelmän vapaa tila kerran minuutissa, ei henkilön kiintiötä. Jos oikeaa levyä ei voi tunnistaa tai lukea, ei arvata. Aikaleima ja saatavuus kuuluvat jokaiseen lukuun. Tunnin tarkat näytteet muistissa, vuorokaudeksi minuutin viimeinen lukema sekä ääriarvot ja aukot. Ei käskyjä, polkuja eikä keskusteluja mittaushistoriaan.

Varoitus kahdesta peräkkäisestä alle 15 prosentin muistilukemasta; purku vasta minuutin yli 20 prosentin jälkeen, ettei ilmoitus toistu rajan ympärillä. Vartti on tämän esimerkin laskuvauhti, ei takuu. Paineen nousua ei odoteta. Ylläpitäjälle mittaukset vain tarkistetulla ylläpitoroolilla. Jos tilisummat hyväksytään, erikseen rajattu lähde lukee vain sidottujen käyttäjäryhmien hetkelliset muisti- ja suoritinsummat. Puuttuvaa ryhmää ei korvata prosessien luettelolla. Ylläpito ei avaa muiden käyttäjien taustapalveluja.

Käyttäjälle lähtee vain tilanteen luokka ja aika sekä hänen omalta taustapalvelultaan tunnistettu oma työ, sen mittaus ja jo sallittu pysäytys. Ei muiden tietoja edes piilokentissä. Omankin työn osuus jätetään pois ilman luotettavaa kohdistusta. Pysäytys ja työn rajan ylittyminen vaativat kuittauksen. Työn eristäminen ei kuulu tähän kierrokseen. Levyvaroituksessa tieto oman kiintiön riittävyydestä edellyttää erillistä tuoretta kiintiölukemaa.

Selain tunnistaa noin 15 sekunnin hiljaisuuden viimeisestä vastauksesta ja erottaa sen palvelun virhevastauksesta. Katko on tämän selaimen havainto, ei koko koneen diagnoosi. Palatessa tarkistetaan työn tila ja lähetyskuittaukset ennen toimien avaamista. Ei automaattista uudelleenlähetystä. Esimerkin mittaushistoriassakin on aukko; jos kone mittasi verkkokatkon ajan, näytetään saadut luvut.

## Videon ohjaus

Itsenäinen `offline.html`. Ensimmäisen piirron jälkeen odota kutsua `await window.resources.show({v:2, at:'own', admin:false, open:true})`. Kutsu aloittaa aina oletuksista. `window.resources.state()` antaa nykyisen tilan, joten sitä voi levittää seuraavaan kutsuun. `window.resources.moments` antaa tilanteiden nimet. URL:n `?v=3&at=history&role=user` toimii myös ensimmäisellä avauksella, teema `#ah-theme=dark` tai `light`.

- `v`: 1 Sivu, 2 Reuna, 3 Keskustelu. `admin` oletuksena `true`, `talk:true` näyttää suunnassa 1 ylläpitäjän keskustelun sivun sijasta, `people` tilisummat, `open` Reuna auki, `detail` mittaukset tai paluun vaiheet auki, `day` vuorokausi. `cursor` minuutteina keskiyöstä valitulla välillä, esim. `826` tilanteessa `history`.
- `at`: `normal`, `low` (alku), `own`, `other`, `silent`, `busy` (503), `back`, `history`, `disk`, `missing`, `limit`. Nämä ovat vaihtoehtoisia esimerkkejä, eivät yhden tapahtumaketjun pakolliset vaiheet.
- `confirm:true` avaa oman työn pysäytyksen vahvistuksen tilanteessa `own`, `stopped:true` näyttää kuitatun pysäytyksen. `draft` on kentän teksti, `sent` lähetettyjen tekstien lista ja `copy` valittava kopio. Kaikki tapahtuu paikallisesti keksityillä tiedoilla. Muut ylläpidon osiot ja viereiset keskustelut antavat asiayhteyden eivätkä avaa muita sivuja.

Rakennus ja tarkistus hakemistossa `design-system/prototypes` (aseta `OUT` omaan kuvahakemistoon):

```sh
R=2026-12-28-server-resources-1
node build-round.mjs rounds/$R
node check-round.mjs rounds/$R --out "$OUT/round"
node rounds/$R/check-view.mjs dist/$R/offline.html "$OUT/view"
```
