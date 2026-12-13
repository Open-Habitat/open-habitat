# Result

Tool cards show their own elapsed time next to the status. The clock uses the daemon journal's `tool.started` and `tool.finished` timestamps for the same call ID. The start in the live tail is also used after a reload; a delayed delivery or update does not restart the clock. The latest output line is not part of this change.

## Verification

- Focused web checks passed: Biome, TypeScript and 2,581 unit/component tests. The timing tests distinguish call formation, tool start, output updates and tool completion, including snapshot reconstruction and history replacement. They also check the clock boundaries and that ticks do not update the polite announcement.
- Host-backed Chromium with synthetic Pi: the held call showed elapsed time before and after reload, and the saved result kept a fixed duration. The spec passed three repetitions with reply jitter. The file-card, tool-header layout and turn-work-row specs also passed (four cases).
- Focused self-review checked both live and history-backed cards, replay and reseed behavior, a finished call whose result is saved during the handoff, and the process row's distinct status. This is a browser presentation change; native sessions, the wire contract, daemon state and authorization are unchanged. No live installation was used.

## Decisions for later review

- Keep the final duration on the card after live work settles. This lets a reader see how long the call took without watching the finish. Keep only the paired timestamps in the bounded, in-memory conversation window; leave older history (including a fresh load after settlement) untimed when there is no event pair. Using the containing message's timestamp could include model or other tool time, and persisting a second history solely for this label is not justified.
- When the live tail has no start event for a call, omit the clock instead of treating the time the browser first saw the call as its true start. A healthy reload uses the host's recorded start; this exception only affects incomplete timing data.
- A background-process card can reuse the call row after the call completes. Once its status refers to the process, omit the call duration rather than make it look like the process's own running clock has stopped.
- Use `m:ss` below an hour and `h:mm:ss` from one hour onward. A polite live region announces the duration when the displayed row starts or finishes, not on clock ticks or when opening old results.

# Viimeisin tuloste: prototyyppikierros 1 · 13.12.2026

Kulunut aika toteutetaan erikseen. Tämä osio koskee vain viimeistä
tulosteriviä, joka päätettiin viedä ensin prototyypiksi.

Kierros: `design-system/prototypes/rounds/2026-12-13-tyokortin-tuloste-1/`.
Rakennus repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-13-tyokortin-tuloste-1
```

Tulos on `design-system/prototypes/dist/2026-12-13-tyokortin-tuloste-1/offline.html`
(yksi tiedosto, ei verkkoa).

## Kysymys ja akseli

Kysymys: auttaako käynnissä olevan kutsun viimeisin tuloste erottamaan hitaan
kutsun jumissa olevasta ilman, että keskustelu muuttuu levottomaksi?
Akseli: **milloin ja missä tuloste näkyy**.

Valitsimessa on neljä kohtaa. Sivun yläosan säätimet vaihtavat samat tilat
kaikille:

- **Tilanne**: Nopea (1 s), Käännös (tulostaa tasaisesti 52 s), Hiljainen
  (78 s ilman tulostetta, `| tail -1` kuten tallenteessa),
  Edistymispalkki (pitkät rivit ja `\r`-päivitykset) ja Monta kutsua (kaksi
  valmista kutsua ja kolmas käynnissä).
- **Työ**: Piilossa (oletus) tai Näkyvissä.
- **Aika**: Toista alusta (oikeassa tahdissa), Tauko/Jatka, hypyt 1, 5, 15 ja
  45 s sekä Loppu.
- **Teema**: Päivä tai Yö.

Ikkunat ovat Työpöytä 760 ja Puhelin 390, ja niissä on sama hetki.

## Suunnat

| Suunta | Mitä se päättää | Mitä se maksaa |
| --- | --- | --- |
| **Nykyinen** | Tuotanto ja kulunut aika ("ajossa 0:07"). Kun työ on näkyvissä, käynnissä oleva kortti aukeaa itsestään ja näyttää koko tulosteen. Oletuksena työ on piilossa, ja silloin näkyy vain "Agentti työskentelee" ja vuoron kello. | Nopea kutsu avautuu ja sulkeutuu alle sekunnissa, eli välähtää (tarkistettu ajossa). Hiljainen kutsu ei näy mitenkään. |
| **1 · Rivi** | Kortti pysyy yhtenä rivinä, ja sen alla on himmeä viimeisin rivi 1,5 s jälkeen. Kun työ on piilossa, sama rivi on tilarivin alla. | Tulostava kutsu näkyy aina ilman napautusta, joten käännös vilisee koko ajan. Hiljainen kutsu näyttää edelleen täsmälleen samalta kuin jumissa oleva. |
| **2 · Kun kestää** | Mitään ei näy kymmeneen sekuntiin. Sen jälkeen kortin ja tilarivin alla on viimeisin rivi ja "N s sitten", tai "Ei tulostetta 0:35". | Hiljaisuus näkyy, mutta kymmenen ensimmäistä sekuntia eivät kerro mitään. "Ei tulostetta" ei tarkoita, että kutsu olisi jumissa. |
| **3 · Kurkistus** | Keskusteluun ei tule uutta riviä. Tilarivillä on Tuloste-painike (1,5 s jälkeen), joka näyttää viisi viimeistä riviä, ja työpöydällä saman näkee viemällä osoittimen kortin päälle. | Rauhallisin, mutta apu tulee vasta kun henkilö jo epäilee. Hover ei ole koskaan ainoa reitti, koska painike on myös tilarivillä. |

Kaikissa suunnissa rivi näyttää päätteen näkymän: `\r`:n jälkeen vain
viimeinen osa, ANSI-värit poistettuina ja toistuvat merkit (edistymispalkin
täyte) tiivistettyinä niin, että palkin jälkeinen prosenttiluku mahtuu
puhelimeen. Pitkä rivi katkeaa ellipsiin.

## Mitä host antaa jo, ja mitä suunnat siltä olettavat

- **Daemon välittää osittaisen tulosteen jo nyt.** Pi:n bash-työkalu lähettää
  `tool_execution_update`-viestin enintään kymmenen kertaa sekunnissa ja vain
  silloin, kun uutta tulostetta on tullut. `partialResult` on Pi:n oma
  loppuosan otos (noin 2000 riviä tai 50 kt). Daemon tekee siitä
  `tool.updated`-tapahtuman, joka korvaa saman kutsun edellisen sekä
  daemonin jonossa että selaimessa. Tuotannon avoin kortti näyttää sen
  `BashToolCard`in juoksevassa laatikossa. Uutta sopimusta tai tapahtumaa ei
  siis tarvita.
- **Esto, joka koskee kaikkia suuntia ja myös nykyistä:** daemonin
  `liveText` säilyttää osittaisesta tulosteesta *ensimmäiset* 4096 tavua.
  Kun komento on tulostanut noin 4 kt, jokainen päivitys kantaa saman alun,
  ja tuloste lakkaa liikkumasta, vaikka komento jatkaa. "Viimeisin rivi"
  jäätyisi silloin juuri pitkissä ajoissa, eli sinne missä sitä tarvitaan.
  Tämä on luettu koodista, ei ajettu. Se on kirjattu erilliseksi
  intake-bugiksi `live-tool-output-stops-at-4kb`, ja korjaus on säilyttää
  loppuosa.
- **2 · Kun kestää** tarvitsee ajan, jolloin tulostetta tuli viimeksi. Se on
  saman kutsun viimeisen `tool.updated`-tapahtuman `emitted_at`: Pi lähettää
  päivityksen vain uudesta tulosteesta, ja selain pitää vain viimeisimmän.
  Jos palvelimen ja selaimen kellot eroavat, sama ongelma koskee kulunutta
  aikaa, joten ratkaisu on yhteinen.
- **1 ja 3** eivät tarvitse muuta kuin sen, mitä selain jo saa.
- `\r` ja ANSI tulevat Pi:n otoksessa raakoina (koodista nähtynä Pi ei
  käsittele niitä otoksessa), joten rivin siistiminen kuuluu selaimelle.

## Suositus

**Korjaa ensin 4 kt:n katkaisu. Sen jälkeen 2 · Kun kestää, tai ei mitään
muuta kuin kulunut aika.**

Perustelut:

- Tallenteen tapauksessa mikään tulosterivi ei olisi auttanut: kutsu oli
  ohjattu `| tail -1`:een, joten se oli hiljainen loppuun asti. Siinä
  auttavat kulunut aika ja rehellinen "Ei tulostetta 0:35". Jumia ne eivät
  silti erota hitaasta. Sen erottaisi vain prosessitason tieto (käyttääkö
  komento prosessoria tai verkkoa), jota host ei nyt kerää, enkä ehdota sitä
  tässä.
- Tulostavan kutsun tuloste näkyy jo, kun työ on näkyvissä (kun 4 kt:n
  korjaus on tehty). Uusi tieto koskee siis vain oletusnäkymää (työ
  piilossa) ja pitkiä kutsuja.
- 2 ei muuta lyhyitä kutsuja lainkaan, joten nopea kutsu ei välähdä eikä
  käännöksen ensimmäisiä sekunteja näy. 1 tekee jokaisesta tulostavasta
  kutsusta vilisevän rivin. 3 auttaa vasta kun henkilö jo epäilee.
- Jos kulunut aika riittää käytössä, rehellinen vastaus on jättää tuloste
  pois. Se on yhtä hyvä tulos kuin 2.

## Kysymys Jarille

Otetaanko 4 kt:n korjauksen jälkeen toteutukseen **2 · Kun kestää** (10 s
jälkeen viimeisin rivi ja "N s sitten" tai "Ei tulostetta 0:35" kortin ja
tilarivin alla), vai katsotaanko ensin, riittääkö pelkkä kulunut aika?

## Päätökset myöhempää tarkistusta varten

- **10 sekunnin raja (2).** Vaihtoehdot olivat 5 ja 30 s. 10 s on niin
  pitkä, että tavalliset komennot ehtivät valmistua, ja niin lyhyt, että
  epäily ei ehdi syntyä.
- **1,5 sekunnin viive (1, 3).** Ilman viivettä alle sekunnin kutsu
  välähtää. Tarkistin sen ajossa: Nykyinen avaa ja sulkee kortin noin
  0,8 s:ssa, mutta suunnat pysyvät paikallaan.
- **Käynnissä oleva kortti pysyy suunnissa kiinni.** Tuotanto avaa sen
  itsestään. Vaihtoehto oli pitää automaattinen avaus ja lisätä rivi vain
  suljetulle kortille, mutta silloin rivi näkyisi vain, jos henkilö sulkee
  kortin käsin. Tuotannon automaattinen avaus on myös nopean kutsun
  välähdyksen syy.
- **Rivin siistiminen selaimessa** (`\r`, ANSI, toistuvat merkit).
  Vaihtoehto oli tehdä se daemonissa. Selain on luontevampi paikka, koska
  sama teksti näytetään myös laatikossa.
- **Kuluneen ajan muoto on lainattu.** Kierros näyttää "0:07" käynnissä ja
  "6 s"/"alle 1 s" valmiina ToolRow'n `durationText`-paikassa. Toteutus
  (yllä) käyttää molemmissa muotoa `m:ss`, ja se on oikea muoto. Kierroksen
  valmiin kutsun muoto ei vaikuta tulosteriviin.
- **Kutsut ovat peräkkäin.** Monta kutsua -tilanne näyttää kaksi valmista ja
  yhden käynnissä olevan. Jos kaksi kutsua ajaa yhtä aikaa, kummallakin
  kortilla olisi oma rivinsä, ja tilarivi näyttäisi viimeksi alkaneen.

## Tarkistukset

- `check-round.mjs`: kaikki neljä kohtaa vaaleana ja tummana, 1440 ja
  390 px, klikkauslistat (Hiljainen, 45 s, Edistymispalkki, 15 s, Monta
  kutsua, Käännös, Työ näkyvissä). Ei konsolivirheitä, ei vaakavieritystä.
- Välähdysajo oikealla kellolla (Nopea, Toista alusta, näyte 100 ms välein):
  Nykyinen avaa kortin noin 0,8 s:ksi, ja suunnat 1–3 eivät näytä mitään.
- Kurkistus testattiin sekä painikkeella että osoittimella.
- Tuotantokoodia ei muutettu, joten web- ja selaintestejä ei ajettu.

## Evidenssi

Gitin ulkopuolella `/var/tmp/agent-keep/tool-card-elapsed-time/`:
`check/` ja `check.txt` (`check-round.mjs`) sekä `shots/` (suunnat
tilanteissa, kurkistus auki).

# Tulosterivi, kierros 2 · 13.12.2026

Riffi kierroksen 1 suunnasta **1 · Rivi** Jarin ehdoilla: rivi on aina
paikallaan agentin työskennellessä, siinä näkyy myös ajattelu, ja se on
täsmälleen yhden rivin korkuinen (ei rivity, pitkä rivi katkeaa, `\r`-palkista
näkyy viimeisin tila).

Kierros: `design-system/prototypes/rounds/2026-12-13-tyokortin-tuloste-2/`.
Rakennus repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-13-tyokortin-tuloste-2
```

Tulos on `design-system/prototypes/dist/2026-12-13-tyokortin-tuloste-2/offline.html`.

Akseli: **mitä rivi sanoo ja miten se vaihtuu tilasta toiseen**. Säätimet:
Tilanne (Ajattelu ja käännös, Hiljainen, Nopea kutsu, Edistymispalkki, Monta
kutsua; jokainen alkaa ajattelulla ja päättyy vastaukseen), Työ (piilossa /
näkyvissä), Aika (Toista alusta, Tauko, 2/8/20/45 s, Vuoron loppu) ja Teema.
Työpöytä 760 ja puhelin 390 näyttävät saman hetken.

## Paikka

Rivi on **työosion tilarivin alla** ("Näytä työ · Agentti työskentelee ·
1:12"), tai suunnassa 2 tilarivi itse. Käynnissä olevan kortin alla se ei
voi olla: kortti näkyy vain, kun työ on näkyvissä (oletus on piilossa),
ajattelulla ei ole korttia, ja monen kutsun vuorossa rivi hyppisi kortilta
toiselle. Tilarivi on ainoa asia, joka on paikallaan koko työn ajan
kummassakin näkymässä, joten rivi seuraa sitä. Käynnissä oleva kortti pysyy
suljettuna yhtenä rivinä kellonsa kanssa (kuten kierroksen 1 suunnissa).

## Yhteiset säännöt

- Rivin korkeus on kiinteä (18 px), ja ajattelu (sans) ja tuloste (mono) ovat
  samassa rivilaatikossa, joten tilan vaihto ei muuta korkeutta.
- Uusi vaihe pääsee riville vasta, kun se on kestänyt 0,8 s. Lyhyempi kutsu
  tai ajatus ei koskaan ota riviä, vaan edellinen sisältö pysyy. Tilarivin
  "Ajaa bash" noudattaa samaa viivettä; nykyään se välähtää nopeassa
  kutsussa. Tarkistettu oikealla kellolla: 0,7 s:n `git status` ei näy
  rivillä eikä tilarivillä missään suunnassa.
- Rivin teksti siistitään selaimessa kuten kierroksessa 1 (`\r`:n jälkeen
  viimeinen osa, ANSI pois, palkin täyte tiivistettynä).
- Ajattelusta näkyy kirjoitettavana oleva lause (alkaessaan edellinen, jotta
  rivi ei näytä kahta sanaa). Piilotetussa ajattelussa rivillä on pelkkä
  "Ajattelee…".

## Suunnat

| Suunta | Mitä rivi sanoo | Vuoron lopussa | Hinta |
| --- | --- | --- | --- |
| **1 · Viimeisin** | Tuorein asia: "Ajattelee · <lause>", käynnistyvän kutsun "$ komento" tai viimeisin tulosterivi. Katkeaa lopusta. Kun kutsu on ollut hiljaa 5 s, oikeassa reunassa lukee "ei tulostetta 0:35". | Lähtee samalla hetkellä kuin tilarivi, kun vastaus tulee. | Kevyin. Pitkästä edistymispalkkirivistä voi katketa juuri lopun prosentti, jos rivi on leveä. |
| **2 · Tilarivi** | Ei uutta riviä. Tilarivi sanoo "Ajattelee 0:04 · <lause>" tai "npm run build 0:42 · <viimeisin rivi>" / "· ei tulostetta 0:35". Kello on vaiheen kello. | Tilarivi vaihtuu vaiheriviksi kuten nyt. | Ei lisää korkeutta. Koko vuoron kello lähtee tilariviltä, ja puhelimessa tulosteelle jää vähän tilaa. |
| **3 · Häntä** | Sama paikka kuin 1, mutta ankkuroitu uusimpaan päähän: pitkä rivi katkeaa alusta häivytykseen, joten prosentti ja ajattelun uusin sana näkyvät aina. Piste sykähtää jokaisesta uudesta tulosteesta, ja 3 s hiljaisuuden jälkeen sen tilalla on "hiljaa 0:12". | Kuten 1. | Elävin. Liikettä koko ajan, ja rivin alku (mistä komennosta on kyse) voi kadota. |
| **4 · Polku** | Valmiit kutsut ✓-merkintöinä ("✓ git fetch · ✓ npm ci"), sitten nykyinen vaihe ja sen viimeisin rivi. Vanhimmat väistyvät vasemmalta. Nopea kutsu ilmestyy vasta valmiina merkintänä, joten se ei välähdä. | Jää valmiin vaiheen rivin alle tiivistelmäksi ("✓ git fetch · ✓ npm ci · ✓ npm test"). | Kertoo eniten. Rivillä on aina paljon tekstiä, ja valmis vuoro on rivin pidempi. Puhelimessa nykyinen vaihe vie usein koko rivin. |

## Mitä host antaa ja mitä suunnat tarvitsevat

- **Elävä ajatteluteksti tulee selaimeen jo nyt.** Daemon tekee Pi:n
  `thinking_delta`-viesteistä `assistant.thinking.delta`-tapahtumia, ja
  selain kokoaa ne käynnissä olevan vuoron ajatteluksi
  (`conversationEvents.ts`) riippumatta siitä, onko työ näkyvissä. Tuotannon
  elävä `ThinkingRow` näyttää siitä jo viimeisen rivin. Lauseen poiminta on
  selaimen työtä. Kun palveluntarjoaja ei anna ajattelua tekstinä, rivillä on
  pelkkä "Ajattelee…".
- **Tuloste:** viimeisin `tool.updated` saman kutsun osalta, kuten
  kierroksessa 1. Edellytys kaikille suunnille on 4 kt:n katkaisun korjaus
  (`live-tool-output-stops-at-4kb`, korjataan nyt), jotta rivi näyttää
  viimeisimmän eikä ensimmäisen tulosteen.
- **Hiljaisuus (1, 2, 3, 4):** aika viimeisimmästä `tool.updated`-tapahtumasta
  tai kutsun alusta (`tool.started`, jota kulunut aika jo käyttää). Pi
  lähettää päivityksen vain uudesta tulosteesta, joten saapumisaika riittää.
- **Syke (3):** saman tapahtuman saapuminen. Ei uutta tietoa.
- **Polku (4):** vaiheen kutsut ja niiden komennot ovat jo selaimessa. Polku
  vuoron jälkeen rakentuu historiasta samasta tiedosta.
- Uutta sopimusta, tapahtumaa tai daemonin tilaa ei tarvita yhdessäkään
  suunnassa.

## Suositus

**1 · Viimeisin, ja siihen 3:n katkaisu alusta silloin, kun rivi on
tulostetta.** Se täyttää kaikki kolme ehtoa pienimmällä muutoksella: yksi
kiinteän korkuinen rivi tilarivin alla, sama paikka työ piilossa ja
näkyvissä, ja hiljaisuus sanotaan suoraan ("ei tulostetta 0:35"). Tulosteen
katkaisu alusta pitää edistymispalkin prosentin ja testirivin lopun
näkyvissä. Ajattelu katkeaa edelleen lopusta, koska lause luetaan alusta.

- 2 säästää rivin, mutta vie tilariviltä koko vuoron kellon ja ahtaa
  tulosteen puhelimessa lähes näkymättömiin.
- 3:n syke on hyvä merkki elävyydestä, mutta se liikkuu koko ajan, ja
  "hiljaa" tulee jo 3 s jälkeen myös tavallisissa tauoissa.
- 4 on hyvä, jos vuoron jäljestä halutaan pysyvä osa. Se on kuitenkin uusi
  päätös valmiin vuoron ulkoasusta, eikä sitä tarvita jumin erottamiseen.

## Kysymys Jarille

Toteutetaanko 4 kt:n korjauksen jälkeen **1 · Viimeisin** (tilarivin alla
aina yksi rivi: ajattelun lause, komento tai viimeisin tulosterivi alusta
katkaistuna, 5 s hiljaisuuden jälkeen "ei tulostetta 0:35", 0,8 s viive niin,
ettei nopea kutsu välähdä, myös tilarivin "Ajaa bash")? Vai haluatko jonkin
2–4:n piirteen mukaan, esimerkiksi 4:n polun valmiin vaiheen alle?

## Päätökset myöhempää tarkistusta varten

- **Paikka tilarivin alla, ei kortin alla.** Perustelu yllä (Paikka).
  Vaihtoehto oli kortin alla, kun työ on näkyvissä, ja tilarivin alla, kun
  se on piilossa. Se siirtäisi riviä työn näkyvyyttä vaihdettaessa.
- **Rivi näkyy myös, kun työ on näkyvissä**, vaikka sama tieto on silloin
  myös korteissa. Vaihtoehto oli piilottaa se silloin. Rivi pysyy kuitenkin
  paikallaan, eikä Näytä työ -painallus muuta sen alla olevaa korkeutta.
- **0,8 s viive** jokaiselle vaihdolle. Kierros 1 käytti 1,5 s, mutta silloin
  rivi oli tyhjä ennen sitä. Nyt rivillä on aina jotain, joten viive vain
  estää välähdyksen, ja 0,8 s riittää siihen ja tuntuu silti välittömältä.
- **Hiljaisuusraja 5 s (1, 2, 4) ja 3 s (3).** Kierroksen 1 suunnassa 2 raja
  oli 10 s, mutta silloin rivi oli tyhjä siihen asti. Tässä rivillä näkyy
  komento, joten lyhyempi raja ei lisää uutta riviä.
- **Tilarivin "Ajaa bash" saa saman viiveen** (tuotantomuutos osana
  toteutusta). Ilman sitä nopea kutsu välähtää edelleen tilarivillä.
- **Vastaus on prototyypissä hetkellinen.** Tuotannossa vastaus virtaa, ja
  silloin tilarivi on jo "Vastaa". Rivi näyttää silloin viimeisimmän
  ajatuksen tai kutsun loppuun asti; sen sisältöä vastauksen aikana ei
  kokeiltu.
- **Ruudunlukija:** rivi ei ole live-alue, koska se ilmoittaisi jokaisen
  rivin. Tilarivin `role="status"` pysyy ennallaan. Suunnassa 2 tilarivin
  oma sisältö korvattaisiin, joten sen pitäisi silti sanoa "Agentti
  työskentelee" ruudunlukijalle. Prototyyppi ei sitä tee.
- **Kaksi rinnakkaista kutsua:** rivi näyttää viimeksi alkaneen, kuten
  kierroksessa 1. Ei kokeiltu erikseen.

## Tarkistukset

- `check-round.mjs`: kaikki neljä suuntaa vaaleana ja tummana, 1440 ja
  390 px, klikkauslistat (Hiljainen 45 s ja työ näkyvissä; Edistymispalkki
  20 s; Ajattelu ja käännös 20 s ja työ näkyvissä; Monta kutsua vuoron
  loppuun). 56 kaappausta, ei konsolivirheitä.
- Lisäkaappaukset joka suunnasta: ajattelu 2 s, käännös, hiljainen,
  edistymispalkki ja monta kutsua 20 s:ssä sekä vuoron loppu, vaalea ja tumma.
- Välähdysajo oikealla kellolla (Nopea kutsu, näyte 100 ms välein, kaikki
  suunnat): rivi ja tilarivi pysyvät ajattelussa koko 0,7 s:n kutsun ajan;
  suunta 4 näyttää kutsun vasta valmiina "✓ git status".
- Tuotantokoodia ei muutettu, joten web- ja selaintestejä ei ajettu.

## Evidenssi

Gitin ulkopuolella `/var/tmp/agent-keep/tool-card-elapsed-time/round2/`:
`check/` ja `check.txt` (`check-round.mjs`) sekä `shots/` (suunnat
tilanteissa).
