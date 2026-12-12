# Tulokset

## Kierros 1 (12.12.2026): AI-valinta käyttöönotossa

Prototyyppi: `design-system/prototypes/rounds/2026-12-12-mallien-maailma-1/`
(rakennus ja tarkistus kierroksen `NOTES.md`:ssä). Yksi alue kahdelta
puolelta: ylläpitäjän Käyttöönotto › AI-tili ja uuden henkilön AI-vaihe.
Ylläpitäjän muutos näkyy heti, kun näkymäksi vaihtaa Uuden henkilön.

Tilanteet (Palvelin-valinta): Manner-Kiina ja kiinalaiset mallit, Eurooppa ja
länsimaiset mallit, Eurooppa ja molemmat, Manner-Kiina ja sivuston
Kimi (Moonshot) -avain Manner-Kiinan tililtä. Jokaisessa on näkymä
Ylläpitäjä ja Uusi henkilö (mitään ei ole kytketty). Puhelin ja työpöytä,
vaalea ja tumma, suomeksi.

**Kaikissa suunnissa samat (sovittu, ei avattu uudelleen):** henkilön
lista ryhmitellään maksutavan mukaan (Tilaus / API-avain · maksu käytön
mukaan); kaksi aluetta samoilla rajoilla joka palvelulle (Maailma /
Manner-Kiina, Qwenilla Singapore / Peking), Manner-Kiinan palvelimella
Manner-Kiina valmiina; yhdysvaltalaiset palvelut taitettuina "Ei
saatavilla Manner-Kiinassa"; Kimi Code on tilaus avaimella ja sen
vuorovaikutteisen käytön raja näkyy; SuperGrok- ja Google AI Pro -tilauksia
ei tarjota ja syy näkyy; ei hintoja, vain kuka laskuttaa ja linkki palvelun
sivulle. Sivuston avain ohittaa henkilön AI-vaiheen kuten nyt.

**Akseli: kuka päättää mallien maailman ja missä kohdassa.**

1. **Maailma** (Maailma ensin). Ylläpitäjän AI-tili-asetus alkaa kahdella
   kysymyksellä: palvelimen sijainti ja Mallit (Kiinalaiset / Länsimaiset /
   Molemmat). Valinta rajaa kaiken sen jälkeen (tavan, oletuksen ja
   sivuston avaimen palvelut), ja Manner-Kiinassa vain kiinalaiset ovat
   mahdollisia, syy näkyvissä.
2. **Ryhmät** (Kaksi ryhmää). Uutta kysymystä ei tule: nykyinen tarjonta
   muuttuu kahdeksi palveluryhmäksi, Kiinalaiset ja Länsimaiset palvelut,
   jotka ylläpitäjä kytkee päälle kokonaan tai palvelu kerrallaan
   (Oletus-tavalla jokaisella on Ehdotus-valinta). Kiinalaisten tilien alue
   Manner-Kiina tarkoittaa Kiinassa olevaa palvelinta ja taittaa
   länsimaiset.
3. **Alue** (Alue päättää). Ylläpitäjä kertoo vain, missä palvelin on
   (palvelimen yleinen asetus, ei käyttöönoton); kaikki palvelut ovat
   tarjolla, Manner-Kiinassa kiinalaiset ensin ja yhdysvaltalaiset
   taitettuina, muualla länsimaiset ensin. "Vain länsimaiset" ei ole
   ilmaistavissa; lähin on nykyinen oletusehdotus (ChatGPT ja muut linkin
   takana).
4. **Henkilö** (Henkilö valitsee). Ylläpitäjä kertoo palvelimen sijainnin;
   uusi henkilö näkee AI-vaiheen alussa kaksi korttia, Kiinalaiset mallit ja
   Länsimaiset mallit, ja sen jälkeen vain valitun maailman palvelut.
   Manner-Kiinan palvelimella korttia ei näytetä, vaan lista on suoraan
   kiinalainen.

**Mitä kukin olettaa hostilta.** Kaikki neljä tarvitsevat rekisterin
(`ai-provider-registry`): `ai_account.offer` ei enää ole viiden kohdan
enum vaan mikä tahansa rekisterin reitti, ja sivuston avain voi olla minkä
tahansa API-avainreitin avain alueineen. Nykyinen `key_provider` ja avaimen
muoto `^sk-…` eivät riitä (xAI:n `xai-` ja Geminin avain eivät käy), ja
`site_key` tarvitsee alueen (`moonshotai-cn` vs. `moonshotai`).

- *Maailma:* `ai_account.world: cn | west | both` (uusi kenttä) ja
  palvelimen sijainti. Kierros näyttää sijainnin AI-tili-asetuksessa;
  toteutuksessa sen paikka on palvelimen yleinen asetus (ks. suositus).
  Palvelin hylkää ristiriidan (west tai both + Manner-Kiina, oletus tai
  sivuston avain toisesta maailmasta).
- *Ryhmät:* `ai_account.offered: [reitti…]` (tarjottujen joukko enumin
  sijaan) ja `suggested`, sekä kiinalaisten tilien alue, josta Manner-Kiinan
  palvelin päätellään. Ei erillistä sijaintiasetusta, mikä on samalla tämän
  suunnan heikkous: sijainti on tosiasiassa koko palvelimen asia
  (Asetukset › Tekoäly, mallivalitsin).
- *Alue:* vain palvelimen sijainti (`region: global | mainland_china`,
  palvelimen asetus, jota myös Asetukset › Tekoäly ja mallivalitsin
  lukevat). `ai_account` säilyy nykyisen mallisena laajennetulla
  reittilistalla.
- *Henkilö:* sama palvelimen sijainti; `ai_account.offer` vain `all` tai
  `site_key` (oletus katoaa, koska se ristiriitaisi henkilön valitseman
  maailman kanssa). Henkilön valinta ei tallennu mihinkään; se vain suodattaa
  näkymää.

**Suositus: Maailma, sijainti palvelimen asetukseksi.** Se on ainoa
suunta, joka sanoo suoraan sen, mitä Jari pyysi ("ajetaan tätä kiinalaisilla
malleilla"), yhdellä valinnalla, jonka vaikutus näkyy heti henkilön puolella
ja reitin vihjeessä. Ryhmät ilmaisee saman mutta kahdellatoista
valintaruudulla, ja sen alueen päättely kiinalaisten tilien kautta on
epäsuora. Alue ei pysty sanomaan "vain länsimaiset". Henkilö siirtää
valinnan sille, joka vähiten tietää, mitä palvelimella kannattaa käyttää,
ja lisää jokaiselle uudelle henkilölle yhden kysymyksen. Alueen suunnasta
kannattaa ottaa sijainnin paikka: palvelimen yleinen asetus, koska se
koskee myös Asetukset › Tekoäly -sivua ja mallivalitsinta eikä vain
käyttöönottoa.

**Kysymys Jarille.** Valitsetko Maailman (suositus) vai jonkin muun suunnan?
Jos Maailma: onko maailma vain käyttöönoton oletus, vai koko palvelimen
rajaus, jolloin Asetukset › Tekoäly ja mallivalitsin eivät tarjoa toisen
maailman palveluita lainkaan? Ehdotan seuraavaksi prototyypiksi juuri tätä:
palvelimen sijainti ja mallien maailma palvelimen asetuksina, ja miltä
Asetukset › Tekoäly (Pikavalinnat) näyttää henkilölle, kun maailma on
rajattu, kahtena suuntana (oletus / rajaus).

**Päätökset myöhempää tarkistusta varten:**

- *Länsimaiset = yhdysvaltalaiset.* Rekisterissä ei ole eurooppalaista
  palvelua, joten Länsimaiset ovat ChatGPT, Claude, OpenAI, Anthropic,
  Gemini ja xAI. Vaihtoehto: oma ryhmä eurooppalaiselle palvelulle (esim.
  Mistral), kun sellainen tulee rekisteriin.
- *Maailmassa toisen maailman palvelut piilotetaan kokonaan* eikä niitä
  taiteta, koska ylläpitäjä rajasi ne pois itse. Taitto jää
  Manner-Kiinan palvelimen saatavuussyyksi muissa suunnissa.
- *Sivuston avaimeksi käy vain API-avainreitti*, ei tilaus eikä Kimi Code
  (henkilökohtainen käyttö Kimin ehdoissa). Maailma-suunnassa avaimen
  palvelut rajataan valittuun maailmaan; maailman vaihto poistaa toisen
  maailman avaimen.
- *Sivuston avaimen henkilönäkymä.* Tuotannossa AI-vaihe ohitetaan
  sanatta. Kierros näyttää seuraavan vaiheen (Ohjeet agentille) alussa
  kortin, joka kertoo palvelimen yhteisen avaimen, sen alueen, mallit ja
  sen, että palvelu laskuttaa ylläpitäjää. Vaihtoehto: ei mitään, kuten
  nyt. Sama kaikissa suunnissa.
- *Henkilö-suunnassa ei ole Oletus-tapaa* (vain Henkilö valitsee ja
  Sivuston avain), koska oletus ristiriitaisi henkilön valitseman
  maailman kanssa.
- *Ryhmät-suunnassa tyhjä tarjonta* varoittaa ("Henkilö ei pääse
  AI-vaiheen ohi") mutta ei estä tallennusta; tuotannossa palvelin
  hylkäisi sen.
- *Englannin kieli puuttuu.* Yhteisessä TSX-kierroksen pohjassa ei ole
  kielivalitsinta, ja tuotannon tekstit ovat kierroksen omia; kierros on
  vain suomeksi.
- *Suuntien nimet valitsimessa yhdellä sanalla* (Maailma, Ryhmät, Alue,
  Henkilö), koska neljä pidempää nimeä rivittyi 390 pikselin valitsimessa.

**Tarkistus.** `build-round.mjs` ja `check-round.mjs`: 96 kuvaa, neljä
suuntaa vaaleana ja tummana 1440 ja 390 pikselissä, jokaisen suunnan
klikkauslista, ei vaakavieritystä eikä konsolivirheitä. Lisäksi
kertakäyttöinen semanttinen tarkistus (30 kohtaa, ei repossa): esimerkiksi
Maailmassa Länsimaiset on pois käytöstä Manner-Kiinassa, henkilö ei näe
ChatGPT:tä eikä taittoa, sivuston avaimen dialogi tarjoaa vain kiinalaisia
avaimia ja avaimen jälkeen henkilö näkee avainkortin; Ryhmissä kiinalaisen
ryhmän kytkentä tuo GLM:n henkilölle; Alueessa länsimaiset ovat ensin
Euroopassa; Henkilössä lista odottaa maailman valintaa. Kuvat:
`/var/tmp/agent-keep/proto-onboarding-model-world/round-1/` (ei repossa).

## Kierros 2 (12.12.2026): oletus vai rajaus

Prototyyppi: `design-system/prototypes/rounds/2026-12-12-mallien-maailma-2/`
(rakennus ja tarkistus kierroksen `NOTES.md`:ssä). Kierroksessa 1 Jari
valitsi Maailman. Tämä kierros vastaa sen jättämään kysymykseen: onko
mallien maailma vain käyttöönoton oletus vai koko palvelimen rajaus?

Molemmissa suunnissa on samat neljä näkymää (Näkymä-valinta), ja
tallennettu asetus näkyy heti kaikissa:

- *Ylläpitäjä · Palvelin*: Palvelimen ylläpito › Palvelin › Tekoäly
  palvelimella. Sijainti (Manner-Kiina / Muu maailma) ja Mallit
  (Kiinalaiset / Länsimaiset / Molemmat). Manner-Kiinassa vain kiinalaiset
  ovat mahdollisia, ja syy näkyy. Kohta "Mitä valinta tekee" kertoo
  suunnan vaikutuksen. Muutos tulee voimaan vasta Tallenna-painikkeella, ja
  ennen sitä näkyy "Vaikutus nykyisiin henkilöihin": ketkä ovat kytkeneet
  palveluita, jotka jäävät valinnan ulkopuolelle, mitä palveluita ne ovat
  ja mitä niille tapahtuu.
- *Ylläpitäjä · Käyttöönotto*: AI-tilin asetus alkaa palvelimen asetuksen
  yhteenvedolla ("Muu maailma · länsimaiset mallit"), ja linkki "Muuta
  kohdassa Palvelin" vie asetukseen. Sijainti ja maailma eivät siis enää
  ole käyttöönoton sisällä, kuten kierros 1 suositti. Tapa (Henkilö
  valitsee / Oletus / Sivuston avain) tarjoaa vain palvelimen maailman
  palveluita.
- *Henkilö · Tekoäly*: Asetukset › Tekoäly Pikavalintoina.
- *Henkilö · Mallivalitsin*: uuden keskustelun valitsin Yksi listana.

Palvelimet: Manner-Kiina ja kiinalaiset, Eurooppa ja länsimaiset,
Eurooppa ja molemmat. Puhelin ja työpöytä, vaalea ja tumma, suomeksi.
Esimerkkihenkilö on kytkenyt kummankin maailman palveluita ennen kuin
maailma asetettiin (esimerkiksi DeepSeek-avain länsimaisella palvelimella,
ja se on yhä valittuna mallina). Kimi Code ja Qwen Token Plan puuttuvat:
rekisterin osan 1 päätöksen mukaan ne ovat vain vuorovaikutteiseen
käyttöön eivätkä vielä näy Asetuksissa.

**Akseli: kuinka pitkälle palvelimen mallien maailma ulottuu.**

1. **Oletus.** Sijainti ja maailma ovat palvelimen asetuksia. Ne rajaavat
   käyttöönoton ja järjestävät muun tarjonnan. Asetukset › Tekoäly
   näyttää palvelimen maailman palvelut ensin. Toisen maailman palvelut ovat
   ryhmän lopussa taitettuina ("Muut palvelut, kiinalaiset (2): GLM Coding
   Plan, MiniMax M Plan"), ja taiton sisällä on syy: ylläpitäjä on valinnut
   länsimaiset, mutta nämä voi kytkeä omalla tilillä ja palvelu laskuttaa
   sinua. Kytketty toisen maailman palvelu on tavallinen rivi merkinnällä
   "Palvelimen valinnan ulkopuolelta", ja mallivalitsin näyttää kaiken
   kytketyn palvelimen maailma ensin. Kun ylläpitäjä vaihtaa maailmaa,
   mikään kytketty ei lakkaa toimimasta.
2. **Rajaus.** Maailma rajaa koko palvelimen. Asetukset › Tekoäly ja
   mallivalitsin eivät tarjoa toista maailmaa lainkaan: siitä ei ole
   taittoa eikä pikavalintaa. Sivun alussa on kehystetty rivi: "Tällä
   palvelimella käytetään vain länsimaisia malleja. Rajauksesta päättää
   palvelimen ylläpitäjä; kysy häneltä, jos tarvitset muita." Aiemmin
   kytketty toisen maailman palvelu jää riviksi merkinnällä "Rajattu pois
   tältä palvelimelta. Habitat ei käytä tätä; tunnus on yhä Pi:ssäsi, ja
   voit poistaa sen", ja sen ainoa toiminto on Poista. Mallivalitsin
   piilottaa sen ja kertoo listan lopussa, mikä on rajattu ja kuka
   päättää. Jos valittuna on rajattu malli, valitsin pyytää valitsemaan
   toisen, Valitse on pois käytöstä ja kentän pilleri sanoo "Ei mallia".
   Ylläpitäjän sivulla kerrotaan suoraan, että rajaus koskee Habitatia
   eikä henkilön omaa Pi:tä pääteyhteydellä.

**Mitä kumpikin olettaa hostilta.** Molemmat tarvitsevat palvelimen
asetuksen `region: global | mainland_china` ja `world: cn | west | both`.
Gateway pitää sen, kuten nykyisen käyttöönottoasetuksen, ja se tulee
henkilön selaimelle vain luettavana palvelinnäkymän kautta. Tästä seuraa
muutos `contracts/v1`:een. Käyttöönoton `ai_account` lukee asetuksen, ja
palvelin hylkää tavan, oletuksen tai sivuston avaimen, joka on toisesta
maailmasta (kierroksen 1 linja). Rekisterissä on joka reitille "Yhdysvaltain
palvelu kyllä/ei", ja siitä maailma päätellään.

- *Oletus* ei tarvitse muuta. Asetusten ja valitsimen järjestys ja taitto
  ovat selaimen esitystä samasta asetuksesta. Daemon ei tarvitse tietoa
  maailmasta, koska mikään ei esty.
- *Rajaus* tarvitsee lisäksi kohdan, joka panee rajauksen täytäntöön
  muuallakin kuin selaimen listoissa: keskustelun seuraava vuoro, ajastukset
  ja taustaworkerit eivät saa käyttää rajattua reittiä. Daemon ajaa
  henkilönä eikä luota gatewayn väitteisiin, joten se tarvitsee palvelimen
  maailman luotettavasta lähteestä, esimerkiksi rootin omistamasta,
  kaikkien luettavasta asetustiedostosta. Se on uusi tietovirta
  auktoriteettien välillä, ja sellainen päätetään issuessa tai ADR:ssä
  ennen koodia. Rajaus ei silti pysäytä henkilön omaa Pi:tä pääteyhteydellä,
  koska tunnukset ovat hänen kotihakemistossaan, eikä ylläpitäjällä ole
  (eikä pidä olla) valtaa poistaa niitä. Todellinen raja olisi verkon
  tasolla (palvelimen palomuuri), siis operaattorin asia tuotteen
  ulkopuolella.
- *Vaikutus nykyisiin henkilöihin* -lista, sellaisena kuin kierros sen
  näyttää (nimet ja palvelut), edellyttää, että ylläpitäjä näkee, mitkä
  tarjoajat kunkin henkilön Pi:ssä on kytketty. Nykyään gateway ei tiedä
  sitä, ja tieto on henkilön kotihakemistossa. Kunkin daemonin pitäisi
  raportoida tarjoaja-id:nsä (ei avaimia) ylläpitäjälle. Tämäkin on
  auktoriteetin muutos.

**Suositus: Oletus, toteutettuna ilman henkilökohtaista vaikutuslistaa.**
Jari pyysi, että palvelin voidaan ajaa kiinalaisilla tai länsimaisilla
malleilla. Oletus toteuttaa sen siinä kohdassa, jossa valinta tehdään:
uusi henkilö näkee käyttöönotossa vain palvelimen maailman, ja Asetukset
sekä valitsin järjestävät sen ensin. Rajaus lupaa enemmän kuin tuote voi
pitää. Ylläpitäjä ei voi poistaa henkilön tunnuksia, eikä pääteyhteydellä
ajettu Pi tiedä Habitatin rajauksesta, joten raja koskee vain selainta.
Silti se vaatisi uuden tietovirran gatewayn asetuksesta daemonille
ajastusten ja vuorojen estämiseksi. Rajaus maksaa lisäksi käyttäjälle:
henkilö, jolla on jo toimiva DeepSeek-avain, menettää mallinsa
ylläpitäjän yhdellä valinnalla, ja keskustelut sekä ajastukset pysähtyvät
odottamaan uutta valintaa. Oletuksessa maailman vaihto ei riko mitään,
joten ylläpitäjä ei tarvitse listaa siitä, kenen kytkennät jäävät
valinnan ulkopuolelle. Yleinen lause ("Jo kytketyt palvelut säilyvät ja
toimivat; uudet henkilöt eivät näe niitä käyttöönotossa") riittää, eikä
tarvita tietoa, joka ylittäisi Unix-käyttäjien rajan.

Jos pilottiasennuksella on aito vaatimus, että dataa ei saa lähteä toisen
maailman palveluille, oikea työkalu on palvelimen verkkosääntö. Rajauksen
näkymät (kehystetty rivi, "Rajattu"-merkintä, valitsimen huomautus)
voidaan silloin lisätä saman asetuksen päälle omana issuenaan ja omalla
ADR:llään.

**Kysymys Jarille.** Valitsetko Oletuksen (suositus) vai Rajauksen? Jos
Oletuksen, ehdotan seuraavaksi käyttöönoton toteutusta
`ai-provider-registry`:n osana 4: palvelimen sijainti ja maailma
palvelimen asetuksena (sopimus, gateway, `open-habitat admin`), Käyttöönotto
› AI-tili kierroksen 1 Maailman mukaan, mutta sijainti ja maailma
yhteenvetona linkin takana, sekä Asetusten ja valitsimen järjestys ja
taitto, kun osat 2 ja 3 ovat laskeutuneet. Jos Rajauksen, sen
täytäntöönpano (daemon lukee maailman, ajastukset ja vuorot estyvät)
kirjataan ensin ADR:nä.

**Päätökset myöhempää tarkistusta varten:**

- *Asetuksen paikka on Palvelimen ylläpito › Palvelin* (uusi sivu, jossa
  palvelimen nimi ja Tekoäly palvelimella). Vaihtoehto: osio nykyiselle
  ylläpidon sivulle. Valitsin uuden sivun, koska asetus koskee koko
  palvelinta, ja käyttöönoton yhteenveto tarvitsee kohteen, johon linkittää.
- *Muutos vaatii Tallenna-painikkeen* ja näyttää vaikutuksen ensin, toisin
  kuin käyttöönoton asetukset, jotka tallentuvat heti. Maailman vaihto
  koskee kaikkia, ei vain seuraavaa uutta henkilöä, joten vaikutus näytetään
  ennen tallennusta.
- *Vaikutuslista nimillä* näkyy kierroksessa kummassakin suunnassa, jotta
  Jari näkee, mitä se kertoisi. Toteutukseen sitä ei suositella ilman
  auktoriteettipäätöstä (ks. yllä). Vaihtoehto: yleinen lause.
- *Henkilö näkee päättäjän roolina* ("palvelimen ylläpitäjä"), ei nimeltä,
  koska ylläpitäjien nimet eivät nyt näy henkilöille. Vaihtoehto:
  ylläpitäjän nimi ja yhteystieto.
- *Rajauksessa kytketty rajattu palvelu näkyy Asetuksissa eikä piiloudu*
  (vain Poista), jotta henkilö tietää, että tunnus on yhä hänen Pi:ssään.
  Vaihtoehto: piilottaa kokonaan.
- *Rajauksessa rajattu valittu malli* estää Valitse-painikkeen ja pyytää
  valitsemaan toisen. Keskustelu tai ajastus, jonka malli on rajattu,
  pyytäisi samaa ennen seuraavaa vuoroa. Vaihtoehto: vaihtaa
  automaattisesti palvelimen maailman ensimmäiseen malliin, mutta
  hiljainen mallinvaihto muuttaisi työn tulosta kertomatta.
- *Oletuksessa toisen maailman taitto on ryhmäkohtainen* (Tilaukset ja
  API-avaimet erikseen), kuten Manner-Kiinan taitto kierroksessa 2.
  Vaihtoehto: yksi yhteinen taitto sivun lopussa.
- *Manner-Kiinan palvelimella yhdysvaltalaiset* käsitellään kuten
  rekisterin kierroksessa 2 ("Ei saatavilla Manner-Kiinassa" taitettuna,
  kytketty rivi "Ei toimi tältä palvelimelta"). Rajauksessa taittoa ei
  näytetä, koska palvelin on rajattu kiinalaisiin muutenkin.
- *Kimi Code ja Qwen Token Plan* puuttuvat Asetuksista ja valitsimen
  tyhjästä tilasta rekisterin osan 1 linjan mukaan. Kuvaus "GLM, Kimi,
  MiniMax, Qwen ja DeepSeek" mainitsee Qwenin, koska se on rekisterissä.
- *Kierros on vain suomeksi*, samasta syystä kuin kierros 1.

**Tarkistus.** `build-round.mjs` ja `check-round.mjs`: 92 kuvaa, kaksi
suuntaa vaaleana ja tummana 1440 ja 390 pikselissä, kummankin suunnan
klikkauslista, ei vaakavieritystä eikä konsolivirheitä. Lisäksi tehtiin
kertakäyttöinen semanttinen tarkistus (16 kohtaa, ei repossa).
Oletuksessa kiinalaiset tilaukset ovat taitettuina, DeepSeek-rivi toimii
ja näkyy valitsimessa. Rajauksessa taittoa ja GLM-pikavalintaa ei ole,
DeepSeek on "Rajattu" ilman Vaihda-painiketta, valitsin piilottaa sen,
näyttää rajatun valinnan varoituksen ja Valitse on pois käytöstä.
Maailman vaihto kiinalaiseksi nimeää vaikutuksen henkilöt ja kääntää
valitsimen. Käyttöönoton yhteenveto seuraa asetusta, ja sen linkki vie
asetukseen. Manner-Kiinassa Länsimaiset on pois käytöstä. Kuvat:
`/var/tmp/agent-keep/proto-onboarding-model-world/round-2/` (PNG, ei
repossa; AVIF-muunnin hyväksyy vain repon hakemistot).
