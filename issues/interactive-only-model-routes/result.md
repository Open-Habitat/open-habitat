## Part 2: proposed decision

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
