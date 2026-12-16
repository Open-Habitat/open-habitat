# Palveluntarjoajien logot mallin kuvakkeessa · 16.12.2026

Kierros: `design-system/prototypes/rounds/2026-12-16-palveluntarjoajien-logot-4gb1nn/`.
Rakennus repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-16-palveluntarjoajien-logot-4gb1nn
```

Tulos on `design-system/prototypes/dist/2026-12-16-palveluntarjoajien-logot-4gb1nn/offline.html`:
yksi itsenäinen tiedosto, joka avautuu Habitatin näkymänä. `check-round.mjs`
meni läpi: kaikki suunnat vaaleana ja tummana, 1440 ja 390 px, 84 kuvaa, ei
konsolivirheitä eikä vaakavieritystä. Korkea kontrasti kuvattiin erikseen
koko sivuna ja osioittain kaikista suunnista molemmilla leveyksillä, eikä
siinäkään tullut virheitä eikä ylivuotoa.

Tämä kierros purkaa yhden aiemman päätöksen. `workspace-header-model-icons`
toteutti kierroksen *Työtilan toiminnot 3* suunnan **1 Kehys**: kuvassa on
palveluntarjoajan oma piirros (Anthropicille avoin kirja), tason monikulmio
kehyksenä ja ajattelutaso kehyksen viivan paksuutena. Sen valmiusehto oli
"alkuperäiset kuvat, ei palveluntarjoajien logoja". Nyt palveluntarjoajan
logo tulee kuvan paikalle.

## Sivu

Valitsimessa ovat **1 Kehyksessä**, **2 Rinnalla** ja **3 Sanoin**.
Yläpalkissa on teema (Päivä / Yö / Korkea kontrasti) ja kytkin *Logon väri:
Brändi / Muste*. Sen alla on suunnan kuvaus, keltainen rivi siitä, minkä
omistajan julkaistuja ehtoja suunta valitulla värillä rikkoo, ja suositus.
Sivun sisältö on kaikissa suunnissa sama:

1. **Merkit ja kerrokset.** Kaikki yhdeksän luettelon palveluntarjoajaa
   (Anthropic, OpenAI, Google, Moonshot/Kimi, Z.ai, MiniMax, Qwen, DeepSeek,
   xAI) koossa 48 / 22 / 16 px, ensin brändivärein ja sitten musteella.
   Lisäksi taso ja ajattelu erikseen sekä koot 48 / 30 / 22 / 16 px ja
   vihreä painike.
2. **Brändisäännöt.** Omistajan ehdot lyhyesti ja tiedoston alkuperä, ja
   kustakin palveluntarjoajasta tieto, sallivatko ehdot tämän suunnan ja
   värin.
3. **Malli-ruutu** jokaisen palveluntarjoajan mallilla ja tuntemattomalla
   mallilla.
4. **Sama kuvake muualla.** Keskustelun mallisiru (16 px) ja mallivalitsin,
   jonka reittien otsikoissa on palveluntarjoajan merkki ja riveillä mallin
   kuvake (22 px). Valitsin toimii.
5. **Asetukset › Tekoäly.** Kaikki rekisterin reitit kahdessa ryhmässä
   (Tilaukset, API-avaimet). Kirjaintiilen (Ch, Cl, OA…) tilalla on
   palveluntarjoajan merkki 36 px:nä.
6. **Sarake-otsake 1280 ja 390 px:n ikkunassa.** Malli-ruutu avaa
   valitsimen, ja valinta päivittää ruudun ja Uusi keskustelu -painikkeen
   kuvakkeen.
7. **Koko matriisi**: jokainen malli × ajattelutaso, 40 ja 16 px.

## Suunnat

Akseli on se, **miten logo kohtaa Kehyksen kaksi muuta kerrosta**.

- **1 Kehyksessä**: logo on kuvan paikalla Kehyksen sisällä, muuten kaikki
  on kuten tuotannossa. Asetuksissa ja valitsimen otsikoissa logo on
  ohuessa ympyrässä, joka on tämän suunnan "pelkkä palveluntarjoaja".
  - *Rikkoo* Anthropicin ("No alterations"), OpenAI:n ("must appear by
    themselves", ei lisättyjä elementtejä) ja Kimin ("may not modify")
    ehtoja, koska kehys yhdistää merkin toiseen muotoon.
  - Logo jää pieneksi: 16 px:n sirussa se on noin 6–8 px (kolmion sisällä
    pienin) ja valitsimen 22 px:n riveillä noin 8–11 px, joten Kimin, Z.ai:n ja Grokin merkit ovat
    pelkkiä täpliä. Tämä näkyy matriisissa ja valitsimessa.
- **2 Rinnalla**: logo on yksin täydessä koossa omassa tilassaan. Sen
  oikealla puolella on tyhjä Kehys noin kahden kolmasosan korkuisena:
  taso monikulmiona ja ajattelu viivan paksuutena, kuten nyt. Logoa ei
  muuteta, kehystetä eikä peitetä.
  - Ei riko yhdenkään omistajan muoto- tai värisääntöä brändivärein.
  - Kuvake on leveämpi: 16 px:n sirussa 16 + 11 px ja Malli-ruudussa
    48 + 33 px. Puhelimen matalassa ruudussa logo ja kehys mahtuvat
    otsikkorivin alkuun.
- **3 Sanoin**: logo on yksin, oletuksena musteen värisenä. Taso on mallin
  nimessä (Opus, Haiku, Astra, Luna…), ja ajattelutaso kirjoitetaan sanana
  sirussa ("Opus 5.5 · high") ja ruudussa. Kehys jää pois kaikkialta, ja
  valitsimen ajattelusegmenteissä on vain sanat.
  - Musteen väri *rikkoo* Anthropicin ja Kimin värisääntöä. Brändivärein
    suunta ei riko mitään.
  - Taso ja ajattelu eivät enää näy kuvakkeesta. Malli-ruudussa 112 px ei
    riitä tekstille "Sonnet 5.5 · medium · oma oletus", joten se katkeaa.

Logon väri on kytkin kaikissa suunnissa, koska se on oma kysymyksensä:

- **Brändi** käyttää omistajan värejä. OpenAI, Z.ai ja Grok julkaisevat
  merkkinsä vain mustavalkoisena, joten ne piirretään musteella ja ne
  seuraavat teemaa. Yöteemassa Qwenin tumma sininen (#082DFF) ja DeepSeekin
  sininen erottuvat heikosti.
- **Muste** piirtää kaikki merkit `--ah-ink`-värillä. Se on rauhallisempi ja
  kaikissa teemoissa luettava, mutta Clayn värinen Claude Spark ja Kimin
  sininen piste muuttuvat. Anthropic ja Kimi kieltävät molemmat
  värimuutoksen.
- **Korkea kontrasti** piirtää aina musteella. Tämä on kierroksen päätös,
  ks. alla.
- **Vihreä Uusi keskustelu -painike** on kaikissa suunnissa yksivärinen,
  kuten nyt. Clayn värinen Spark ei erotu vihreällä, joten painikkeessa
  muutettu väri on ainoa luettava vaihtoehto. Anthropicin ehtojen mukaan
  sekin on värimuutos.

## Brändisäännöt

Luettu 16.12.2026. Tiedostot ja tarkemmat lainaukset ovat kierroksen
`logos/SOURCES.md`:ssä.

| Palveluntarjoaja ja merkki | Ehdot (lähde) | Väri | Muokkaus, kehys, yhdistäminen | Vähimmäiskoko | Tyhjä tila | Tiedosto kierroksessa | Ei käytettävissä sellaisenaan |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Anthropic · Claude Spark | <https://www.anthropic.com/legal/trademark-guidelines>: käyttö vain Anthropicin erikseen sallimana ja etukäteen hyväksymänä; ei vihjausta kumppanuudesta. Lehdistöpaketti: <https://www.anthropic.com/press-kit> | Ei muutoksia väriin. Paketissa vain Clay #D97757. | "No alterations … color, font, proportion, or otherwise". Tausta ei saa haitata luettavuutta. | Ei julkaistu; annetaan hyväksytyn käytön mukana. | "Reasonable space" joka puolella. | **Virallinen** SVG lehdistöpaketista. | Kaikki käyttö vaatii luvan (yhteystiedot linkitetyllä ohjesivulla). Kehys (1), musteen väri (3, kytkin) ja vihreän painikkeen yksivärinen merkki ovat muutoksia. |
| OpenAI · Blossom | <https://openai.com/brand/>: vain kun käyttö liittyy suoraan OpenAI:n palveluihin; "Don't use the logo without permission or outside OpenAI's terms". | Ei värejä, tekstuureja tai tehosteita; merkki on musta tai valkoinen. | Ei lisättyjä tai poistettuja elementtejä. "Must appear by themselves." | Ei julkaistu. | Valmiina virallisissa tiedostoissa; ei saa rajata. | Yhteisön kopio (Lobe Icons); OpenAI jakaa vain kuvia. | Kehys (1) rikkoo "by themselves" -ehdon. Lupaa pyydetään linkitetyn ohjesivun yhteystiedoilla. |
| Google · Gemini | Ohjeet vain kirjautuneille kumppaneille (<https://partnermarketinghub.withgoogle.com/brands/google-gemini/brand-introduction/>). Julkinen ohje (<https://about.google/brand-resource-center/guidance/partnerships>): logoa eivät saa käyttää ne, jotka eivät ole virallisia kumppaneita. | Ei julkista sääntöä. | Ei julkista sääntöä. | – | – | Yhteisön kopio. | Julkinen ohje koskee Googlen logoa yleisesti. Gemini-tähdelle ei löytynyt julkista lupaa, joten Gemini on epävarma kaikissa suunnissa. |
| Moonshot AI · Kimi | <https://www.kimi.ai/policies/logo-usage-terms>: "solely for editorial, media, and non-commercial promotional uses"; ei vihjausta kumppanuudesta. | Ei värimuutosta. | "May not modify, distort, recolor, stretch, or alter". | Ei tekstinä (vain kuvina sivulla). | Ei tekstinä. | Yhteisön kopio; virallinen lataus: <https://www.kimi.ai/resources/kimi-brand> | Tuotteen käyttöliittymä ei ole toimituksellista käyttöä, joten käyttö vaatii luvan. Kehys (1) ja muste (3) ovat muokkauksia. |
| Z.ai · Z | Ei löytynyt (z.ai/brand 404, zhipuai.cn ilman brändisivua). | – | – | – | – | Yhteisön kopio. | Ei julkaistua estettä. Tunnistava käyttö nojaa yleiseen tavaramerkkioikeuteen. |
| MiniMax | Ei löytynyt (minimax.io/brand ilman ohjeita). | – | – | – | – | Yhteisön kopio. | Kuten Z.ai. |
| Alibaba Cloud · Qwen | Ei löytynyt (tavaramerkkisivu ohjaa ei-löydy-sivulle). | – | – | – | – | Yhteisön kopio. | Kuten Z.ai. |
| DeepSeek · valas | Ei löytynyt (deepseek.com/brand 404). | – | – | – | – | Yhteisön kopio. | Kuten Z.ai. |
| xAI · Grok | <https://x.ai/legal/brand-guidelines> torjuu automaattisen lukijan, joten sitä ei luettu. Käyttöehtojen mukaan nimen tai logon käyttö vaatii luvan. | Ei luettu. | Ei luettu. | – | – | Yhteisön kopio. | Käyttö vaatii luvan. Sivu pitää lukea selaimessa ennen päätöstä. |

Yhteenveto: **yksikään julkaistu ehto ei anna kolmannen osapuolen tuotteelle
lupaa näyttää merkkiä ilman erillistä lupaa.** Neljä omistajaa (Anthropic,
OpenAI, Moonshot/Kimi, xAI) vaatii luvan nimenomaisesti, Googlen säännöt
ovat vain kumppaneille, ja neljä (Z.ai, MiniMax, Qwen, DeepSeek) ei julkaise
sääntöjä lainkaan. Palveluntarjoajan tunnistaminen sen merkillä
integraatiolistassa on yleinen käytäntö, mutta yksikään omistaja ei kirjoita
sitä sallituksi. Tähän ei ole tehty oikeudellista arviota.

## Suositus

**2 Rinnalla, brändivärein.** Se on ainoa suunta, joka pitää Jarin
valitseman kolmen kerroksen ajatuksen ja jättää logon koskemattomaksi kuten
Anthropic, OpenAI ja Kimi vaativat. Logo on täydessä koossaan, joten Claude
Spark, Blossom ja Gemini-tähti tunnistaa 16 px:n sirussakin, kun taas
Kehyksen sisällä (1) ne ovat 6–8 px:n täpliä. Taso ja ajattelu pysyvät
samana Kehyksenä kuin nyt, vain logon vieressä. Hinta on leveys: siru on
11 px leveämpi, ja valitsimen kuvakesarake on 40 px eikä 22 px.

Sanoin (3) on yksinkertaisin ja rauhallisin. Musteen värisenä se kuitenkin
rikkoo kahden omistajan värisääntöä, ja se luopuu tasosta ja ajattelusta
kuvakkeessa, jonka Jari valitsi edellisellä kierroksella. Kehyksessä (1) on
lähinnä nykyistä, mutta se rikkoo kolmen omistajan ehtoja eikä logoa
tunnista pienissä koissa.

Ennen toteutusta tarvitaan päätös luvista, koska yksikään suunta ei ole
sallittu ilman niitä. Ehdotan, että toteutus odottaa Anthropicin ja OpenAI:n
vastausta (ja Moonshotin, jos Kimi halutaan mukaan). Siihen asti
palveluntarjoajat, joilta ei ole lupaa, pitävät nykyisen alkuperäisen
kuvansa, eikä yhteisön kopioita viedä tuotantoon. Merkit, joiden omistaja
jakaa virallisen tiedoston, otetaan siitä.

## Mitä näkymä olettaa hostilta

Ei mitään uutta. Palveluntarjoaja tulee reitistä kuten
`modelGlyphProvider()` jo tekee, mutta sen taulukkoon tulee viisi
palveluntarjoajaa lisää: `kimi-coding`/`moonshotai*` → Moonshot, `zai*` →
Z.ai, `minimax*` → MiniMax, `qwen-token-plan*` → Qwen ja `xai` → xAI.
Nykyään nämä viisi piirtyvät tuntemattoman katkoviivaympyränä.
Asetusten reittirivit ja valitsimen reittiotsikot saavat merkin samasta
taulukosta. Logot olisivat SVG-tiedostoja `web/src/`-hakemistossa
lähdetietoineen, ei verkosta haettuja.

## Päätökset myöhempää tarkistusta varten

- **Merkiksi valittiin mallin brändin merkki, ei yhtiön.** Anthropicille
  Claude Spark eikä Anthropicin A-kirjain, Moonshotille Kimi ja xAI:lle
  Grok, koska mallit ovat Claude-, Kimi- ja Grok-malleja ja Jari pyysi
  "Clauden tähteä". Anthropic-API-avaimen rivillä Asetuksissa on siksi
  Claude Spark. Vaihtoehto oli yhtiön merkki API-avaimen rivillä.
- **Logon väri on kytkin, ei suunta.** Väri on eri kysymys kuin muoto, ja
  sen säännöt ovat eri omistajilla, joten jokaisen suunnan voi katsoa
  molemmilla väreillä. Oletus on brändi suunnissa 1 ja 2 ja muste
  suunnassa 3.
- **Korkea kontrasti piirtää aina musteella.** Brändiväri ei ole
  kontrastiväri, ja Qwenin ja DeepSeekin siniset jäävät tummalla taustalla
  alle luettavan. Seuraus on, että Claude Spark muuttaa väriä Korkeassa
  kontrastissa, mikä on Anthropicin ehtojen mukaan muutos.
- **Vihreä painike yksivärisenä kaikissa suunnissa**, kuten nyt.
- **Rinnalla-kehys on 22/32 logon korkeudesta** ja logosta 4/32 erillään.
  Isompi kehys kilpailisi logon kanssa, pienempi kadottaisi 16 px:ssä
  kolmion ja neliön eron.
- **Yhteisön kopiot (Lobe Icons, MIT) ovat kierroksessa** kahdeksalle
  merkille, koska OpenAI jakaa merkkinsä vain kuvina ja muut omistajat eivät
  jaa niitä lainkaan. Kimin virallisen latauksen olisi voinut hakea, mutta
  se ei muuta mitään, koska Kimin ehdot eivät salli tätä käyttöä ilman
  lupaa. Tiedostot ovat muuttamattomia, ja `logos/SOURCES.md` kertoo niiden
  alkuperän ja ehdot.
- **xAI:n brändiohjetta ei luettu**, koska sivu torjuu automaattiset
  lukijat. Se pitää lukea selaimessa ennen päätöstä.
- **Mallien nimet** Anthropicin ja OpenAI:n ulkopuolella (Kimi K2.5, GLM-5,
  MiniMax M2.5, Qwen3.5 Plus, Grok 5, Gemini 3 Pro, DeepSeek Chat) ovat
  esimerkkejä luettelon muodossa.

## Kysymykset

1. Rinnalla, Kehyksessä vai Sanoin?
2. Brändivärit vai muste? Muste on rauhallisempi, mutta Anthropic ja Kimi
   kieltävät värimuutoksen.
3. Pyydetäänkö lupaa (Anthropic, OpenAI, Moonshot, xAI) ennen toteutusta,
   ja mitä näytetään sille palveluntarjoajalle, jolta lupaa ei saada:
   nykyinen alkuperäinen kuva vai kirjainlaatta?
4. Mitä prototypoidaan seuraavaksi?

## Evidenssi

Gitin ulkopuolella `/var/tmp/agent-keep/provider-logos-in-model-icons/`:
`checks/` (check-roundin 84 kuvaa), `frames/` (jokainen suunta vaaleana,
tummana ja Korkeana kontrastina 1440 ja 390 px:n leveydellä: koko sivu,
merkit, säännöt, ruudut, siru ja valitsin, asetukset, 1280 ja 390 px:n
ikkunat) ja `offline.html` (rakennettu sivu).

## Toteutus: 2 Rinnalla

Yhdeksän palveluntarjoajan merkit näkyvät Malli-ruudussa, keskustelun
mallisirussa ja kirjoitusruudussa, mallivalitsimessa, Uusi keskustelu
-painikkeessa ja Asetukset › Tekoäly -näkymässä. Reitin otsikko ja
asetusrivi näyttävät pelkän merkin, koska niissä ei ole kyse yksittäisestä
mallista. Tuntemattomalle palveluntarjoajalle jää vanha katkoviivakuvake.
Logot ovat paikallisia SVG-tiedostoja lähde- ja ehtotietoineen.

### Decisions for later review

- Päivällä käytetään brändivärejä; OpenAI, Z.ai ja Grok seuraavat teemaa
  yksivärisinä. Yöllä myös Qwen ja DeepSeek käyttävät musteversiota:
  kierroksessa niiden siniset erottuivat heikosti. Kimin merkissä vain
  tumma runko vaihtuu valkoiseksi, sininen piste ei muutu.
- Korkeassa kontrastissa ja vihreässä Uusi keskustelu -painikkeessa
  käytetään kierroksen yksivärisiä merkkejä. Myös käyttöjärjestelmän
  pakotetuissa väreissä merkit käyttävät järjestelmän tekstiväriä.
- 390 px:ssä Malli-ruutu näyttää merkin 30 px:n kuvatilassa. Painike
  jättää kuvakkeen pois kuten kierroksessa. Keskustelun puhelinotsakkeen
  tietorivi jää tekstiksi; 16 px:n kuvake näkyy kirjoitusruudussa.
- Reittitunnus on ensisijainen: tuntemattoman reitin mallille ei arvata
  logoa pelkästä mallin nimestä. Jos vanhassa historiassa reitti puuttuu,
  nykyinen malliperheen nimestä tehtävä tunnistus säilyy.

### Tarkistus

Storybookin tuotantokomponenteista tarkistettiin yhdeksän merkin matriisi,
reittimerkit ja yksivärinen painike vaaleana, tummana ja korkeana kontrastina
1280 ja 390 px:ssä. Selaintestit kattavat työtilan otsakkeen, keskustelun
mallisirut, mallivalitsimen, asetusten oletusmallin ja yhteysrivit.
Asetusten jaetulle mallikentälle tarkistettiin myös Tilannekatsaus.
