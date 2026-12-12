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
