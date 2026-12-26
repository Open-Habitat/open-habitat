# Agentin tarjoamat painikkeet · kierros 2: skripti ja agentin silmukka

Issue `agent-offered-buttons`. Akseli: **mitä tulos tekee agentin silmukalle**.
Painike ei koskaan aja mitään itse, vain ihmisen painallus ajaa.

## Vastaus kysymykseen "milloin se ajetaan, ja mistä agentti saa tietää?"

1. Se ajetaan heti, kun painat, sinun oikeuksillasi. Agentti ei aja sitä eikä
   sen tarvitse olla käynnissä.
2. Agentin silmukka ei huomaa painallusta. Yksinkertaisin painike on sama kuin
   kirjoittaisit kenttään `!./tarkista-linkit.sh`, ja se toimii jo tänään.
3. Komento, tuloste ja paluuarvo jäävät keskustelun historiaan. Agentti lukee ne,
   kun kirjoitat sille seuraavan kerran. Siihen asti mitään ei kulu.
4. Jos agentti on työssä, tulos ilmestyy sen historiaan vasta vuoron jälkeen. Edes
   kesken työn lähettämäsi viesti ei tuo tulosta mukanaan.
5. Uutta on siis vain, jos agentin halutaan saavan tieto **ilman viestiä**:
   suunnassa 2 tulos aloittaa vuoron, suunnassa 3 vuoro odottaa tulosta.

## Mitä kierros 1 ymmärsi väärin

Tarkistettu tiedostoista `internal/daemon/bash_linux.go`, `pi_bash_linux.go` ja
`guest_routes_linux.go` sekä Pi:n omasta RPC-ohjeesta ja koodista.

| Kierros 1 sanoi | Näin se on |
| --- | --- |
| Komennon ajaminen selaimesta ilman agentin vuoroa olisi uusi tapa käynnistää. | `!komento` tekee sen jo, keskustelun kansiossa ja ihmisen omana käyttäjänä. |
| Suuntaa 2 ei pidä tehdä ilman estoa. | Esto tarvitaan vain, jos Habitat *lupaa* rajan. Jos painike näyttää koko komennon eikä lupaa mitään, se on yhtä turvallinen kuin sama komento kirjoitettuna. |
| Agentti ei näe tulosta, ennen kuin sen lähettää. | Tulos on jo agentin historiassa, ja se menee mallille seuraavan viestin mukana. `!!` jättää sen pois. |
| Painikkeelle tarvitaan uusi tallenne. | Tarjous voi olla merkintä keskustelun omassa historiassa, kuten avoin kysymys (`oh-open-question`) on jo. |
| Tuloksen näkyminen kutsutuille vaatisi uuden luvan. | Kutsutut näkevät `!`-komennon tuloksen jo nyt, kun se on valmis. `!!`-tulosta he eivät näe. Ajaa he eivät voi. |

**Oikeasti uutta** on kolme asiaa: itse tarjous (agentti ehdottaa nimeä ja
komentoa), sen elinikä (milloin se poistuu) ja mahdollinen raja sille, mitä
skripti saa tehdä. Suunnissa 2 ja 3 uutta on lisäksi se, miten tulos menee
agentille.

Yksi ero kirjoittamiseen jää: kirjoittaessa ihminen tietää, mitä kirjoittaa,
mutta painikkeen komennon on kirjoittanut agentti. Siksi koko komento on aina
näkyvissä eikä sitä katkaista. Skriptin sisältöä se ei kerro. Sekin pätee
kirjoitettuun komentoon.

## Suunnat

| | **1 Jää** | **2 Herättää** | **3 Odottaa** |
| --- | --- | --- | --- |
| Mitä tulos tekee | Jää keskusteluun. | Epäonnistunut aloittaa vuoron heti. Onnistunut vain merkitään painikkeeseen. | Vastaa agentin odotukseen, ja sama työ jatkuu. |
| Missä painike on | Kentän yllä | Kentän yllä | Keskustelun lopussa agentin sanojen alla |
| Mitä maksaa käyttäjälle | Ei mitään, ennen kuin kirjoitat | Vuoro jokaisesta viasta | Jatko jokaisesta painalluksesta |
| Agentti on työssä | Tulos odottaa vuoron loppua ja viestiäsi | Vika menee agentille työn seuraavassa välissä | Ei voi olla työssä, koska se odottaa |
| Agentti lepää | Mikään ei käynnisty | Vika aloittaa vuoron | Odotus on jo ohi |
| Keskustelu on pysäytetty | Pi käynnistyy ajamaan komennon, vuoroa ei tule | Samoin, mutta vika aloittaa vuoron | Painike on kuollut. Agenttia voi pyytää jatkamaan |
| Viisi painallusta | Agentti lukee kaikki viisi | Onnistuneista ei mitään. Vioista viimeisin, jos agentti on työssä | Viisi erillistä odotusta ja jatkoa |
| Pitkä tuloste | Mallille menee loppu, enintään 2 000 riviä tai 50 kt | Sama | Sama |
| Et paina koskaan | Agentti ei tiedä | Agentti ei tiedä | Työ seisoo, kunnes painat, kirjoitat, ohitat tai pysäytät |
| Milloin oikea | Teet itse työtä agentin vieressä | Haluat, että viat korjataan kysymättä | Agentti tarvitsee tuloksen voidakseen jatkaa |
| Mitä toteutus maksaa | Tarjous, sen poisto ja rivi kentän yllä. Ajo ja tulos ovat valmiina. | Edellinen sekä sääntö, vuoron aloitus, jono ja viimeisimmän valinta | Oma työkalu, joka pitää vuoron auki, sekä sen katkeaminen, ohitus ja jatko |

**Skriptin kaatuminen ja löytynyt vika.** Habitat näkee vain paluuarvon. Molemmat
ovat sille "paluuarvo ei ole nolla", ja eron näkee tulosteesta. Näkymä ei siksi
väitä muuta. Suunnassa 2 kumpikin herättää agentin, joka erottaa ne lukemalla ja
korjaa tarvittaessa skriptin. Skripti, joka löytää vian mutta palauttaa nollan, ei
herätä ketään, joten agentille pitää ohjeistaa paluuarvo.

**Huomenna.** Komento ajaa sen, mitä tiedostossa silloin on. Painike ei huomaa
muutosta eikä väitä huomaavansa. Aamu-hetkessä sivu on siirretty ja skripti
kaatuu. Suunnassa 3 agentti on odottanut koko yön. Odotus ei kuluta kiintiötä,
mutta jatko voi maksaa enemmän, koska mallin välimuisti on ehtinyt vanhentua.

**Pysäytys.** Pysäytetty ajo ei herätä agenttia, koska pysäyttäjä tietää siitä jo.
Suunnassa 1 se jää historiaan, ja suunnassa 3 agentti odottaa edelleen. Painikkeen
vieressä on oma Pysäytä, koska kentän Stop pysäyttää agentin, kun se on työssä.

**Jaettu.** Kutsuttu ei voi ajaa. Suunnassa 2 hän näkee vain agentille menneet
tulokset, jos onnistuneet ajetaan `!!`-tavalla kuten alla.

## Suositus

**Suunta 1**, eli kierroksen 1 Skripti yksinkertaisimmillaan. Se vastaa hetkeen, josta painike lähti: ihminen tekee itse ja
tarkistaa usein. Se ei muuta agentin silmukkaa lainkaan, joten kysymykseen on yhden
lauseen vastaus, joka mahtuu painikkeen alle. Vian jälkeen kirjoitat "korjaa", ja
agentti tietää jo mitä.

Suunta 2 on luonteva jatko samaan painikkeeseen, jos "korjaa" alkaa toistua.
Suuntaa 3 en tekisi painikkeena: odottava agentti seisottaa muun työn, ja agentin
tavallinen kysymys riittää, koska ihminen voi ajaa komennon ja vastata.

## Pienin hyödyllinen ensiversio

- Agentti voi tarjota nimen ja yhden komennon. Kentän yllä on enintään kolme
  tarjousta, ja sama nimi korvaa edellisen.
- Painikkeessa on nimi, koko komento ja lause "Agentti lukee tuloksen, kun
  kirjoitat sille".
- Painallus lähettää saman pyynnön kuin `!komento`. Tuloskortti, pysäytys ja
  pysäytetyn keskustelun käynnistys ovat valmiina.
- Agentti voi pyytää, että painallus vie komennon vain kenttään (julkaisu). Se on
  mukavuus eikä turva, koska agentti päättää siitä. Turva on näkyvä komento.
- Tarjous kuuluu keskusteluun. Se poistuu, kun poistat sen tai agentti peruu sen.
- Ei hiekkalaatikkoa eikä lupausta rajoista. Näkymä sanoo vain: "Ajetaan sinun
  oikeuksillasi, kuten itse kirjoittamasi komento."

Viisi painallusta tarkoittaa viittä tulostetta agentin kontekstissa. Pitkillä
tulosteilla se maksaa. Ensiversio hyväksyy sen, koska kirjoitettu komento toimii
samoin.

## Mitä suunta 2 vaatisi lisää

Pi päättää jo ajon alussa, näkeekö malli tuloksen. Siksi komento ajettaisiin
`!!`-tavalla, ja epäonnistuneen tulos lähetettäisiin agentille erikseen. Vuoron
aloittamiseen on jo keino: agentin omat taustaprosessit herättävät sen säännöllä
`onFailure: turn`. Uutta on, että **painallus voi aloittaa kiintiötä kuluttavan
vuoron**, joten sen pitää lukea painikkeessa ennen painallusta. Lauseen kirjoittaa
Habitat säännöstä, ei agentti. Prototyyppi piilottaa onnistuneet ajot
keskustelusta. Pi:n historiassa ne olisivat silti.

## Mitä ylläpitäjän pitää päättää

1. Tehdäänkö suunnan 1 ensiversio, vai jätetäänkö idea tähän?
2. Riittääkö ensiversioon koko komennon näyttäminen ilman hiekkalaatikkoa?
   (Suositus: kyllä.)
3. Saako painallus joskus aloittaa agentin vuoron, jos se lukee painikkeessa?
   (Suositus: vasta, kun ensiversiota on käytetty.)
4. Kuuluuko painike keskusteluun? (Suositus: kyllä. Kierros 1 näytti työtilan,
   mutta tulos menee aina yhden keskustelun agentille.)

## Mikä on tuotannosta

Tuotannon osia ovat kuori, sivupalkki, yläpalkki, viestit, kenttä ja sen
`!`-tila sekä komennon tuloskortti. Kierroksen omia ovat rivi kentän yllä,
odotuskortti, lause tuloskortin alla ja sivun reunassa agentin silmukka, joka ei
kuulu tuotteeseen. "Agentti luki" -ruudun teksti on siinä muodossa, jossa Pi antaa
tuloksen mallille. Mitään ei oikeasti ajeta, ja ajat on lyhennetty. Agentin työ
näkyy yhtenä rivinä. Sisältö on keksittyä. Puhelinkuva leveällä näytöllä ei ole
upotettu sivu.

## Rakentaminen ja tarkistus

```sh
round=rounds/2026-12-26-agentin-painikkeet-2
cd design-system/prototypes
node build-round.mjs "$round"
export PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright
node check-round.mjs "$round" --out <kuvahakemisto>
node "$round/check-view.mjs" dist/${round#rounds/}/offline.html <toinen hakemisto>
```

`?v=1…3` valitsee suunnan ja `&at=evening|publish|work|stopped|morning|shared`
hetken. `check-view.mjs` avaa sivun eristetyssä kehyksessä Habitatin
sisältökäytännöllä, vaaleana ja tummana, 1280 ja 390 pikselin levyisenä, kulkee
tarinat ja painaa jokaista ohjainta joka hetkessä.
