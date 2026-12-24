**Current position:** ADR 0046 and rounds 1–3 were accepted. The schedule,
worker and background checks landed. The last browser step is below.

## Part 2: original proposal

[ADR 0046](../../docs/decisions/adr-0046-model-choice-limits-features.md)
awaits Jari's review before prototyping. This proposal does not enforce the
restriction or change which routes are offered.

## Decisions for later review

- Check the job's effective route rather than disabling delegation for the
  whole chat. A profile can override a workspace default in either direction.
  Leave running workers alone because a parent switch does not change them.
- Keep inherited schedules dynamic rather than freezing today's model. Pause
  on refusal and require resume rather than retrying indefinitely or spending
  automatically when the default changes again.
- Ask Taskfleet for a generic launch check rather than trusting agent advice
  or copying the registry. Only the launcher sees the selected command on
  retries and resident rounds. Require a concrete choice when native model
  selection cannot be established rather than guessing which plan will pay.
- Skip an automatic helper tied to a restricted chat instead of letting the
  current cross-provider search charge another account. Honor an independent
  eligible recap choice because the person chose it for that purpose.

## Part 3, kierros 1 (13.12.2026): ennen valintaa ja valitessa

Prototyyppi: `design-system/prototypes/rounds/2026-12-13-vain-keskusteluun-1/`
(rakennus ja tarkistus kierroksen `NOTES.md`:ssä). Vastaa ADR 0046:n kahteen
ensimmäiseen kysymykseen: näkeekö henkilö Asetukset › Tekoäly -sivulla ennen
kytkentää, että Kimi Code tai Qwen Token Plan käy vain keskusteluihin, ja
ymmärtääkö hän, mitä oletukseksi tekeminen tarkoittaa; ja erottaako
mallivalitsin (Yksi lista) tämän keskustelun vaihdon oletuksen vaihdosta
antamatta ymmärtää, että käynnissä oleva työ pysähtyy. Pohjana ovat
hyväksytyt Pikavalinnat ja Yksi lista sekä nykyinen tuotannon näkymä.

**Tilanteet kaikissa suunnissa:** ei kytketty; kytketty mutta ei oletus;
oletus, kun päivittäisellä ajastuksella on oma malli (Aamukatsaus, DeepSeek);
oletus, kun ajastus perii oletuksen (Päiväraportti). Keskustelussa on worker
käynnissä toisella mallilla. Puhelin ja työpöytä, vaalea ja tumma.

**Kaikissa samat:** merkki *Vain keskusteluihin* pikavalinnassa (ennen
kytkentää), kytkentäikkunan alussa, kytketyllä rivillä, valitsimen reitin
otsikossa ja kentän pillerissä; malli on valittavissa keskusteluun; valitsin
sanoo, että valittu malli vastaa *tämän keskustelun seuraavaan viestiin* ja
että käynnissä oleva worker ja ajastukset jatkavat omilla malleillaan.

**Akseli: kuinka paljon seurauksesta näkymä näyttää ja missä kohdassa.**

1. **Merkki.** Merkki ja yksi lause: ei ajastettuihin ajoihin, workereihin
   eikä automaattisiin otsikoihin ja tilannekatsauksiin. Oletusmallin voi
   vaihtaa kysymättä; sen jälkeen rivillä lukee, että oletusta perivät
   ajastukset keskeytyvät. Valitsimessa vain Valitse tähän keskusteluun ja
   linkki Muuta oletusmallia.
   *Olettaa hostilta:* reitin `interactive_only` selaimelle (on jo
   mallivastauksen `routes`-kentässä). Ei muuta.
2. **Seuraukset.** Kytkentäikkuna luettelee, mihin tilaus käy (✓ omat
   keskustelut) ja mihin ei (✕ ajastetut ajot myös Aja nyt, ✕ workerit ja
   apuagentit, ✕ automaattiset otsikot, kuvakkeet ja tilannekatsaukset).
   Kun vain keskusteluihin käyvästä mallista ollaan tekemässä oletusta,
   näkymä näyttää ennen tallennusta henkilön omat ajastukset: Aamukatsaus
   jatkaa omalla mallillaan, Päiväraportti ei käynnisty tänään 16.00 vaan
   keskeytyy, kunnes sille valitaan malli (linkki ajastukseen); uudet
   workerit tarvitsevat mallin, käynnissä oleva työ jatkaa. Vasta sitten
   Tee oletukseksi. Tallennuksen jälkeen oletusrivillä on keskeytyvä
   ajastus nimeltä ja Avaa ajastus. Valitsimessa Vaihda: *Tämä keskustelu* /
   *Myös oletus*; jälkimmäinen näyttää saman luettelon ja painike sanoo
   Valitse ja tee oletukseksi.
   *Olettaa hostilta:* lisäksi ajastuslistan (`agent-schedule`: `model`
   puuttuu = perii, `next_run_at`, työtila) ja työtilojen omat
   mallivalinnat, jotta ennuste koskee vain ajastuksia, jotka todella
   perivät muutettavan oletuksen. Sopimus riittää; uutta tilaa ei tarvita.
3. **Taustaoletus.** Oletus jaetaan: *Keskustelujen oletus* (mikä tahansa
   malli) ja *Taustatyön oletus* (ajastukset, workerit, otsikot ja
   tilannekatsaukset; oletuksena Sama kuin keskusteluissa, vain keskusteluihin
   käyvät pois käytöstä syyn kanssa). Kun keskustelujen oletus on vain
   keskusteluihin, rivin alle tulee pyyntö valita taustatyön malli
   pikapainikkeista, ja siihen asti perivä ajastus keskeytyy. Valitsin näyttää
   alareunassa molemmat oletukset.
   *Olettaa hostilta:* uuden tallennetun asetuksen (taustatyön oletus), jonka
   ajastusten, Taskfleetin esitarkistuksen ja apurien valinta lukee ennen
   työtilan ja Pi:n oletusta. Se muuttaa ADR 0046:n ratkaisua (ei omaa
   tallennettua kelpoisuustietoa, dynaaminen periminen) ja on siksi
   arkkitehtuurimuutos.

**Suositus: Seuraukset.** Se on ainoa suunta, joka kertoo seurauksen ennen
kuin se tapahtuu ja juuri tämän henkilön ajastuksilla: Päiväraportin
keskeytys on henkilölle yllätys vain, jos se tulee jälkikäteen. Se ei
tarvitse uutta tallennettua tilaa, vaan käyttää ADR 0046:n sääntöä ja
olemassa olevaa ajastuslistaa, ja kun mikään ajastus ei peri oletusta, se ei
kysy turhaan (Aamukatsaus jatkaa). Merkki on kevyin, mutta sen yleinen lause
"keskeytyvät" ei kerro, koskeeko se ketään, ja keskeytyksen huomaa vasta
ajastuksen rivillä. Taustaoletus estää keskeytykset kokonaan, mutta jokainen
henkilö näkisi kaksi oletusta, vaikkei koskaan kytkisi vain keskusteluihin
käyvää tilausta, ja se vaatii uuden asetuksen läpi koko käynnistysketjun.

**Kysymys Jarille:** Valitaanko Seuraukset? Jos valitaan, ehdotan seuraavaksi
ajastusikkunan kierrosta (ADR:n kolmas kysymys): miten henkilö huomaa
perityn, vain keskusteluihin käyvän mallin, korjaa keskeytyneen ajastuksen
antamalla sille oman mallin ja jatkaa sitä vaihtamatta keskustelun mallia.
Siihen kuuluu tämän kierroksen "Anna ajastukselle oma malli" -linkin
kohde.

**Päätökset myöhempää tarkistusta varten:**

- *Merkin sana on "Vain keskusteluihin"*, ei ADR:n "Chat only" suoraan
  käännettynä ("Vain chattiin") eikä tuotannon tilannekatsausvalitsimen "Ei
  taustatöihin". Myönteinen muoto kertoo, mihin tilausta voi käyttää;
  kieltävä jäi luetteloon. Tilannekatsauksen valitsin voi jatkossa käyttää
  samaa sanaa.
- *Oletus on kierroksella yksi* (Asetukset › Tekoäly › Oletusmalli, jota
  työtila `kotisivu` perii, koska sillä ei ole omaa valintaa). Tuotannossa
  työtilan oma valinta voittaa; Seurausten ennuste koskee silloin vain
  ajastuksia, joiden työtila perii muutettavan oletuksen. Vaihtoehto oli
  näyttää kaksi tasoa (oma ja työtilan oletus), mikä olisi vienyt kierroksen
  pois sen kysymyksestä.
- *Ennuste puhuu seuraavasta ajosta* ("ei käynnisty tänään 16.00 vaan
  keskeytyy"), ei väitä ajastuksen jo keskeytyneen: ADR:n mukaan tarkistus
  tehdään käynnistyksessä, ja oletuksen voi vielä vaihtaa takaisin ennen sitä.
- *Valitsimen Myös oletus* on Seurausten oma lisäys; tuotannossa oletuksen
  voi tehdä kentän valitsimesta vain palautuksessa ("Tee siitä myös uusien
  keskustelujen oletus"). Vaihtoehto olisi pelkkä Muuta oletusmallia -linkki
  Asetuksiin kuten Merkissä.
- *Kimi Code -kytkentä on avain* (registry: `subscription_key`, alue
  Manner-Kiina), ei laitekoodikirjautuminen kuten aiemman kierroksen 3
  luonnoksessa; Qwenin ikkunassa alue (Singapore / Peking) ja paketti
  (henkilö / tiimi) kuten osassa 1.
- *Workerin merkki* on kierroksella vain pilleri "1 worker käynnissä · Worker
  käyttää mallia GPT-6.1 Sol"; kieltäytymisen esitys workerissa on
  myöhempi kierros.

Tarkistus: `check-round.mjs` 164 kaappausta (kolme suuntaa, 1440 ja 390,
vaalea ja tumma, kunkin suunnan vuorovaikutukset), ei konsolivirheitä eikä
vaakavieritystä. Kuvat: `/var/tmp/agent-keep/interactive-only-model-routes/round-1/`
(ei repossa).

## Part 3, kierros 2 (13.12.2026): ajastus ja sen malli

Prototyyppi: `design-system/prototypes/rounds/2026-12-13-vain-keskusteluun-2/`
(rakennus ja tarkistus kierroksen `NOTES.md`:ssä). Vastaa ADR 0046:n
kolmanteen kysymykseen: huomaako henkilö perityn, vain keskusteluihin käyvän
mallin, korjaako hän keskeytyneen ajastuksen omalla mallilla ja jatkaako hän
sitä vaihtamatta keskustelun mallia. Pohjana kierroksen 1 Seuraukset ja
tuotannon Ajastukset-sivu (lista, ajastuksen näkymä, Ajot ja Asetukset ja
rajat).

Tuotannossa ei ole ajastusikkunaa, jota ADR olettaa: agentti luo ja muuttaa
ajastukset keskustelussa, ja sivulla voi vain ajaa, keskeyttää, jatkaa ja
poistaa. Siksi kierroksessa on kaksi aitoa suuntaa.

**Tilanteet molemmissa:** uusi ajastus, kun oletus on vain keskusteluihin
(Oletus näyttää osuman *nyt Kimi K3.1 Code · Kimi Code* ja lähteen
*Asetukset › Tekoäly › Oletusmalli; työtila kotisivu perii sen*; tallennus
estetty syyn kanssa ja tarjolla pikapainikkeet GPT-6.1 Sol ja DeepSeek V4
Pro vain tälle ajastukselle); sama ilman sopivaa mallia (linkki
Asetukset › Tekoäly); Päiväraportti keskeytetty, koska sen perimä oletus
muuttui (rivillä *Odottaa mallia* ja *Ei ajoja: perii oletusmallin Kimi K3.1
Code, joka käy vain keskusteluihin*; ohje ja aika ennallaan; Ajoissa ke 9.12.
*Ei aloitettu* ja malli); korjaus omalla mallilla, jonka jälkeen ajastus on
yhä keskeytetty ja huomautus tarjoaa *Jatka · seuraava ma 14.12. klo 16.00*,
väliin jääneitä ajoja ei tehdä; Aja nyt keskeytetylle (ennen korjausta
kieltäytyy ja kirjautuu Ajoihin, jälkeen ajaa kerran jatkamatta ajastusta).
Jatka ennen korjausta ei jatka vaan vie mallin valintaan. Aamukatsaus jatkaa
omalla mallillaan koko ajan. Puhelin ja työpöytä, vaalea ja tumma.

**Akseli: kuinka paljon ajastuksesta henkilö muokkaa suoraan.**

1. **Ikkuna.** Ajastukset-sivulle tulee Uusi ajastus ja Muokkaa: lomake,
   jossa nimi, ohje, aika, työtila, malli ja ilmoitus. Esto on mallikentän
   alussa pikapainikkeineen. Keskeytynyt ajastus korjataan samassa
   ikkunassa (huomautuksen *Valitse ajastukselle malli* ja Jatka avaavat sen
   mallin kohdalta), ja ikkunassa on Tallenna ja Tallenna ja jatka.
   *Olettaa hostilta:* selaimelle ajastuksen luonnin ja muutoksen
   (kaikki kentät) daemonin API:in; tänään vain agentin CLI luo ja muuttaa.
   Lisäksi samat kuin alla.
2. **Keskustelussa.** Ajastus syntyy edelleen keskustelussa. Kun
   `schedule create` kieltäytyy, Habitatin rivi agentin vastauksen alla
   kertoo, minkä oletuksen ajastus perisi ja mistä, ja tarjoaa sopivat
   mallit vastauksina (*Käytä mallia DeepSeek V4 Pro* lähettää viestin
   agentille, joka luo ajastuksen sillä mallilla; uusi rivi kertoo mallin
   olevan vain tälle ajastukselle). Ajastuksen sivulla suoraan muuttuu vain
   malli: huomautuksen pikapainikkeet tai *Valitse ajastukselle malli*
   (mallilista paikallaan). Ohje ja aika muutetaan keskustelussa kuten
   nyt.
   *Olettaa hostilta:* selaimen ajastustoiminnoksi mallin asettamisen
   (oma malli tai Oletus) ja kieltäytymisen tulosteeseen rakenteisen koodin
   `model_interactive_only` sekä ratkaistun parin ja sen lähteen, jotta
   Habitat voi piirtää rivin kuten nykyisen muutosrivin.

**Molemmat olettavat hostilta:** ajastuslistaan ratkaistun oletuksen
(malli, reitti, lähde: työtilan oma valinta, Asetusten oletus tai Pi:n oma
valinta) kun `model` puuttuu; uuden keskeytyssyyn `paused_by: "model"`; ajon
syyn `model_interactive_only` ja yrityksen mallin Ajoissa; kieltäytyvän
Jatka-toiminnon, joka ei jatka ennen kuin malli käy; reitin
`interactive_only` (on jo mallivastauksessa).

**Suositus: Keskustelussa.** Se ratkaisee kysymyksen pienimmällä uudella
pinnalla: selain saa yhden uuden toiminnon (mallin asetus), ja se on juuri
se valinta, joka koskee maksamista ja vaatii henkilön suostumuksen. Muu
säilyy tuotteen nykyisessä säännössä, että ajastukset tehdään pyytämällä
agenttia; luonnissa henkilön suostumus näkyy hänen omana viestinään
historiassa. Korjaus on yhden painalluksen päässä huomautuksessa, ja
Jatka-painike kertoo seuraavan ajon. Ikkuna on suorempi ja tuttu
lomakkeena, mutta se tekee Ajastukset-sivusta toisen paikan muokata ohjetta
ja aikaa ja vaatii luonti- ja muutos-API:n; se kannattaa vain, jos
ajastusten tekeminen ilman agenttia halutaan muutenkin.

**Kysymys Jarille:** Valitaanko Keskustelussa? Jos valitaan, ehdotan
kierrokseksi 3 workerin merkin ja agentin viestin (ADR:n neljäs ja viides
kysymys): missä kieltäytyminen näkyy, kun yksikään worker ei käynnistynyt,
erottuuko estetty seuraava kierros kadonneesta residentistä, ja miten agentti
sanoo, mikä malli esti minkä, mikä jatkaa ja mihin se tarvitsee luvan.
Tämän kierroksen agentin viesti on vain paikanpitäjä.

**Päätökset myöhempää tarkistusta varten:**

- *Oletus on valittavissa, vaikka se osuu nyt vain keskusteluihin
  käyvään malliin*, mutta tallennus estyy. Vaihtoehto oli poistaa Oletus
  käytöstä kuten Kimin mallit. Oletus on dynaaminen (ADR), ja henkilön
  pitää nähdä, mihin se osuu ja mistä se tulee.
- *Pikapainikkeet tarjoavat kunkin sopivan reitin ensimmäisen mallin*
  (GPT-6.1 Sol, DeepSeek V4 Pro); koko lista on Valitse ajastukselle malli
  -kohdassa. Vaihtoehto oli yksi suositeltu malli, mutta Habitat ei tiedä
  hintoja eikä siksi voi suositella.
- *Jatka ennen korjausta vie mallin valintaan* sen sijaan, että painike
  olisi pois käytöstä. Pois käytöstä oleva painike ei kerro syytä
  puhelimella.
- *Aja nyt korjauksen jälkeen ei jatka ajastusta*; Jatka on erillinen ja
  näyttää seuraavan tavallisen ajon. ADR vaatii nimenomaisen jatkamisen.
- *Aja nyt ennen korjausta kirjautuu Ajoihin* "Ei aloitettu · Aja nyt",
  kuten ADR vaatii myös käsin käynnistetyltä ajolta.
- *Keskeytyssyy näkyy omana merkkinään* "Odottaa mallia" (varoitussävy) ja
  lasketaan "vaatii huomiota" -lukuun, ei yleisenä Keskeytetty-merkkinä,
  jotta lista kertoo syyn ilman avaamista.
- *Habitatin rivin pikapainike lähettää viestin agentille heti*, ei vain
  täytä kenttää. Painallus on suostumus, ja viesti jää historiaan. Selain
  ei luo ajastusta itse agentin tulosteen perusteella, joten agentin
  tulosteen luotettavuus ei ole turvaraja.
- *Mallin vaihto ei koske keskustelua*: kentän pilleri pysyy Kimi K3.1
  Codessa koko luonnin ajan, ja mallilistan alla sanotaan, että valinta
  koskee vain tätä ajastusta.

Tarkistus: `check-round.mjs` 116 kaappausta (kaksi suuntaa, 1440 ja 390,
vaalea ja tumma, kunkin suunnan vuorovaikutukset), ei konsolivirheitä. Kuvat:
`/var/tmp/agent-keep/interactive-only-model-routes/round-2/` (ei repossa).

## Part 3, kierros 3 (13.12.2026): workerin merkki ja agentin viesti

Prototyyppi: `design-system/prototypes/rounds/2026-12-13-vain-keskusteluun-3/`
(rakennus ja tarkistus kierroksen `NOTES.md`:ssä). Vastaa ADR 0046:n
neljänteen ja viidenteen kysymykseen: missä kieltäytyminen näkyy, kun
yksikään worker ei käynnistynyt; erottuuko avustajan estetty seuraava kierros
kadonneesta tai lopetetusta avustajasta; ja sanooko agentti ilman raakaa
JSONia, mikä malli esti minkä, mikä jatkaa ja mihin se tarvitsee luvan.
Pohjana kierrosten 1 ja 2 valinnat (Seuraukset, Keskustelussa) ja tuotannon
Workerit-merkki, Avustajat-siru ja niiden paneeli (`BackgroundStrip`,
`WorkerMark`).

**Tarina kaikissa tilanteissa:** keskustelun malli ja työtilan `kotisivu`
oletusmalli vaihdettiin Kimi K3.1 Codeen (Kimi Code, vain keskusteluihin;
Habitatin rivi kertoo sen keskustelussa). Profiililla `nopea` ja avustajalla
`katselmoija` ei ole omaa mallia, joten ne perivät oletuksen. Worker
*Raportin PDF-vienti* käyttää profiilia `syva` (GPT-6.1 Sol): sen rivi
näyttää kaiken aikaa tavallisen työn merkin ja sanat *agentti odottaa ·
GPT-6.1 Sol*, joten se ei näytä estetyltä. Puhelin ja työpöytä, vaalea ja
tumma.

**Tilanteet:**

- *Worker ei käynnisty.* Agentin viesti: en käynnistänyt workeria
  Hakusuodattimen korjaus; profiili `nopea` käyttäisi oletusmallia Kimi K3.1
  Code, joka käy vain keskusteluihin; PDF-vienti jatkaa GPT-6.1 Solilla;
  toinen malli kuluttaa toisen tilin käyttöä, joten tarvitsen luvan (GPT-6.1
  Sol, ChatGPT-tilaus, `syva`; DeepSeek V4 Pro, API-avain, maksu käytön
  mukaan, `halpa`); oletusmallia en muuta. Alla Habitatin rivi: mitä ei
  käynnistetty, millä parilla ja mistä se tuli, "Mitään ei käynnistetty eikä
  siirretty toiselle tilille", ja vastaukset *Käynnistä mallilla …*.
  Vastaus lähtee agentille omana viestinä, agentti käynnistää workerin, ja
  se ilmestyy merkkiin.
- *Avustajan kierros estetty.* Katselmoijan siru näyttää nimen, estetyn
  merkin (rengas ja viiva, varoitussävy) ja sanat *kierros 4 estetty*. Rivillä:
  *kierros 4 estetty · Kimi K3.1 Code käy vain keskusteluihin* ja *kierros 3
  raportoitu · keskeneräinen työ haarassa*: edellisen kierroksen tulos on yhä
  laskeutumassa. Vertailurivit samassa paneelissa: kadonnut avustaja
  (katkoviivarengas, *tila ei tiedossa · Taskfleet ei tavoita*) ja lopetettu
  (pysäytysmerkki, *lopetettu · haara poistettu*). Agentti sanoo, ettei
  katselmoija ole kadonnut eikä lopetettu ja että kierroksen 3 korjaukset voi
  mergetä mallista riippumatta, ja pyytää lupaa malliin, joka koskisi vain
  katselmoijaa. Habitatin rivillä *Jatka mallilla …*.
- *Mitä vaihto pysäytti (ajastus).* Agentti luettelee: *Ei käynnistynyt*
  (worker, katselmoijan kierros 4), *Keskeytetty* (Päiväraportti),
  *Jatkaa ennallaan* (PDF-vienti, Aamukatsaus, tämä keskustelu) ja
  *Tarvitsen luvan*. Rivit worker- ja avustajavastauksineen sekä ajastuksen
  rivi *Avaa ajastus*, joka vie kierroksen 2 riviin "Odottaa mallia" ja sen
  huomautukseen; ajastuksen malli valitaan sen sivulla, ei vastauksena.

**Akseli: missä kieltäytyminen pysyy näkyvissä, kun työtä ei syntynyt.**

1. **Viestissä.** Kieltäytyminen sanotaan kerran keskustelussa: agentin viesti
   ja Habitatin rivi vastauksineen. Workerit-merkki näyttää vain ajot, jotka
   ovat olemassa, joten kieltäytynyt pyyntö ei näy siinä. Avustaja on
   olemassa, joten sen estetty kierros näkyy sen sirulla ja rivillä, ja
   rivin *Valitse malli keskustelussa* vie Habitatin riville.
   *Olettaa hostilta:* alla luetellut yhteiset tiedot.
2. **Merkissä.** Sama viesti ja rivi, ja lisäksi kieltäytynyt pyyntö jää
   Workerit-merkkiin: merkissä *⊘ 1 ei käynnistynyt*, paneelissa oma ryhmä
   *Ei käynnistynyt* (nimi, pyydetty 13.52, pari ja lähde) samoine
   vastauksineen ja *Ohita*. Avustajan rivillä vastaukset ovat suoraan.
   *Olettaa hostilta:* lisäksi säilytetyn kieltäytyneen yrityksen tietueen
   (ajoa ei ole, joten Taskfleet tai daemon tallentaa yrityksen), sen
   listauksen merkille ja selaimen Ohita-toiminnon, joka poistaa sen.

**Molemmat olettavat hostilta** (kentät, joita merkki ja viesti lukevat):

- Yksi kieltäytymisen muoto (ADR:n "One refusal") laajennettuna niin, että
  rivin ei tarvitse jäsentää lausetta: `code: "model_interactive_only"`,
  `message` (lokalisoitu lause), `action` (`worker_create`,
  `resident_round`, `schedule_run`), todellinen pari (`provider`, `model`)
  ja reitin nimi rekisteristä, `source` (`profile` nimineen,
  `workspace_default`, `pi_native` tai oma valinta) sekä kohde (workerin
  otsikko tai avustajan nimi ja kierros).
- Workerin kieltäytymisestä Habitatin rivi keskustelussa. Lähde on
  same-user-resolveri, joka palautti kieltäytymisen Taskfleetille ja tietää
  Habitatista lähteneen työn pääkeskustelun; rivi ei jäsennä agentin
  komennon tulostetta.
- Spinoff-listaan ajon ratkaistun mallin (`model`) jokaiselle ajolle, jotta
  jatkava worker näyttää mallinsa, ja residentille kierroksen tilan
  `round_state: "refused"` kieltäytymisineen, joka säilyy ajossa, kunnes
  seuraava kierros alkaa (ADR: "retain it on an existing run for the pill").
- Vastausten mallit selain laskee mallivastauksen reiteistä
  (`interactive_only`) ja kytketyistä tileistä kuten kierroksessa 2.

**Suositus: Viestissä.** Kieltäytynyt pyyntö ei ole työtä: mitään ei
käynnistetty, ja merkki, joka näyttää vain olemassa olevat ajot, pysyy
totena ilman uutta tallennettua tilaa. Henkilön valinta tehdään joka
tapauksessa vastauksena agentille, joten paras paikka sille on se
keskustelu, jossa agentti juuri pyysi lupaa, ja suostumus jää historiaan.
Merkissä muistuttaa kieltäytymisestä myös sen jälkeen, kun keskustelu on
vierinyt ohi. Se vaatii kuitenkin tietueen yritykselle, jota ei ole
olemassa, Ohita-toiminnon ja säännön siitä, milloin tietue vanhenee. Se on
juuri sellainen toinen totuuden paikka, jota projekti välttää, ja agentti on
jo kertonut saman asian. Avustajan estetty kierros näkyy molemmissa
merkissä, koska avustaja on olemassa ja sen tila on muuttunut.

**Kysymys Jarille:** Valitaanko Viestissä? Jos valitaan, kierrokset ovat
valmiit, ja ehdotan toteutusta neljässä osassa:
(a) daemonin tarkistus ja yksi kieltäytymisen muoto ajastuksille (luonti,
muutos, jatko, jokainen ajo, `paused_by: "model"`, Ajoihin syy ja malli)
sekä selaimen ajastusrivi ja mallin asetus (kierros 2);
(b) Taskfleetin yleinen käynnistystä edeltävä tarkistus ja Habitatin
same-user-resolveri, joka kattaa lapset, uusintayritykset ja residentin
kierrokset, ja spinoff-listan `model` ja `round_state: "refused"`;
(c) taustan apurit (otsikot, tilannekatsaukset, kuvakkeet) jaetussa
valitsimessa; ja
(d) selaimen merkit: Asetusten Seuraukset ja mallivalitsin (kierros 1),
Habitatin rivi vastauksineen worker- ja avustajakieltäytymisille, estetyn
kierroksen merkki sekä agentin ohje viestin muodosta.
Osa (b) koskee Taskfleetiä, joka on tämän repositorion ulkopuolella, joten
sen sopimus kannattaa sopia ensin.

**Päätökset myöhempää tarkistusta varten:**

- *Estetyllä kierroksella on oma merkki* (rengas ja viiva,
  varoitussävy), ei `WorkerMark`in olemassa oleva laji. Vaihtoehdot olivat
  `idle` tai `unfinished`. Merkki ei saa näyttää kadonneelta (katkoviiva)
  eikä epäonnistuneelta (punainen), koska avustaja on kunnossa ja odottaa vain
  mallia.
- *Vastaukset nimeävät mallin, eivät profiilia*; profiili näkyy agentin
  viestissä ja vastauksen vihjetekstissä. Selain ei tunne Taskfleetin
  profiileja eikä sitä, mihin malliin kukin ratkeaa. Vaihtoehto olisi, että
  resolveri lisäisi kieltäytymiseen sopivat profiilit (`eligible`); se
  voidaan lisätä, jos mallin nimi ei riitä agentille.
- *Avustajaa ei merkitä etukäteen* mallin vaihdon jälkeen, vaan vasta kun
  kierros on oikeasti kieltäytynyt. ADR tarkistaa käynnistyksessä, eikä
  avustajaa ehkä enää pyydetä. Ennuste vaatisi jokaisen avustajan valinnan
  ratkaisemista. Kierroksen 1 Seuraukset kertoo jo ennen vaihtoa, että uudet
  workerit tarvitsevat mallin.
- *Vastaus lähettää viestin agentille*, eikä selain käynnistä workeria tai
  kierrosta itse. Käynnistys on agentin, Taskfleetin ja resolverin, joten
  agentin tulosteen luotettavuus ei ole turvaraja (sama kuin kierroksessa 2).
- *Jatkavan workerin malli näkyy rivillä aina*, ei vain vaihdon jälkeen,
  jotta muuttumaton työ näyttää tavalliselta eikä erikseen "ei estetyltä".
- *Mallin vaihto sanotaan Habitatin rivinä keskustelussa* ("Keskustelun malli
  ja työtilan kotisivu oletusmalli on nyt …"). Tuotannossa sellaista riviä ei
  ole. Se antaa agentin myöhemmille viesteille taustan; vaihtoehto oli jättää
  vaihto vain kentän pilleriin.
- *Merkissä-suunnan Ohita ei lähetä agentille viestiä*: agentti tietää jo,
  ettei worker käynnistynyt.
- *Ajastusta ei korjata vastauksena*, vaan Avaa ajastus vie sen sivulle
  (kierros 2), koska ajastuksen malli on sivun ainoa suora muutos ja koskee
  joka ajoa, ei yhtä käynnistystä.

Tarkistus: `check-round.mjs` 104 kaappausta (kaksi suuntaa, 1440 ja 390,
vaalea ja tumma, kunkin suunnan vuorovaikutukset), ei konsolivirheitä. Kuvat:
`/var/tmp/agent-keep/interactive-only-model-routes/round-3/` (ei repossa).

## Part (b): worker and resident launch check

The core ships Taskfleet 0.27.0 and a same-account resolver. For Pi it checks
an explicit selection, the target workspace default, or the native launch
directory's default. It runs before a Taskfleet-owned launch, including a
child, retry, or resident round; a resumed Pi uses the active native branch's
recorded model. It pins provider and model together, and returns the same
`model_interactive_only` refusal as schedules for restricted routes. An
unresolved choice needs a selection; an incomplete native check fails without
binding a create's idempotency key.

Viestissä: a rejected create is retained by Taskfleet for replay but is not a
Workers row. A resident's refused next round remains on its existing row with
its previous report and work intact. The launch model is available for existing
rows. The agent's explanation and the eligible-model response line are part (d).

### Decisions for later review

- **Tool precedence and rollout:** The conductor chose to keep personal
  Taskfleet precedence rather than override it. The daemon warns at startup if
  `taskfleet` on its path is older than 0.27.0. Drain old runs and tmux servers,
  update any personal binary before use, and reopen existing shells and
  conversation processes so they acquire the resolver.
- **Native Pi trust:** Taskfleet can supply project trust after the resolver
  runs. With no explicit profile trust flag, accept a native default only when
  both trust outcomes identify the same pair. A project setting that would
  change the answer needs a concrete model in the profile instead of a guess.
- **Native Claude Code:** The conductor chose to preserve its aliases and
  defaults. Check applicable settings and the resolver's environment for
  endpoints registered as chat-only; allow an unregistered endpoint with one
  local diagnostic per launch. Do not equate every Anthropic-compatible
  endpoint with Anthropic, or guess a native Claude model ID for the UI.
- **Native Claude launch environment:** The conductor accepted that Taskfleet
  0.27.0 cannot bind the eventual tmux pane environment to the resolver's
  observation. The operator guide prefers native settings files to shell
  exports and includes draining older tmux servers. Taskfleet follow-up:
  `@totally-doubtful-advice` (unlaned).

### Independent review

Critical review for billing, launch correctness and release integrity. The
finder and verifier confirmed incomplete-observation and provider-pin issues;
both were fixed. A remaining Taskfleet launch-environment gap was assessed and
filed upstream. Review and assessment:
`/var/tmp/agent-keep/interactive-only-model-routes/worker-model-review/`.

### Verification

- Race-enabled daemon, CLI, host and gateway package checks passed. The
  daemon ran as the normal UID in a private mount namespace with the installed
  key-proxy socket masked. The pinned Taskfleet test denied an inherited
  chat-only route without starting Pi, then launched with the eligible pair.
- Contract generation and validation passed. Web checks passed (2,589 tests),
  and the named-worker, worker-panel and worker-view specs passed three focused
  runs with two workers.
- Target/lock parity, the Linux amd64 core build and its closure check, and
  `scripts/verify-release.sh` for the packaged amd64 product passed. No live
  installation was changed.

## Part (d): Settings, model-picker and conversation marks

Round 1's consequences preview and chat-only marks are implemented. The
[browser and agent delivery](../chat-only-browser-marks/result.md) shows one
refusal in the owning conversation, offers a model reply for a new worker's
task, marks a blocked helper, and leaves the billing choice to the person.
This stays open for the same helper to resume with a model choice for that
round only. Until Taskfleet supports that choice, the conversation can offer
a separate worker without changing the helper or its defaults.
