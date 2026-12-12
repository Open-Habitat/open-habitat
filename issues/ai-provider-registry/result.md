# Tulokset

## Kierros 1 (28.11.2026)

Tutkimus: [research.md](research.md). Prototyyppi:
`design-system/prototypes/rounds/2026-11-28-ai-palveluntarjoajat-1/`
(rakennus ja tarkistus kierroksen `NOTES.md`:ssä).

**Akseli:** miten kolmetoista reittiä ryhmitellään luettaviksi.

- **Maksutavan mukaan.** Asetukset › Tekoäly säilyttää otsikot Tilaukset ja
  API-avaimet; coding plan (GLM, MiniMax, Qwen) on tilaus, jonka rivillä on
  merkki "Tilaus avaimella". Lisäysikkuna on haettava lista kolmessa
  ryhmässä (kirjaudu tilauksella / coding plan / käyttöpohjainen avain).
  Mallivalitsimessa nykyinen viisikohtainen painikerivi korvautuu
  Reitti-pudotusvalikolla, jossa on vain kytketyt reitit ryhmiteltyinä.
- **Palvelun mukaan.** Asetuksissa yksi rivi palvelua kohden ja sen alla sen
  kytkennät. Lisäysikkuna näyttää yhdeksän palvelua kahdessa ryhmässä
  (kansainväliset, kiinalaiset); palvelun sisällä valitaan tapa ja alue.
  Mallivalitsin näyttää kaikkien kytkettyjen palveluiden mallit otsikoittain
  ilman reitin valintaa.

**Molemmissa samat:** alue (Maailma / Manner-Kiina, Qwenilla Singapore /
Peking) valitaan ennen avainta ja näyttää Pi:n tarjoaja-id:n; Qwenin
henkilö- ja tiimipaketti on oma valinta; Habitat ei näytä hintoja, vain kuka
laskuttaa ja linkin palvelun sivulle; Google on vain avaimena ja syy
kerrotaan; Kimi Code ja SuperGrok kirjautuvat laitekoodilla kuten ChatGPT;
ylläpitäjä asettaa palvelimen alueen, ja Kiina-palvelimella käyttöönotto
nostaa alueella toimivat palvelut ensin, ehdottaa GLM:ää ja taittaa
yhdysvaltalaiset ryhmään "Ei saatavilla Manner-Kiinassa"; palvelimen avain
voi olla mikä tahansa avainreitti alueineen.

**Mitä näkymä olettaa hostilta:** rekisterin (reitti, palvelu, tapa, alue,
Pi:n tarjoaja-id, avaimen etuliite) joko johdettuna Pi:n tarjoajista tai
tarkistettuna niitä vasten; Pi:n tunnistetiedot (`auth.json`) jokaiselle
reitille, ei vain kolmelle; laitekoodivirran Kimi Codelle ja xAI:lle
samalla tavalla kuin `openai-codex`:lle; palvelimen alueen ylläpitäjän
asetuksena ja sivuston avaimen minkä tahansa avainreitin kanssa. Viimeiset
kaksi muuttavat `contracts/v1`:tä.

**Kysymykset Jarille:**

1. Kumpi ryhmittely: maksutapa vai palvelu? Suositus: **palvelun mukaan**,
   koska yhdeksän palvelua pysyy luettavana mutta kolmetoista reittiä ei, ja
   kiinalainen kehittäjä etsii "Kimi" eikä "coding plan".
2. Saako Kiina-palvelimella yhdysvaltalaiset palvelut piilottaa kokonaan
   (ylläpitäjän valinta), vai riittääkö taitettu ryhmä?
3. Tarjotaanko Kimi Code- ja SuperGrok-tilauksia ennen kuin niiden ehdot
   palvelinagentille on luettu? Molemmat kirjautumiset ovat Pi:ssä valmiina,
   mutta tutkimus ei löytänyt kummankaan ehtoja tästä rajasta (xAI:n
   kumppanit rajaavat tilauksen paikalliseen käyttöön).

## Kierros 2 (29.11.2026): Asetukset › Tekoäly

Prototyyppi: `design-system/prototypes/rounds/2026-11-29-ai-palveluntarjoajat-2/`
(rakennus ja tarkistus kierroksen `NOTES.md`:ssä). Vain tämä pinta:
kytkettyjen reittien lista ja siitä alkava lisäys. Mallivalitsin,
käyttöönotto ja palvelimen alueen asetus tulevat omina kierroksinaan.
Tilanteet: muutama kytketty (ChatGPT-tilaus, GLM Coding Plan Manner-Kiinassa,
DeepSeek-avain), ei mitään kytketty, lisäys alueen kanssa (MiniMax M Plan)
ja palvelin Manner-Kiinassa.

**Ehtojen tarkistus** ([research.md](research.md), "Ehtojen tarkistus"):
Kimi Code on sallittu kolmannen osapuolen agentissa Kimi Code Consolen
avaimella, vain omaan vuorovaikutteiseen käyttöön; siksi se on tilaus
avaimella (kuten coding planit), ei laitekoodikirjautuminen eikä palvelimen
yhteinen avain. SuperGrok-tilauksen ehdot ovat Pi:n kohdalla epäselvät (xAI
sallii sen nimetyissä työkaluissa, Pi ei ole niissä, ja Pi kirjautuu Grok
CLI:n asiakkaana), joten xAI on vain API-avaimena ja näkymä kertoo syyn.

**Kaikissa suunnissa samat:** ryhmät Tilaukset (ChatGPT, Claude, Kimi Code,
GLM Coding Plan, MiniMax M Plan, Qwen Token Plan) ja API-avaimet (OpenAI,
Anthropic, Google Gemini, xAI Grok, DeepSeek, Kimi/Moonshot); coding planin
merkki "Tilaus avaimella"; lisäysikkunassa alue (Maailma / Manner-Kiina,
Qwenilla Singapore / Peking) ennen avainta ja Pi:n tarjoaja-id näkyvissä;
Manner-Kiinan palvelimella alue on valmiiksi Manner-Kiina ja yhdysvaltalaiset
palvelut on taitettu ryhmän loppuun "Ei saatavilla Manner-Kiinassa".

**Akseli: kuinka paljon tarjonnasta sivu itse näyttää.**

1. **Vain kytketyt:** ryhmässä vain kytketyt rivit; Lisää tilaus… / Lisää
   API-avain… avaa ryhmän kuusi vaihtoehtoa ikkunaan (tuotannon
   API-avainten malli).
2. **Koko tarjonta:** jokainen tarjottu tilaus ja avain on oma rivinsä,
   kytkemättömällä Kirjaudu… tai Lisää avain… (tuotannon tilausrivien malli,
   nyt kahdellatoista rivillä).
3. **Pikavalinnat:** kytketyt rivit ja muut ryhmän vaihtoehdot pieninä
   painikkeina ryhmän alla; painike avaa suoraan kyseisen kytkennän.

**Suositus: Pikavalinnat.** Sivu pysyy lyhyenä, kun jotain on kytketty
(kolme riviä, ei kahtatoista), mutta tarjonta näkyy nimeltä ilman ikkunaa,
ja kiinalainen kehittäjä löytää "Kimi Code" tai "GLM" yhdellä silmäyksellä.
Vain kytketyt piilottaa tarjonnan ikkunan taakse; Koko tarjonta tekee
kytketyistä riveistä vaikeasti erottuvia kahdentoista rivin joukossa ja
pitenee jokaisesta uudesta Pi-tarjoajasta.

**Mitä näkymä olettaa hostilta:** rekisterin (reitti, maksutapa, alue,
Pi:n tarjoaja-id, avaimen etuliite, Yhdysvaltain palvelu kyllä/ei); Pi:n
tunnistetiedot jokaiselle reitille, myös `kimi-coding`-avaimelle; palvelimen
alueen tiedon (ylläpitäjän asetus, myöhempi kierros), joka muuttaa
`contracts/v1`:tä.

**Kysymykset Jarille:**

1. Mikä suunta: Vain kytketyt, Koko tarjonta vai Pikavalinnat? Suositus
   Pikavalinnat.
2. Kimi Coden ehdot kieltävät ei-vuorovaikutteisen automaation. Estetäänkö
   Kimi Code -mallit ajastetuista ajoista ja taustaworkereista, vai riittääkö
   näkymän huomautus?
3. Avataanko SuperGrok-tilaus, jos xAI vahvistaa Pi:n (tai Habitatin)
   kelpaavan? Se vaatisi yhteydenoton xAI:hin; siihen asti xAI on vain
   avaimena.

**Päätökset myöhempää tarkistusta varten:**

- *Kimi Coden alue.* Kimin ohjeissa on kaksi päätepistettä (Kiina ja muu
  maailma), Pi 1.5.2:ssa yksi. Kierros näyttää Kimi Coden ilman aluetta.
  Vaihtoehto: alue kuten muilla, kun Pi:n tarjoaja tuntee molemmat.
- *Kytketty yhdysvaltalainen palvelu Manner-Kiinan palvelimella* jää
  näkyviin riville tekstillä "Ei toimi tältä palvelimelta" eikä taitu, jotta
  henkilö näkee ja voi poistaa sen. Vaihtoehto: taittaa sekin.
- *Kytketty reitti näkyy lisäysikkunassa merkillä Kytketty* ja avaa
  vaihtamisen; vaihtoehto olisi piilottaa se listasta.
- *Poisto* toimii kierroksella heti; tuotannossa se kysyy vahvistuksen kuten
  nyt.
- *Hinnat* eivät näy (kierroksen 1 linja); näkyy kuka laskuttaa ja linkki
  palvelun hinnastoon.

Tarkistus: `check.mjs` 668 tarkistusta (kolme suuntaa × neljä tilannetta,
1440 ja 390, vaalea ja tumma, vuorovaikutukset 1440 vaaleana). Kuvat:
`/var/tmp/agent-keep/ai-provider-registry/round-2/` (ei repossa).

## Kierros 3 (29.11.2026): mallivalitsin

Prototyyppi: `design-system/prototypes/rounds/2026-11-29-ai-palveluntarjoajat-3/`
(rakennus ja tarkistus kierroksen `NOTES.md`:ssä). Vain tämä pinta: uuden
keskustelun kentän mallivalitsin. Tilanteet: muutama kytketty (ChatGPT-tilaus,
GLM Coding Plan Manner-Kiinassa, DeepSeek-avain), monta kytketty (yhdeksän
reittiä), ei mitään kytketty, palvelin Manner-Kiinassa ja Manner-Kiina ilman
kytkentöjä.

**Pi:n tilauskirjautumiset** ([research.md](research.md), "Pi:n
tilauskirjautumiset"): kiinnitetty Pi 1.5.2 tarjoaa laitekoodikirjautumisen
sekä Kimi Codelle (`kimi-coding`) että SuperGrokille / X Premiumille (`xai`).
Jarin säännön mukaan molemmat ovat nyt *kirjaudu tilauksella* -reittejä kuten
ChatGPT; Kimin vuorovaikutteisen käytön raja ja xAI:n huomautus näkyvät reitin
kohdalla. Tämä muuttaa kierroksen 2 Pikavalintoja: Kimi Code ei ole enää
"Tilaus avaimella" vaan kirjautuminen (avain jää vaihtoehdoksi), ja SuperGrok
tulee Tilauksiin. Pi pitää yhden tunnuksen tarjoaja-id:tä kohden, joten
SuperGrok-kirjautuminen ja xAI-avain ovat toisensa poissulkevia (molemmat
`xai`), samoin Kimi Code -kirjautuminen ja -avain.

**Kaikissa suunnissa samat:** vain kytketyt reitit, Pikavalintojen ryhmissä
(Tilaukset, API-avaimet) ja järjestyksessä; alue ja paketti reitin nimen
alla; Manner-Kiinan palvelimella yhdysvaltalainen reitti ryhmänsä lopussa
pois käytöstä tekstillä "Ei toimi tältä palvelimelta"; ajattelutaso, Valitse,
Muuta oletusmallia ja uutena Lisää tilaus tai avain. Kun mitään ei ole
kytketty, pilleri sanoo "Ei mallia", Lähetä on pois käytöstä syyn kanssa ja
valitsin näyttää Pikavalintojen painikkeet, joista kukin avaisi sen kytkennän
Tekoäly-asetuksissa; Manner-Kiinassa yhdysvaltalaiset ovat taitettuina.

**Akseli: miten reitti ja malli valitaan, kun reittejä on kymmenkunta.**

1. **Reitti ensin:** nykyisen viisikohtaisen painikerivin paikalla yksi
   Palveluntarjoaja-kenttä, joka avaa kytketyt reitit ryhmiteltyinä; alla vain
   valitun reitin mallit.
2. **Yksi lista:** ei reitin valintaa; kaikkien kytkettyjen reittien mallit
   yhdessä listassa reittien otsikoiden alla, avautuu valitun mallin kohdalta.
3. **Kaksi palstaa:** leveämpi ikkuna, reitit vasemmalla aina näkyvissä ja
   valitun reitin mallit oikealla; puhelimessa reitit ja mallit ovat kaksi
   peräkkäistä näkymää.

**Suositus: Yksi lista.** Useimmilla on yhdestä kolmeen reittiä, ja silloin
lista on lyhyt ja malli valitaan yhdellä painalluksella ilman välivaihetta.
Se on sama rakenne kuin Pikavalintojen sivulla (samat ryhmät, sama järjestys,
reitti otsikkona), joten henkilö tunnistaa asetuksissa kytkemänsä. Hinta:
yhdeksällä reitillä lista on pitkä ja vierittyy. Reitti ensin pitää ikkunan
pienenä mutta piilottaa muut reitit kentän taakse (reitin vaihto on kaksi
painallusta lisää); Kaksi palstaa näyttää kaiken, mutta 640 pikselin ikkuna
peittää keskustelun ja puhelimessa siinä on taaksepäin-vaihe.

**Mitä näkymä olettaa hostilta:** mallilistan, jossa jokaisella mallilla on
Pi:n tarjoaja-id ja jonka reitit rekisteri osaa nimetä, ryhmitellä ja
järjestää (reitti, maksutapa, alue, paketti, Yhdysvaltain palvelu kyllä/ei);
palvelimen alueen tiedon; ja tiedon siitä, onko `xai`- tai
`kimi-coding`-tunnus kirjautuminen vai avain, jotta reitti nimetään oikein.

**Kysymykset Jarille:**

1. Mikä suunta: Reitti ensin, Yksi lista vai Kaksi palstaa? Suositus Yksi lista.
2. SuperGrok-kirjautuminen ja xAI-avain (samoin Kimi Code -kirjautuminen ja
   -avain) eivät voi olla Pi:ssä yhtä aikaa. Riittääkö "jompikumpi", vai
   pitääkö rekisterin antaa toiselle oma tarjoaja-id (arkkitehtuurimuutos)?
3. Sama malli voi tulla kahta reittiä (Claude Opus tilauksella ja
   Anthropic-avaimella). Kentän pilleri näyttää nyt vain mallin nimen;
   näytetäänkö siinä myös reitin merkki?

**Päätökset myöhempää tarkistusta varten:**

- *Kimi Code* kytketään Pi:n kirjautumisella, avain saman reitin
  vaihtoehtona. Vaihtoehto: vain avain (kierroksen 2 linja), jos Kimin
  ohjeiden "avain kolmansille työkaluille" painaa enemmän kuin Pi:n tuki.
- *Pilleri ennallaan* (tuotannon `ModelChip`, ei reitin merkkiä), koska
  valitsin näyttää reitin. Kysymys 3 avaa tämän.
- *Yhdysvaltalainen reitti Manner-Kiinan palvelimella* näkyy valitsimessa
  pois käytöstä eikä piiloudu, kuten kierroksen 2 asetussivulla.
- *Tyhjän valitsimen painikkeet* vievät Tekoäly-asetuksiin kyseiseen
  kytkentään eivätkä avaa kytkentää valitsimen sisällä, jotta kytkentä on
  yhdessä paikassa. Vaihtoehto: sama ikkuna suoraan kentän päältä.
- *Mallien kuvaukset* ovat tuotannon (vain Claude- ja GPT-perheille);
  kiinalaisille malleille ei keksitty kuvauksia ennen laatuarviota.
- *Kierroksen hakemisto* on `…-3`, koska kierros 2 oli jo
  `2026-11-29-ai-palveluntarjoajat-2`.

Tarkistus: `check.mjs` 890 tarkistusta (kolme suuntaa × viisi tilannetta, 1440 ja 390,
vaalea ja tumma, vuorovaikutukset 1440 vaaleana ja puhelimen taaksepäin-vaihe).
Kuvat: `/var/tmp/agent-keep/ai-provider-registry/round-3/` (ei repossa).

## Tuotantoon: mallivalitsin Yksi lista (1.12.2026)

Jarin valinta kierroksen 3 jälkeen (29.11.): Yksi lista suoraan tuotantoon
kokeiltavaksi. Vain uuden keskustelun kirjoituskentän mallivalitsin; muut
pinnat (Asetukset › Tekoäly, käyttöönotto, palvelimen alue, uudet
tarjoajat) ovat yhä auki, joten issue pysyy auki.

**Mitä tuli.** Kokeellinen ominaisuus `model-picker-one-list` (Asetukset ›
Kokeelliset ominaisuudet › Yksi mallilista). Päällä ollessaan kentän
mallipainike avaa listan, jossa ovat kaikkien kytkettyjen reittien mallit
ryhmissä Tilaukset (ChatGPT-tilaus, Claude-tilaus) ja API-avaimet (OpenAI,
Anthropic, DeepSeek), reitin nimi ja kirjainmerkki mallien otsikkona,
Tekoäly-asetusten järjestyksessä. Palveluntarjoajan painikeriviä ei ole.
Radiopainikkeet ovat yksi ryhmä, joten nuolinäppäimet kulkevat reitiltä
toiselle; sama malli-id kahdella reitillä (esim. GPT-6 Luna ChatGPT:llä ja
OpenAI-avaimella) on kaksi eri valintaa. Lista avautuu valitun mallin
kohdalta. Ajattelutaso seuraa valitun reitin mallia; alla Muuta
oletusmallia, Lisää tilaus tai avain ja Valitse. Kun mitään ei ole
kytketty, valitsin näyttää Pikavalintojen painikkeet (viisi reittiä
kahdessa ryhmässä), joista kukin vie kyseiseen kohtaan Tekoäly-asetuksissa.
Valinta koskee vain uutta keskustelua eikä kirjoita Pi:n oletusta. Vanha
valitsin pysyy kaikille, joilla ominaisuus on pois. Selitystilaan tuli
kortit L15 (Kytke palvelu) ja L16 (Lisää tilaus tai avain), ja agentin
UI-opas on generoitu uudelleen.

**Rakenne myöhempiä tarjoajia varten.** Mallilista tulee jo nyt vain
kytketyiltä reiteiltä (daemonin Pi-luettelo lukee tunnukset; Claude-silta
on aina luettelossa, siksi valitsin lukee sen kirjautumisen erikseen).
`web/src/components/modelRoutes.ts` on selaimen reittitaulu (Pi:n
tarjoaja-id, maksutapa, merkki, asetusrivi), jonka järjestys on asetusten
järjestys. Uusi Pi-tarjoaja tulee valitsimeen lisäämällä sille rivi ja nimi
(`text/models.tsx` `routes`, `text/modelListPicker.ts` `short`) sekä
sopimuksen `pi-models.schema.json` provider-enumiin ja daemonin luetteloon;
valitsin itse ei muutu. Sopimukseen ei tarvittu muutosta: nykyinen
`provider`-kenttä riittää viidelle tuetulle reitille.

**Tarkistus** (kaikki aikarajalla ja `umask 077`:llä):

- `./scripts/test-focused.sh --area web`: Biome, TypeScript ja 273
  tiedostoa / 2332 testiä läpi, mukana `ModelListPicker.test.tsx`
  (järjestys, vahvistamaton Claude, reittikohtainen valinta ja tasot, tyhjä
  tila).
- `OH_BROWSER_WORKERS=2 ./scripts/test-focused.sh --area browser --spec
  model-picker-one-list.spec.ts --spec settings-experimental.spec.ts`:
  4/4 ja 4/4 läpi oikeaa gatewayta, daemonia ja asetusvarastoa vasten.
  Yksi lista 1280 ja 390 px, vaalea ja tumma, axe ilman rikkeitä, ikkuna
  näkymässä ilman vaakavieritystä; näppäimistö: Enter avaa, nuolet
  reitiltä toiselle, Enter Valitse, Escape sulkee ja palauttaa kohdistuksen;
  Pi:n oletusta ei kirjoiteta; tyhjä tila ja sen linkki Claude-riville;
  kortti pois → vanha valitsin. Ei koko selainpakettia eikä clean gatea.
- `python3 scripts/generate-ui-reference.py --check` ja
  `scripts/test-ui-reference.py` läpi.
- Kuvat: `/var/tmp/agent-keep/ai-provider-registry/one-list/` (ei repossa).

**Käyttökoe julkaisun jälkeen** (ei vielä tehty, testipalvelimella):
kytke kortti päälle, avaa uusi keskustelu, avaa mallipainike. Odotus:
kytketyt tilaukset ja avaimet ryhmissä asetusten järjestyksessä, valittu
malli näkyvissä, Valitse vaihtaa kentän mallin; vahvistamaton
Claude-kirjautuminen ei tuo Claude-malleja listaan. Kortti pois palauttaa
painikerivin.

**Päätökset myöhempää tarkistusta varten:**

- *Kortin nimi "Yksi mallilista"*, ei "Mallit yhtenä listana": asetusten
  haku "malli" nosti jälkimmäisen Oletusmallin edelle.
- *Vahvistamaton Claude-tilaus* ei näy listassa (sillan mallit tulevat
  luetteloon kirjautumatta); se näkyy pois käytöstä syyn ja
  asetuslinkin kanssa vain, jos se on valittuna. Vaihtoehto: aina näkyvissä
  pois käytöstä.
- *Pikavalintojen painikkeet* ovat linkkejä asetusriveille (`chatgpt`,
  `claude`, `api-keys`); avainreitit vievät API-avainten kohtaan eivätkä
  avaa suoraan sen palvelun lisäysikkunaa, koska asetussivulla ei ole
  sellaista osoitetta. Vaihtoehto: rivikohtainen osoite, kun Asetukset ›
  Tekoäly saa Pikavalinnat.
- *Pilleri ennallaan* (tuotannon `ModelChip`): kun mitään ei ole kytketty,
  se sanoo "Malli ei tiedossa" eikä Lähetä ole pois käytöstä syyn kanssa
  kuten kierroksella. Lähettämisen esto kuuluu keskustelun aloituksen
  logiikkaan, ei valitsimen pintaan.
- *Otsikkotasot*: ryhmät ovat h2 ja reitit h3, koska valitsin avautuu
  keskustelun h1:n alle; kierroksen h3/h4 hyppäsi tason yli (axe).
- *Alue ja paketti reitin nimen alla* ja Manner-Kiinan palvelimen
  käsittely puuttuvat, koska tuotannon reiteillä ei ole alueita eikä
  palvelimen aluetta ole vielä asetuksena.
- *Vain kirjoituskentän valitsin* vaihtui; Uusi keskustelu -sivun
  valitsin, keskustelun palautus ja Asetusten oletusmalli käyttävät yhä
  painikeriviä.

## Part 1: rekisteri ja avaimet

Rekisteri nimeää reitit Pi:n tarjoaja-id:llä sekä kertoo palvelun,
maksutavan, alueen, mahdollisen paketin ja avaimen muodon. Testi tarkistaa
avaimellisten reittien mallilistan, kohdepalvelimen ja avainotsakkeen
kiinnitetyn Pi:n oikeista pyynnöistä. Selain saa reitit mallivastauksen
`routes`-kentässä ja avainten tilat tunnisteittain `keys`-kentässä. Nykyiset
Asetukset-rivit ja valitsimen tarjonta eivät muutu tässä osassa.

Gateway tallentaa ja poistaa henkilökohtaisen avaimen Asetusten nykyisillä
reiteillä. Kun iron on käytössä, Pi saa vain henkilön `ohp_`-tunnisteen;
daemon ei avaa avainvarastoa. CLI näyttää tilan mutta ohjaa iron-avaimen
lisäyksen ja poiston Asetuksiin. Iron muodostaa sääntönsä rekisteristä, eikä
systemd-yksikkö vaihdu. Ydinpaketti sisältää saman rekisterin kuin Go-koodi:
uusi asennuskohde vaatii tiedoston, koska Pi:n välityslataaja lukee sen.
Aiemmin julkaistujen pakettien varmennussäännöt eivät muutu.

### Decisions for later review

- **Qwen:** yhdellä henkilöllä on kerrallaan yksi aktiivinen paketti kullakin
  alueella. Vaihda paketti poistamalla ensin nykyinen. Pi:n aluekohtaiset
  reitit jakavat päätepisteen, avainotsakkeen ja henkilön tunnisteen;
  vaihdon aikana jo lähtenyt pyyntö saattaa siksi mennä saman henkilön
  uuteen pakettiin. Tämä hyväksyttiin ilman reittikohtaisia tunnisteita.
- **Kimi Code ja Qwen:** `interactive_only` estää avaimet jaetuista
  sivustoavaimista sekä automaattisista otsikoista, kuvakkeista ja
  tilannekatsauksista. Ennen niiden näyttämistä Asetuksissa pitää hoitaa
  myös ajastetut ajot ja workerit, jotka voivat periä Pi:n tai työtilan
  mallioletuksen. Tätä ei rakennettu rekisterin mukana.
- **Alueellinen tarjonta:** Kimi Codella on vain Pi:n tuntema
  Manner-Kiinan reitti. Qwenin Singapore-tiimireitti on Pi:n rekisterissä,
  mutta [Alibaban tiimipaketin tuotekuvaus](https://www.alibabacloud.com/help/en/modelstudio/token-plan/team-version/product-introduction)
  nimeää vain Pekingin; tarkista tuettu alue ennen Singapore-tiimireitin
  tarjoamista.
- **Google AI Ultra:** olemassa oleva Pi-kirjautuminen jää käyttöön, mutta
  rekisteri erottaa sen uusille käyttäjille tarjottavasta Gemini-avaimesta.
  SuperGrokia ei tarjota; xAI on avainreitti.

**Osat 2–4:** kytke Pikavalinnat ja mallien ryhmät rekisterin reitteihin ja
avaintiloihin; näytä Qwenin ryhmäkohtainen este käyttäjän kielellä. Käyttöönotto
saa ehdottaa rekisterin reittejä (huomioi yllä olevat rajat), ja sivustoavain
voi myöhemmin käyttää mitä tahansa `api_key`-reittiä alueineen. Tilausavaimet
eivät ole jaettuja avaimia. Osa 1 ei laajenna sivustoavaimen kirjoituspolkua.

**Riippumaton katselmointi:** kaikki kolme havaintoa korjattiin. Olemassa
olevien avainten siirto lukee literaalit yhdellä rajatulla daemon-kutsulla.
Varma kieltäytyminen palauttaa aiemman iron-kytkennän, ja kahden Qwen-paketin
ristiriita antaa saman 409-virheen ironilla ja ilman. Epävarman vastauksen
jälkeen kytkentä jätetään paikalleen, koska Pi saattoi jo saada tunnisteen.

**Tarkistus:** rajatut Go- ja sopimustestit, 2 554 web-testiä ja 27
kohdennettua Chromium-testiä läpäisty. Pi 1.10.0:n uudelleenrakennettu
ydinpaketti tarkistettiin, ja systemd-laboratoriossa oikea Pi ja
iron välittivät MiniMaxin Kiina-reitin avaimen synteettiselle palvelulle
sekä keskustelusta että workerista. Oikeiden tilien avaimia tai käyttöoikeuksia
ei testattu. Katselmoinnin ja tarkistusten aineisto:
`/var/tmp/agent-keep/ai-provider-registry/part1/`.

## Part 2: Tekoäly-asetusten Pikavalinnat

Tilaukset ja API-avaimet näyttävät ensin kytketyt reitit ja sitten
pikavalinnat. Coding plan näkyy tilauksena merkillä ”Tilaus avaimella”.
Avainikkuna näyttää tilin alueen, Pi:n tarjoaja-id:n, laskuttajan ja
palvelun sivun, ei hintoja. Alueen vaihto tyhjentää kentän; tallennus ja
vahvistettu poisto käyttävät aiempaa gateway-polkua. Palvelimen mallimaailma
järjestää tarjonnan eikä estä oman tilin käyttöä. Manner-Kiinassa
länsimaiset palvelut näkyvät taitettuna listana ilman kytkentäpainikkeita.

### Decisions for later review

- **Pikavalinta tarkoittaa uutta kytkentää.** Yksi pikavalinta palvelua ja
  maksutapaa kohden; kun sijaintia vastaava alue on jo kytketty, seuraava
  vapaa alue on valmiina. Kytketyn rivin Vaihda avaa vain sen tarkan
  reitin. Jos alueen vaihtaisi rivillä huomaamatta, voisi korvata väärän
  avaimen tai luulla korvanneensa avaimen, joka jääkin voimaan.
- **Aiempi kytkentä näkyy, vaikka uusia ei tarjota.** Manner-Kiinassa
  kytketyn länsimaisen avaimen voi poistaa, mutta sitä ei voi vaihtaa.
  Kimi Code ja Qwen eivät saa pikavalintoja ennen kuin vuorovaikutteinen
  raja kattaa myös ajastukset ja workerit. Vanhat avaimet voi poistaa;
  vahvistus kertoo, ettei niitä voi lisätä uudelleen näistä asetuksista.
  Qwenin aluekohtainen raja näkyy kytketyllä rivillä ja gateway kieltäytyy
  toisesta paketista samalle alueelle. Vaihtoehto olisi piilottaa vanha
  kytkentä kokonaan, jolloin omistaja ei voisi poistaa sitä näkymästä.
- **Google AI Ultra säilyy aiemmille tilaajille.** Toimimattoman tallennetun
  kirjautumisen voi uusia. Vanha linkki kertoo tarjonnan rajasta, jos
  kytkentää ei ole. Tyhjän mallivalitsimen linkeistä poistettiin vain
  reitit, joille ei voi avata uutta kytkentää. Reittien varsinainen
  mallivalitsin jää osaan 3.

**Katselmointi:** kohdennettu katselmointi ja riippumaton varmennus, koska
selain käsittelee avaimia. Korjattiin vanhan Google-kytkennän korjaus ja
linkit, Qwenin poistovaroitus, myöhään piirtyvien rivien näppäimistökohdistus
sekä avainristiriidan syy. Sopimukset ja tunnusten omistava kirjoituspolku
eivät muuttuneet. Havainnot ja Selitystilan näyttökuvat sekä offline-näkymät:
`/var/tmp/agent-keep/ai-provider-registry/part2/`.

**Tarkistus:** rajattu gatewayn Go-paketti, webin 2 556 testiä,
generoidun käyttöliittymäohjeen tarkistus ja 47 muutetun selainpolun
Chromium-tapausta kolmesti. Selitystila katsottiin synteettisessä labissa
suomeksi ja englanniksi 1440 ja 390 pikselin levyisenä; tallennus jäi
odottamaan. Oikeita tunnuksia tai palveluntarjoajayhteyksiä ei testattu.
Kaksi muuttamattoman käyttöönoton selainspesin tapausta epäonnistui myös
mainissa; ne kirjattiin uutena triagea odottavana työnä
`onboarding-provider-layout-stale-checks`.

## Part 4: palvelimen sijainti, mallien maailma ja käyttöönotto

Palvelimen ylläpito › Yleiset › Tekoäly palvelimella tallentaa sijainnin ja
mallien maailman. Käyttöönotto › AI-tili näyttää yhteenvedon ja linkin
asetukseen. Ylläpitäjä voi tarjota valitun maailman kaikki vaihtoehdot,
ehdottaa yhtä reittiä tai käyttää sivuston avainta. Henkilön vaihe ryhmittelee
palvelut maksutavan mukaan ja valitsee palvelimen sijaintia vastaavan alueen,
jos palvelulla on aluevaihtoehtoja. Yhteinen avain ohittaa vaiheen vain, kun
henkilön omat Pi-tunnukset ovat käytettävissä kuten ennenkin.

### Decisions for later review

- **Oletus, ei rajaus.** Gateway säilyttää asetuksen ja tarkistaa saman
  kirjoituslukon alla, että maailma sopii sijaintiin, ehdotukseen ja
  sivuston avaimeen. Ristiriita ei muuta mitään. Vaihtoehto olisi vaihtaa
  ehdotus tai poistaa avain automaattisesti; nyt ylläpitäjä tekee sen itse,
  ettei palvelimen asetus poista jaettua avainta sivuvaikutuksena. Näkymä ei
  lue henkilöiden kytkentöjä eikä muuta heidän tunnuksiaan tai mallejaan.
- **Vanha asennus on Muu maailma / Molemmat.** Tämä säilyttää aiemmat
  länsimaiset ja kiinalaiset vaihtoehdot. Vanhat viisi ehdotusarvoa luetaan
  vastaavina Pi:n reittitunnisteina; seuraava asetuksen tallennus kirjoittaa
  ne siinä muodossa. Pelkkä päivitys ei muuta ehdotusta, asetuksen versiota
  tai siirrä avainta.
- **Ehdotus ja sivuston avain nimeävät tarkan alueen reittitunnisteella.**
  Henkilön listassa sama palvelu ja maksutapa ovat yksi rivi; ehdotetulla
  rivillä ylläpitäjän alue on etusijalla, muutoin palvelimen sijainti.
  Vaihtoehto olisi toinen, mahdollisesti ristiriitainen aluekenttä.
- **Kimi Code, Qwen Token Plan ja olemassa oleva Google AI Ultra** eivät
  ole uusia kytkentöjä käyttöönotossa. Kimin ja Qwenin vuorovaikutteinen
  raja on yhä toteutettava ajastuksille ja workereille ennen niiden
  tarjoamista. Yhteinen avain hyväksyy vain `api_key`-reitit.
- **Saman alueen jaettu avain pysyy samassa reitissä.** Uusi avaintietue
  säilyttää avaimen reittikohtaisessa kentässä, joten proxy ei voi lukea
  uuden alueen avainta vanhan alueen sääntöön asetuksia ladatessaan. Vanha
  avaintietue luetaan edelleen. Kopiotiedossa myös reitti erottaa saman
  avainarvon kahdessa alueessa. Kuten ennen, henkilölle näytetään hänen
  viimeisin onnistuneesti annettu avaimensa, ei hänen omia tunnuksiaan.

**Osat 2–3:** lue `GET /api/v1/server/ai-settings` (`region`, `world`,
`routes`) tai `web/src/app/serverAI.ts` (`readServerAI`). Reittilistassa
`us_service` erottaa nykyiset länsimaiset reitit, ja `region` reitin
alueen palvelimen sijainnista. Tekoäly-asetukset ja mallivalitsin käyttävät
maailmaa järjestykseen ja taittoon, eivät suodata olemassa olevia tunnuksia.
Käyttöönoton `onboardingRoutes` suodattaa tarkoituksella eikä siis sovi
kytkettyjen mallien listaksi. `web/src/components/aiRoutePresentation.ts`
sisältää reittien nimet, aluetekstit ja avainkentän vihjeet.

**Riippumaton katselmointi:** yksi havainto korjattiin. Kun henkilöllä on
jo oma avain toisella reitillä, epäonnistunut yhteisen avaimen anto ei hävitä
aiemman reitin kuittia. Kiertävän avaimen näkymä ehdottaa vaihtoa vain saman
reitin aiemmille kopioille.

**Tarkistus:** gatewayn, CLI:n, kuljetuksen ja proxyn Go-testit, rajatut Pi:n
avaintestit, sopimukset, 2 555 web-testiä ja 17 kohdennettua Chromium-testiä
läpäisty. Testit kattavat Manner-Kiinan / kiinalaiset, Muu maailma / Molemmat
ja alueellisen yhteisen avaimen, joka ohittaa AI-vaiheen. Kiinnitetty proxy
välitti synteettisen Moonshot-avaimen vain oikealle alueelle, myös kun
avaintietue vaihtui ennen proxyn uudelleenlatausta. Selityskortti katsottiin
suomeksi ja englanniksi 1440 ja 390 pikselin levyisenä. Ei testattu oikeilla
palveluntarjoajilla tai henkilöiden avaimilla. Katselmointi ja kuvat:
`/var/tmp/agent-keep/ai-provider-registry/part4/`.

Julkaisuun vaihtuvat sovellus ja sen käyttöliittymäohje. Systemd-yksiköt,
proxy- tai runtime-pinnit ja asennettavien tiedostojen sijoittelu eivät muutu.

## Part 3: rekisteri mallivalitsimessa

Sama mallilista on kirjoituskentässä, uuden keskustelun korjaavassa
valitsimessa, palautuksessa, työtilan mallissa sekä asetusten oletus- ja
tilannekatsausmallissa. Tilaukset ja API-avaimet näyttävät kytketyt reitit
Tekoäly-asetusten järjestyksessä, palvelimen mallimaailma ensin. Palvelun
nimen alla näkyy tilin alue; sama malli kahdella reitillä on
kaksi eri valintaa. Valinnan vaikutus ei muutu: keskustelun valinta ei
kirjoita Pi:n oletusta, palautus käynnistyy erillisestä painikkeesta ja
asetusten oletus tallentuu suoraan. Selitystila ja agentin käyttöliittymäohje
on päivitetty.

Käyttöönoton DeepSeek-tapauksen vanhassa selainjäljessä sekä tunnusten luku
että tallennus palauttivat 503:n. Testin Pi SDK oli 1.9.0, vaikka natiivi
apuri edellyttää 1.10.0:aa. Synteettisen kodin lukukoe toisti hylkäyksen
vanhalla versiolla ja onnistui lukittuun versioon asennetulla paketilla.
Testi tarkistaa nyt luvun, tallennusvastauksen, tallennetun päätteen ja
sen, ettei koko arvo näy. Muut vaihtoehdot -testi kokeilee GLM-reittiä
kokonaismäärän sijasta. Samalla korjattiin erillinen käyttöliittymän
ajoitusvirhe: myöhäinen alkuluku ei enää voi peittää tallennuskuittia.

### Decisions for later review

- **Yksi mallilista jää oletukseksi.** Kokeilukortti oli jo poistettu
  kokeilujen valmistuessa; sitä ei palautettu. Nyt myös viimeiset vanhat
  palveluntarjoajapainikkeet poistettiin. Talteen jäänyt pois-asetus ei
  palauta vanhaa valitsinta.
- **Mallimaailma järjestää, ei piilota kytkentöjä.** Manner-Kiinassa länsimaiset
  reitit näkyvät ryhmänsä lopussa estettyinä syyn kanssa, kuten valitussa
  prototyypissä. Muualla niiden ja kiinalaisten reittien järjestys seuraa
  palvelimen oletusta, mutta kummankin maailman kytketyistä reiteistä voi
  valita. Jos asetuksia ei saada, valitsin tarjoaa uuden luvun sen sijaan,
  että arvaisi palvelimen sijainnin.
- **Tyhjän listan linkit** näyttävät yhden pikavalinnan palvelua ja
  maksutapaa kohden; alue valitaan kytkennässä. Linkit vievät asetuksiin
  eivätkä avaa avainikkunaa valitsimen päälle.
- **Kimi Code ja Qwen Token Plan jäävät piiloon**, kunnes ajastetut ajot ja
  workerit kunnioittavat vuorovaikutteisen käytön rajaa myös periessään
  mallin. Ehto on kirjattu triagea odottavaksi työksi
  `interactive-only-model-routes`. Oikeiden mallien laatuarvio ennen
  markkinointia ei kuulu tähän toteutukseen.

**Katselmointi:** oma rajattu katselmointi sekä riippumaton Claude Fable
-katselmointi käyttöliittymän tilasta ja reittien valittavuudesta. Korjattiin
uuden keskustelun valinnan jääminen listaan, kun isäntänäkymä nollasi sen,
sekä palvelimen asetusten lukuvirhe, josta ei voinut toipua samassa
valitsimessa. Tunnusten omistava polku, sopimus ja daemonin tila eivät
muuttuneet.

**Tarkistus:** webin lint, TypeScript ja 2 559 testiä sekä generoidun
käyttöliittymäohjeen tarkistus läpi. Kolme kohdennettua Chromium-kierrosta
(49 tavallista ja 3 lab-tapausta kierroksessa) kattoivat valitsimet,
asetusten tallennuksen ja käyttöönoton. Lisäksi läpi menivät tavallinen ja
lab-palautus sekä neljä Selitystilan tapausta. Kytkettyjen länsimaisten ja
kiinalaisten reittien järjestys tarkistettiin synteettisellä luettelolla ja
palvelimen oikeilla asetuksilla: Muu maailma / Molemmat ja Manner-Kiina /
Kiinalaiset. Selityskortti katsottiin suomeksi ja englanniksi 1440 ja 390
pikselissä. Selaintestit eivät käyttäneet oikeita palveluntarjoajatilejä.
Aineisto: `/var/tmp/agent-keep/ai-provider-registry/part3/`.
