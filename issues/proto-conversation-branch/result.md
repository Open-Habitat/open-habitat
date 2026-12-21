# Kierros 2 · Sivukysymys (21.12.2026)

Prototyyppi: `design-system/prototypes/rounds/2026-12-21-sivukysymys-1/`
(`NOTES.md` kertoo tilanteet, valinnat, oletukset hostista ja kysymykset).
Rakennettu sivu:
`design-system/prototypes/dist/2026-12-21-sivukysymys-1/offline.html`.

**Akseli:** milloin sivupolku käynnissä olevasta keskustelusta ansaitsee oman
keskustelun.

| Suunta | Päättää | Hinta |
| --- | --- | --- |
| 1 Sivuvastaus | Ei koskaan: yksi vastaus kentän yllä, suljettuna poissa | Ei jatkokysymystä; työksi muuttuva asia aloitetaan alusta |
| 2 Sivukeskustelu | Kun säilytät sen: väliaikainen paneeli vieressä | Eniten uutta pintaa; puhelimessa peittää alkuperäisen |
| 3 Oma keskustelu | Heti: siirryt uuteen, alkuperäisen tila on paluulinkissä | Pikakysymyskin jättää rivin sivupalkkiin |

**Suositus:** 2, koska sivupolun arvon näkee vasta vastauksesta. Kierroksen 1
Viestistä, kopio ja yhteisten tiedostojen varoitus ovat samat kaikissa, ja
Palaa tähän on tuotannon arkki.

**Kysymykset Jarille:** mikä suunta; riittääkö väliaikaiselle lukuoikeus
(suositus kyllä); tarjotaanko sivukysymystä vain agentin työskennellessä
(suositus kyllä); tuleeko Viestistä joka tapauksessa rinnalle (suositus kyllä).

**Varmistettava ennen toteutusta:** saako erillinen Pi-ajo kesken vuoron
olevan istunnon tiedostosta ehjän kopion viimeisimpään valmiiseen vastaukseen.
Käynnissä olevaa istuntoa ei haarauteta.

**Tarkistus:** `check-round` meni läpi (kolme suuntaa, vaalea ja tumma, 1440 ja
390 px). `flows.mjs` painoi läpi kysymisen, sulkemisen, jatkokysymyksen,
säilyttämisen, paluun, viestistä jatkamisen, kopion ja Palaa tähän -arkin
molemmilla leveyksillä sekä puhelinkehyksen `sandbox`-kehyksessä. Kuvat (DSF 2)
ja skriptit: `/var/tmp/agent-keep/2026-12-21-sivukysymys-1/`.

# Kierros 1 · Jatka toisin (12.12.2026)

Prototyyppi: `design-system/prototypes/rounds/2026-12-12-jatka-erikseen-1/`.
Rakennettu sivu (ei versionhallinnassa):
`design-system/prototypes/dist/2026-12-12-jatka-erikseen-1/offline.html`.
Valitsimessa suunnat 1–4; arviointipalkin vaiheet 1–8 ovat ne tilat, jotka
ihminen kohtaa, kukin työpöytänä (1280) ja puhelimena (390), vaalea ja tumma.
Toiminnot kehyksessä (valikon rivi, Lähetä, suhteen linkki) vievät seuraavaan
vaiheeseen. Sisältö on keksittyä.

## Akseli

**Mistä uusi tapa alkaa ja missä kahden keskustelun suhde asuu.** Kaikissa
suunnissa sama tarina: Aino pyysi raportista pidemmän version, haluaa
kokeilla sen sijaan yhden dian versiota, palaa alkuperäiseen, ja molemmat
agentit muokkaavat samaa `raportti.md`:tä. Kopio (Pi:n `/clone`) näytetään
jokaisessa omana vaiheenaan.

## Suunnat

1. **Viestistä.** Oman viestin ⋯-valikossa on Palaa tähän -rivin alla
   "Jatka erikseen…", joka avaa uuden keskustelun luonnoksena: historia ennen
   viestiä ja viesti kentässä muokattavana; mitään ei luoda ennen
   lähettämistä. Yläpalkin ⋯ tarjoaa "Kopioi keskustelu" ilman kysymyksiä, ja
   suhde näkyy uuden keskustelun lukemarivillä ("↳ Jatkoa: …"), railirivin
   toisella rivillä ja alkuperäisen viestin alla ("↳ Jatkettu erikseen: …").
2. **Palaa tähän -valinta.** Nykyinen Palaa tähän -arkki kysyy ensin "Tässä
   keskustelussa / Uutena keskusteluna"; uutena viesti on arkissa
   muokattavana ja tiedostojen palautus on erillinen valinta, oletuksena
   pois, koska se muuttaisi myös alkuperäisen työtilaa. Suhde on
   historiarivi Palaa tähän -rivien kielellä ("Jatkettu erikseen", "Jatkettu
   toisesta keskustelusta"), ja arkki varoittaa, kun palautus korvaisi
   toisen keskustelun muutokset.
3. **Haarapuu otsikossa.** Viestikuplassa on oma painike "Kokeile toisin",
   ja viesti muokataan paikallaan ennen kuin "Jatka erikseen" luo uuden
   keskustelun. Otsikon vieressä on haaramerkki ⑂ N, joka avaa pienen puun
   (alkuperäinen, haarat ja kopiot haarautumiskohtineen), ja historiassa
   katkoviiva merkitsee haarautumiskohdan.
4. **Versiot railissa.** Yksi toiminto "Uusi versio…" (yläpalkin ⋯) kysyy
   kohdan listasta: ylimpänä "Viimeisin vastaus · kopio", sitten omat viestit;
   seuraavassa vaiheessa viesti muokataan. Versiot ovat railissa
   alkuperäisen alla sisennettyinä (tuotannon `depth`) ja otsikossa on
   versiovalitsin "versio 1 · versio 2".

Kaikissa suunnissa sama yhteisten tiedostojen kerros: uusi keskustelu
kertoo heti, että työtila on yhteinen, ja kun toinen keskustelu on muuttanut
tiedostoa, jota tämä keskustelu muutti, historiaan tulee ennen agentin
vastausta rivi "`raportti.md` muuttui keskustelussa … klo 10.27, kun tämä
keskustelu oli viimeksi nähnyt sen klo 10.19". Suunta 3 näyttää saman
puussa, suunta 4 railin ryhmässä ja suunta 2 lisäksi Palaa tähän -arkissa.

## Mitä kukin olettaa hostilta

Yhteistä kaikille (Pi-tutkimuksen "Why the first two belong together"):

- **Pi RPC.** `get_fork_messages` antaa omat viestit, joista voi jatkaa;
  `fork(entryId)` palauttaa valitun viestin tekstin muokattavaksi ja `clone`
  kopioi nykyisen haaran. Molemmat kulkevat Pi:ssä `runtimeHost.fork`in
  kautta ja **vaihtavat ajossa olevan Pi:n istunnon**, joten selaimen
  keskustelu ei saa vain lähettää komentoa nykyiselle kirjoittajalle: silloin
  vanha keskustelu näyttäisi uuden tapahtumat. Daemon tarvitsee
  lähdekeskustelun levossa, luo uuden natiivin istunnon (erillinen Pi-ajo
  `--session <uusi tiedosto>`, kuten avaaminen nyt), varmistaa sen syntyneen,
  avaa sen omana keskustelunaan ja jättää alkuperäisen kirjoittajan
  ennalleen. Laajennuksen veto ja keskeytynyt luonti näytetään virheenä
  eikä puolivalmiina keskusteluna.
- **Suhde natiivista lähteestä.** Suhteen ("jatkoa keskustelusta X, ennen
  viestiä klo 10.16") on tultava uuden istunnon omasta tiedosta (Pi:n
  haarautuneen istunnon otsake, jossa on emoistunto), ei Habitatin omasta
  rekisteristä. Jos Pi ei kirjaa emoa ja kohtaa, suhde ja sen esitys
  kaikissa neljässä suunnassa vaativat toisen ratkaisun; tämä on
  varmistettava ennen toteutusta (ks. päätökset).
- **Yhteiset tiedostot.** Rivi "muuttui keskustelussa …" olettaa, että daemon
  voi lukea saman ihmisen sisarkeskustelun turn-snapshot-merkinnöistä, mitä
  tiedostoja sen edit- ja write-työkalut muuttivat ja milloin; komennoilla
  muutetut tiedostot eivät näy, kuten Palaa tähän -palautuksessakaan.
  Sisarkeskustelu on saman Unix-käyttäjän oma tiedosto, joten
  käyttäjäraja ei muutu.

Suuntakohtaisesti:

1. **Viestistä**: luonnos ennen luontia on selaimen paikallinen tila
   (kenttä esitäytetty `fork`-vastauksen tekstillä); istunto luodaan vasta
   Lähetä-painalluksesta. Kopio on yksi `clone` ja uuden istunnon avaus.
2. **Palaa tähän -valinta**: sama `fork` kuin 1:ssä, mutta arkki tarvitsee
   rewind-esikatselun lisäksi tiedon sisarista, ja valinnainen
   tiedostopalautus uutena keskusteluna käyttää rewind-laajennuksen
   palautusta uuteen istuntoon (palautus kirjataan uuden istunnon
   merkinnäksi). Varoitus palautuksesta vaatii sisarten muutettujen
   tiedostojen vertailun ennen palautusta.
3. **Haarapuu**: puu vaatii kaikkien saman juuren istuntojen luettelon
   (emo-linkit natiiveista otsakkeista koko työtilan istunnoista) ja
   haarautumiskohdan viestin; luettelon on oltava rajattu lukema, ei
   välimuisti.
4. **Versiot**: kuten 3, ja lisäksi railin pitää ryhmitellä rivit emon
   mukaan, mikä muuttaa railin järjestyssääntöä (nyt rivit järjestyvät
   tilan ja ajan mukaan, ei sukulaisuuden).

## Suositus

**1 · Viestistä**, ja suunnan 3 haaramerkki myöhemmin, jos haaroja syntyy
käytössä useita saman keskustelun ympärille.

- Toiminto on siellä, missä ajatus "olisin pyytänyt toisin" syntyy: omassa
  viestissä, Palaa tähän -rivin vieressä. Verbit erottavat ne (palaa / jatka
  erikseen), ja molemmat alkavat samasta kohdasta, joten ihminen oppii yhden
  paikan.
- Se ei muuta Palaa tähän -arkkia, joka jo tekee vaikean tiedostopäätöksen.
  Suunta 2 lisää samaan arkkiin kolmannen ulottuvuuden (missä, keskustelu,
  tiedostot), ja sen "palauta myös tiedostot uutena" on houkutteleva valinta,
  joka muuttaa alkuperäisenkin työtilaa.
- Luonnos uutena keskusteluna näyttää heti oikean lopputuloksen: uusi
  keskustelu, historia valittuun kohtaan, viesti kentässä. Mitään ei luoda
  ennen lähettämistä, joten peruminen ei jätä tyhjiä keskusteluja.
- Rail pysyy ennallaan; suhde on yksi rivi uudessa keskustelussa ja yksi
  alkuperäisessä, eikä uutta navigointirakennetta tarvita.

Hinta: suhde näkyy vain yhdellä rivillä kummassakin, ja useampi haara saman
viestin kohdalla on lista viestin alla. Suunta 4:n versiot sopisivat
paremmin, jos ihmiset vertailevat malleja säännöllisesti, mutta railin
ryhmittely emon mukaan on suuri muutos yhdelle toiminnolle. Suunta 3:n
kuplapainike lisää jokaiseen viestiin näkyvän kontrollin.

## Kysymys Jarille

Ehdotan seuraavaksi kierrosta, joka viimeistelee suunnan 1 ja kokeilee
**kopiota mallin vaihdon yhteydessä**: mallivalitsimeen rivi "Kokeile
toisella mallilla (kopio)", joka tekee kopion ja vaihtaa sen mallin yhdellä
valinnalla, sekä yhteisten tiedostojen rivin kolme muotoa (pelkkä tieto,
tieto + "Näytä muutos", agentille kerrottu automaattisesti). Sopiiko, vai
haluatko ensin nähdä suunnan 1 ja 3:n yhdistelmän (haaramerkki vasta
toisesta haarasta alkaen)?

## Päätökset myöhempää tarkistusta varten

- **Suhde natiivista otsakkeesta.** Oletettu, että Pi kirjaa haarautuneen
  istunnon emon ja kohdan, ja Habitat lukee sen sieltä. Vaihtoehto: daemonin
  oma linkkitallenne, jota projekti välttää (toinen totuuden paikka).
  Varmistettava Pi:n istuntomuodosta ennen toteutusta; jos tietoa ei ole,
  kysymys on arkkitehtuuripäätös.
- **Tiedostot jaetaan, ei kopioida.** Uusi keskustelu näkee työtilan
  sellaisena kuin se on nyt, myös alkuperäisen myöhemmät muutokset.
  Vaihtoehdot: worktree jokaiselle haaralle (raskas, vain Git-työtiloissa)
  tai tiedostojen palautus haarautumiskohtaan (muuttaa alkuperäisen
  työtilaa). Valittu, koska se on totta nykyisessä mallissa eikä lupaa
  eristystä, jota ei ole; suunta 2 näyttää palautuksen valinnaisena.
- **Luonnos ennen luontia.** Suunnassa 1 uusi keskustelu syntyy vasta
  Lähetä-painalluksesta. Vaihtoehto: `fork` heti ja tyhjä keskustelu
  kentän kanssa. Valittu, koska peruttu kokeilu ei jätä tyhjää keskustelua
  railiin.
- **Kopio ilman kysymyksiä.** Suunnassa 1 ja 3 "Kopioi keskustelu" tekee
  kopion heti. Vaihtoehto: arkki kuten suunnassa 2. Valittu, koska kopio
  ei poista eikä muuta mitään, ja yhteiset tiedostot kerrotaan kopion
  ensimmäisessä näkymässä.
- **Uuden keskustelun nimi.** Prototyypissä jatko saa automaattisen
  otsikon uudesta viestistä ja kopio nimen "(kopio)". Vaihtoehto:
  "(jatko)"-pääte. Valittu, koska otsikointi tekee jo tämän ja railissa
  suhde näkyy toisella rivillä.
- **Haaramerkin kuva.** Suunnan 3 merkki ⑂ on prototyypin oma. Railissa
  `branch`-kuvake tarkoittaa jo worktree-agenttia, joten toteutus tarvitsee
  eri merkin, jos suunta 3 valitaan.
- **Muutosrivin laukaisija.** Rivi näytetään, kun sisarkeskustelu on
  muuttanut tiedostoa, jota tämäkin keskustelu muutti, sen jälkeen kun tämä
  viimeksi koski siihen. Vaihtoehto: kaikista työtilan muutoksista (myös
  muiden kuin sisarten), mikä olisi meluisaa.

## Evidenssi

- Tarkistus: `check-round.mjs` kävi kaikki neljä suuntaa vaaleana ja
  tummana 1440 ja 390 px:n levyisinä, klikkaukset kunkin suunnan omilla
  vaiheilla, ei konsolivirheitä: 80 kuvaa,
  `/var/tmp/agent-keep/proto-conversation-branch/r1-check/`.
- Vaihekohtaiset koko sivun kuvat:
  `/var/tmp/agent-keep/proto-conversation-branch/*.png`.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-12-jatka-erikseen-1
```
