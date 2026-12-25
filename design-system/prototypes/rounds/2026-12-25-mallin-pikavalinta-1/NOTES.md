# Mallin ja tason valinta, kierros 1

**Akseli: mikä on heti käden ulottuvilla, kun mallivalinta avataan.**

**Suositus: Omat, ja sen Kaikki mallit -näkymäksi Taulukko.** Arjen vaihto on silloin kaksi painallusta viiden rivin listasta, ja minkä tahansa muun mallin saa tasoineen kolmella. Yhdistelmää ei ole sivulla sellaisenaan, mutta sen molemmat puolet ovat.

| Suunta | Ensin näkyy | Mitä se maksaa |
| --- | --- | --- |
| 1 Omat | Kiinnitetyt ja viimeksi käytetyt parit, esim. ”Opus 5.5 · High”. Nykyisen mallin muut tasot ovat sen omalla rivillä. | Uusi malli vaatii neljä painallusta ja usein vierityksen. Uudella käyttäjällä pareja ei vielä ole. Kiinnitykset pitää tallentaa. |
| 2 Taulukko | Kaikki mallit kerralla, tasot mallin omalla rivillä. | Paljon pientä luettavaa: noin sata painiketta. Mallien kuvaukset jäävät pois. Puhelimessa se täyttää ruudun, ja vanhemmat mallit ovat linkin takana. |
| 3 Kirjoita | Kenttä. ”op high” + Enter valitsee, lista on alla. | Pitää muistaa nimi. Puhelimessa näppäimistö vie puolet ruudusta. Listasta valittu malli saa nykyisen tason, ja muu taso pitää kirjoittaa tai vaihtaa erikseen. |

## Luvut

Tilinä on kolme tilausta (ChatGPT, Claude, Kimi Code) ja Anthropicin API-avain, yhteensä 25 mallia. Nykyinen on mitattu tuotteesta labissa (`measure-now.mjs`), suunnat tästä sivusta (`measure.mjs`). Avaaminen on mukana painalluksissa.

| Vaihto | Nykyinen | 1 Omat | 2 Taulukko | 3 Kirjoita |
| --- | --- | --- | --- | --- |
| Sonnet medium → Opus high, tietokone | 4 painallusta, vieritys 655 px | 2 | 2 | 1 + 8 näppäintä |
| Opus high → Luna low, tietokone | 4, vieritys 627 px | 2 | 2 | 1 + 5 näppäintä |
| Samat puhelimella | 4, vieritys 716–894 px | 2 | 2 | 1 + 8 tai 5 näppäintä |
| Uusi malli listan alusta (Astra xhigh) | 4, vieritys 655 px | 4 | 2 | 1 + 8 näppäintä |
| Uusi malli listan lopusta (Haiku high, API) | 4, kaksi vieritystä | 4, kaksi vieritystä | 2 | 1 + 16 näppäintä |
| Ajastuksen malli, tietokone | 3 ilman tasoa, vieritys 929 px | 2, taso mukana | 2, taso mukana | 1 + 8 näppäintä, taso mukana |

Nykyinen lista on 1 400–1 530 px korkea, ja siitä näkyy kerralla 530–670 px. Tasot ovat listan alla, joten vieritys tulee myös silloin, kun malli on jo näkyvissä. Nykyisen kolme vaihetta avaamisen jälkeen ovat malli, taso ja sulkeminen.

Tietokone on 1280 × 800. Puhelin on mitattu korkeuksilla 844 px ja 664 px (selaimen palkkien jälkeen jäävä tila). Taulukko mahtuu puhelimessa 844 pikseliin; 664 pikselissä API-avaimen viimeiset mallit ja Kimi vaativat vierityksen. Ajastuksessa Taulukko vierittyi 1280 × 800 -ikkunassa 140 px, koska arviointipalkit vievät tilaa. Suunnan 1 luku pätee, kun pari on jo omissa.

## Missä malli valitaan nyt

| Paikka | Taso | Milloin valinta tulee voimaan |
| --- | --- | --- |
| Uuden keskustelun viestikenttä | on | kun valinta suljetaan |
| Työtilan oletusmalli | on | kun valinta suljetaan |
| Oletusmalli Tekoäly-asetuksissa | on | heti; vain keskusteluihin käyvä malli kysyy ensin |
| Uuden keskustelun ikkuna, kun oletus ei toimi | on | Aloita-painikkeesta |
| Työtilan sivun mallivalinta, kun oletus ei toimi | on | aloituspainikkeesta |
| Keskustelun jatko, kun malli ei toimi | on | aloituspainikkeesta |
| Keskustelun vanhempi aloitusrivi | on | heti |
| Ajastuksen malli | ei | Tallenna malli |
| Ajastuksen varamalli | ei | Tallenna varamalli |
| Tilannekatsaukset | ei | heti |
| Taustatyön mallin vaihto, kun malli torjuttiin | ei | lähetyspainikkeesta |

Kaikki käyttävät samaa listaa (`ModelListPicker`), mutta voimaantulolle on neljä eri tapaa.

## Mitä ”Yhden listan” valinnasta pätee yhä

Lista valittiin marraskuussa (kierros `2026-11-29-ai-palveluntarjoajat-3`, vaihtoehdot Reitti ensin ja Kaksi palstaa). Perusteena oli, että useimmilla on yhdestä kolmeen reittiä, jolloin lista on lyhyt ja malli löytyy ilman välivaihetta. Hinnaksi kirjattiin jo silloin, että pitkä lista vierittyy.

- **Pätee:** palveluntarjoajaa ei valita ensin. Mallit ovat tilauksen tai avaimen otsikon alla asetusten järjestyksessä, ja sama malli tilauksesta ja avaimesta on kaksi eri valintaa. Kaikki kolme suuntaa pitävät tämän.
- **Ei päde:** lista ei ole enää lyhyt. Kuvaukset, vanhemmat mallit ja uudet palvelut ovat kasvattaneet sen yli kahden ruudun mittaiseksi.
- **Muuttui jo joulukuussa:** sulkeminen vahvistaa valinnan. Nyt valinta tulisi voimaan painalluksesta, jolloin Valitse-painike ja sulkeminen jäävät pois.

## Sama tapa joka paikassa

- Yksi paneeli avautuu mallin nimestä tai Vaihda-painikkeesta. Painallus valitsee, tallentaa ja sulkee. Esc, ulkopuolelle painaminen ja puhelimen Sulje eivät muuta mitään.
- Omat parit ovat ihmisen, eivät paikan: samat viestikentässä, ajastuksessa ja työtilan oletuksessa. Malli, joka ei käy paikkaan, näkyy harmaana syineen.
- Ensimmäinen rivi on paikan oma erikoisvalinta: ajastuksen oletus, Ei varamallia, tilannekatsausten Automaattinen tai työtilan Poista työtilan valinta.
- Missä tasoa ei ole, rivillä on pelkkä malli. Omissa saman mallin eri tasot yhdistyvät, ja Taulukosta jäävät sarakkeet pois. Näin toimivat tilannekatsaukset ja taustatyöt, ellei niille anneta tasoa.
- Kun valinta aloittaa jotakin (keskustelun jatko, uuden keskustelun ikkuna, taustatyön lähetys), painallus valitsee vain mallin ja aloituspainike jää. Muuten väärä painallus lähettäisi työn.
- Oletusmallin varoitus vain keskusteluihin käyvästä mallista jää ennen tallennusta, koska se muuttaa ajastuksia ja taustatöitä.
- ”maksu käytön mukaan” ja ”Vain keskusteluihin” ovat tuotteen nykyiset sanat. Torjutussa mallissa lukee nyt ”Ei käytettävissä” ja syy on vihjeessä; tässä syy on rivillä: ”Palveluntarjoaja torjui mallin”.
- Jos mallilla ei ole nykyistä tasoa, se saa lähimmän. Nyt se saa listansa ensimmäisen, joka on usein off.

## Mitä toteutus tarvitsee

- **Viimeksi käytetyt:** Pi kirjaa mallin ja tason vaihdot keskustelun omaan historiaan, joten ne voi lukea sieltä ilman uutta varastoa. Lukemisen hintaa ei mitattu.
- **Kiinnitykset:** uusi kenttä tilin asetuksiin, joissa työtilojen oletusmallit jo ovat.
- **Ajastuksen taso:** uusi kenttä ajastukseen, sen sopimukseen ja CLI:hin. Nyt ajastuksen omalla mallilla ei ole tasoa; vain työtilan oletuksesta tuleva malli tuo tason mukanaan.
- Taulukko ja Kirjoita eivät tarvitse uutta tallennettavaa.

## Ylläpitäjän päätettävä

1. Mikä suunta, vai suositeltu Omat + Taulukko?
2. Saako ajastus oman tason? Suositus: kyllä. Muuten ”Opus, high” ei tarkoita ajastuksessa mitään.
3. Riittävätkö viimeksi käytetyt vai tarvitaanko kiinnitys? Suositus: molemmat, koska ilman kiinnitystä rivien järjestys elää ja tuttu rivi vaihtaa paikkaa.

## Miten katsoa

Yläreunan hetket ovat samat joka suunnassa: Viestikenttä, Uusi malli, Ajastus ja Puhelin. Valinnan jälkeen palkki kertoo, montako painallusta siihen meni. Näppäimistöllä nuolet liikkuvat, Enter valitsee ja Esc sulkee. Oikealla puhelimella hetket ovat puhelimen kokoisia itsestään.

Näkymän sisältö on keksittyä eikä mikään tallennu. Muuta oletusmallia ja Lisää tilaus tai avain kertovat vain, mihin ne veisivät. Puhelimen näppäimistö on piirretty paikalleen, jotta näkee, paljonko tilaa jää.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-25-mallin-pikavalinta-1
node design-system/prototypes/check-round.mjs rounds/2026-12-25-mallin-pikavalinta-1 --out <kuvahakemisto>
```

Saavutettavuus: kontrasti ja nimet ovat kunnossa kaikissa suunnissa. Suunnan 3 lista on merkitty `listbox`iksi, vaikka riveillä on omat tasopainikkeensa; toteutuksessa siitä tulee ruudukko (`grid`).
