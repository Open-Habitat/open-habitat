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
