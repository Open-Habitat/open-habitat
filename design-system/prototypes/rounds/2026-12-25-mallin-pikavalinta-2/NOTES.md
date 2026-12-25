# Mallin valinta, kierros 2: vain ne mallit, joita käyttää

**Akseli: miten malli tulee lyhyelle listalle ja miten se lähtee siltä.**

Lyhyt lista on sovittu: muutama malli, taso käden ulottuvilla, painallus valitsee, ja Kaikki mallit on yhden painalluksen takana. Kierroksen 1 taulukkoa ei ole missään.

**Suositus: Valmis lista (1).** Käyttäjän ei tarvitse säätää mitään ennen käyttöä, uusi versio tulee itsestään, ja listaa korjataan samassa paikassa, jossa sen puutteen huomaa. Oma lista vaatii saman lähtölistan mutta jättää sen vanhenemaan. Oppiva lista vaihtaa järjestystä, eikä sitä voi tallentaa Pi:n omaan asetukseen.

| Suunta | Miten malli tulee ja lähtee | Mitä se maksaa |
| --- | --- | --- |
| 1 Valmis | Perusmallit ovat valmiina ja vaihtuvat uusiin versioihin. Kaikki mallit -kohdassa jokaisella rivillä on Listalle / Listalla. Itse lisätty on juuri se versio eikä vaihdu. | Kolmella tilauksella listalla on seitsemän mallia, joista kaikkia ei käytä. Tuotteen pitää ylläpitää sääntöä siitä, mikä on perusmalli. |
| 2 Oma | Asetukset › Tekoäly › Mallit, rasti mallin kohdalla. Uudesta versiosta kysytään valitsimessa: vaihda tilalle tai lisää rinnalle. | Uusi sivu ja matka sinne: mallin pitäminen vie viisi painallusta. Lista vanhenee, jos kysymykseen ei vastaa. |
| 3 Oppiva | Käytetty pari (malli ja taso) nousee listalle. Kuukauden käyttämättä ollut lähtee, kiinnitetty pysyy. | Rivit vaihtavat paikkaa käytön mukaan. Kerran kokeiltu malli jää kuukaudeksi. Harvoin käytetty mutta tärkeä katoaa, ellei sitä muista kiinnittää. Joka rivillä on kaksi pikkupainiketta. Ensimmäisenä päivänä tarvitaan silti perusmallit. |

## Mikä on perusmalli

Palvelun jokaisesta kolmesta luokasta uusin versio, jota palveluntarjoaja ei ole torjunut:

| Palvelu | Vahva | Yleismalli | Nopea | Ei perusmalli |
| --- | --- | --- | --- | --- |
| Claude | Opus | Sonnet | Haiku | Fable: hitain ja kallein, Opus riittää vahvaksi |
| ChatGPT, OpenAI | Astra | Sol | Luna | Terra: Solin ja Lunan välissä |
| Kimi Code ja muut, joiden malliperheitä tuote ei tunne | Pi:n oletusmalli kyseiselle palvelulle, nyt Kimi K3 | | | muut |

- Sama malli tilauksesta ja API-avaimesta: vain tilauksen malli on perusmalli, koska avaimesta maksetaan käytön mukaan. Pelkällä avaimella sen mallit ovat perusmalleja.
- Luokka ja ”vanhempi” ovat jo tuotteessa (mallien kuvaukset ja daemonin ryhmittely). Uutta on kahden perheen, Fablen ja Terran, jättäminen pois.
- Yhdellä tilauksella listalla on kolme mallia, kolmella tilauksella ja avaimella seitsemän.

Sääntöä tarvitaan joka suunnassa: Oma tarvitsee sen lähtörasteihin ja Oppiva ensimmäiseen päivään.

## Luvut

Painallukset avaaminen mukaan lukien, mitattu sivusta (`measure.mjs`). Nykyiset luvut ovat kierrokselta 1.

| Hetki | Nykyinen | 1 Valmis | 2 Oma | 3 Oppiva |
| --- | --- | --- | --- | --- |
| Sonnet medium → Opus high | 4 ja vieritys | 2 | 2 | 2 |
| Muu taso kuin viimeksi (Opus max) | 4 ja vieritys | 3 | 3 | 4 |
| Listan ulkopuolinen kerran (Fable) | 4 ja vieritys | 3 | 3 | 3 |
| Sama ja pidetään listalla | – | 4 | 5 | 3, kiinnitettynä 5 |
| Otetaan pois | – | 3 | 3 | 2 |
| Uusi versio käyttöön | 4 ja vieritys | 2 | 3 | 2 |
| Vanha versio takaisin rinnalle | – | 2 | 2 | 1, on jo listalla |
| Ajastuksen malli | 3 ja vieritys, ilman tasoa | 2 | 2 | 2 |

Luvut ovat samat tietokoneella (1280 × 800) ja puhelimella (390 × 844). Lyhyt lista ei vieri kummassakaan. Kun puhelimessa on korkeutta vain 664 px, arviointipalkki vie tilaa niin, että ajastuksen lista vierii 24 px ja Fable löytyy 53–105 px:n vierityksellä. Kaikki mallit vierii: listan viimeiset, eli API-avaimen mallit, ovat 230–390 px:n päässä. Listan ulkopuolinen malli tulee tasolla medium tai sillä, jota siinä viimeksi käytti; muu taso vie kaksi painallusta lisää.

## Sama tilanne eri suunnissa

| Tilanne | 1 Valmis | 2 Oma | 3 Oppiva |
| --- | --- | --- | --- |
| Opus 5.6 ilmestyy | Tulee 5.5:n paikalle samalla tasolla. Valitsin kertoo sen ja tarjoaa: Pidä myös Opus 5.5. | Ei muutu. Valitsin kysyy. | Molemmat näkyvät, kunnes toista ei ole käytetty kuukauteen. Kiinnitetty vanha pysyy. |
| Sama malli tilauksesta ja avaimesta | Tilauksen malli on listalla, avaimen mallin voi lisätä. | Kaksi eri rastia. | Se, kumpaa on käytetty. |
| Malli on käytössä mutta ei listalla | Joka suunnassa: nykyinen malli on aina valitsimen ylimpänä, ja lista ei muuta ajastuksia, oletuksia eikä keskusteluja. Poistettaessa kerrotaan, mikä mallia yhä käyttää. | sama; käyttö näkyy myös asetuksissa | sama |
| Taso | Mallilla on yksi muistettu taso, muut avautuvat riviltä. | sama | Rivi on valmis pari, joten sama malli voi olla listalla kahdella tasolla. |

Suositus tasosta: mallit, ei valmiita pareja. Parilista kasvaa nopeammin, ja Pi:n asetukseen mahtuu yksi taso mallia kohden. Ajastuksessa valittu taso ei muuta sitä, mitä viestikenttä ehdottaa seuraavaksi.

## Sama lista joka paikassa

Viestikenttä, uuden keskustelun ikkuna, työtilan oletus, Tekoäly-asetusten oletusmalli, ajastus, varamalli, keskustelun jatko ja tilannekatsaukset näyttävät saman listan. Sivulla ovat viestikenttä, ajastus ja varamalli.

- Paikkaan sopimaton malli on harmaana, ja syy lukee rivillä: ”Vain keskusteluihin”, ”Ylläpitäjä on keskeyttänyt”. Jos rivi puuttuisi, sitä luulisi poistetuksi.
- Ensimmäisenä on paikan oma valinta: ajastuksen oletus, Ei varamallia, tilannekatsausten Automaattinen.
- Tilannekatsauksissa Opus-luokka ei kelpaa taustatyöhön, ja se olisi siellä harmaana. Tasoa siellä ei ole.
- Ajastuksessa painallus tallentaa heti, ja rivin alla on Kumoa.

## Ylläpitäjä

Sivuston nykyiset AI-säännöt ovat **lupa**: mitkä palvelut ja saako omaa API-avainta käyttää. Lyhyt lista on **tarjonta**, ja sen ohi pääsee aina Kaikki mallit -kohdasta. Näitä ei pidä yhdistää, koska silloin listan siistiminen näyttäisi kiellolta tai kielto pelkältä siistimiseltä.

- Kun ylläpitäjä keskeyttää palvelun, sen mallit ovat listalla harmaina ja palaavat itsestään, kun palvelu sallitaan (hetki Ylläpitäjä).
- Jos ylläpitäjä haluaa kieltää yksittäisen mallin, esimerkiksi kalleimman, se on uusi sivustosääntö nykyisten rinnalle.
- Jos hän haluaa ehdottaa sivuston lähtölistaa, se korvaisi perusmallien säännön niillä, jotka eivät ole itse muuttaneet listaansa. Kumpaakaan ei kannata tehdä ennen kuin joku pyytää.

## Mitä Pi:ssä on valmiina

Kokeiltu Pi 1.11.0:n omalla mallien tulkinnalla, ei pelkästään luettu ohjeesta.

- `enabledModels` (`~/.pi/agent/settings.json`) on lista malleista. Päätteessä `/scoped-models` muokkaa sitä, Ctrl+P kiertää sitä, ja `/model` avautuu siihen niin, että kaikki mallit ovat sarkaimen takana. Se on sama ajatus kuin tässä.
- Tarkka tunnus, `claude-bridge/claude-opus-5-5`, pysyy versiossaan. Perheen nimi, `claude-bridge/claude-opus`, antaa uusimman. Suunnan 1 molemmat rivilajit, seuraava ja tarkka, voi siis tallentaa sellaisinaan.
- `modelThinkingLevels` pitää yhden tason mallia kohden, ja Open Habitat kirjoittaa sitä jo.

**Voiko se olla varasto? Suunnissa 1 ja 2 kyllä, suunnassa 3 ei.** Näin selain ja pääte näyttävät saman listan. Toteutuksen on otettava huomioon:

- **Aloitusmalli:** jos `enabledModels` on asetettu eikä Pi:n oletusmalli ole siinä, Pi aloittaa uuden keskustelun listan ensimmäisellä mallilla. Lista muuttaisi silloin käytettävän mallin. Open Habitatin on annettava malli aina itse käynnistyksessä; nyt se antaa sen vain, kun käyttäjä on valinnut mallin. Päätteessä Pi toimii näin joka tapauksessa.
- **Tyhjä ja puuttuva lista** tarkoittavat Pi:ssä kaikkia malleja. Ennen ensimmäistä muutosta selain näyttää perusmallit ja pääte kaikki. Ensimmäinen muutos kirjoittaa koko listan, ja tyhjää listaa ei voi tallentaa.
- **Uusin versio** valitaan vertaamalla tunnuksia tekstinä: 5.10 häviää 5.9:lle, ja pidempi nimi (”sol-mini”) voittaa lyhyemmän. Open Habitat laskee versiot oikein, joten nämä kaksi voisivat näyttää eri mallin. Korjaus kuuluu Pi:hin.
- **Päätteessä tallentaminen** (`/scoped-models`) kirjoittaa perheiden tilalle tarkat tunnukset, ja sen jälkeen lista ei enää seuraa versioita.
- **Projektin oma `enabledModels`** ohittaa käyttäjän listan siinä työtilassa.
- **Käynnissä oleva keskustelu** lukee listan vain alkaessaan. Selaimen valitsin lukee asetuksen itse, joten tämä koskee vain päätettä.
- **Ei mahdu:** saman mallin kaksi tasoa (jälkimmäinen jää pois), kiinnitys, viimeisin käyttöaika, eikä tieto siitä, onko uudesta versiosta jo kerrottu.

Suunta 3 lukisi käytetyt parit keskusteluhistoriasta. Kiinnitykset, poistot ja kuukauden raja tarvitsisivat oman tallennuspaikan, eikä pääte näkisi niistä mitään.

## Mitä toteutus tarvitsee (suunta 1)

1. Daemon kertoo mallien mukana, mitkä ovat listalla ja mitkä niistä seuraavat versiota, ja kirjoittaa muutoksen Pi:n asetusten kautta.
2. Perusmallien sääntö yhteen paikkaan daemoniin, nykyisen ”vanhempi”-ryhmittelyn viereen.
3. Malli mukaan jokaiseen keskustelun käynnistykseen.
4. Yhteiseen valitsimeen lyhyt lista, Kaikki mallit ja painallus, joka valitsee. Neljä nykyistä tallennustapaa yhdistyvät kierroksen 1 kuvaamalla tavalla.
5. Ajastukselle oma taso. Se on uusi kenttä ajastuksessa, sen sopimuksessa ja komentorivillä.
6. Ilmoitus uudesta versiosta tarvitsee tiedon siitä, että se on nähty. Ellei sille haluta tallennuspaikkaa, sen voi näyttää selainkohtaisesti tai jättää pois; vanha versio löytyy silti Kaikki mallit -kohdasta.

## Ylläpitäjän päätettävä

1. Mikä suunta? Suositus: Valmis lista.
2. Ovatko perusmallit oikeat, eli Fable ja Terra pois ja Astra mukana? Suositus: kyllä.
3. Vaihtuuko uusi versio itsestään vanhan tilalle listalla? Suositus: kyllä, mutta ajastukset ja oletukset pysyvät valitussa versiossa.
4. Saako ajastus oman tason? Suositus: kyllä. Kysymys on auki kierrokselta 1.

## Miten katsoa

Valitsin on auki heti. Yläreunan hetket ovat samat joka suunnassa, ja palkki laskee painallukset. Nuolet liikkuvat, Enter valitsee ja Esc palaa tai sulkee. Hetken voi avata osoitteella, esimerkiksi `?v=2&at=month`; hetket ovat `daily`, `once`, `keep`, `drop`, `day1`, `day3`, `month`, `schedule`, `phone` ja `admin`. Oikealla puhelimella kaikki hetket ovat puhelimen kokoisia.

Sisältö on keksittyä eikä mikään tallennu. Muuta oletusmallia ja Lisää tilaus tai avain kertovat vain, mihin ne veisivät. Näkymässä näppäimistö toimii vasta ensimmäisen painalluksen jälkeen, koska selain ei anna kehyksen ottaa kohdistusta itse.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-25-mallin-pikavalinta-2
node design-system/prototypes/check-round.mjs rounds/2026-12-25-mallin-pikavalinta-2 --out <kuvahakemisto>
```
