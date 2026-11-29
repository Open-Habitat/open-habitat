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
