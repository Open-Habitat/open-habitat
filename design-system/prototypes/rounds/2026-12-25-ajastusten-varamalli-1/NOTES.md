# Ajastusten varamalli, kierros 1

**Akseli: missä ihminen sanoo, mitä tehdään, kun ajastuksen mallia ei voi käyttää.**

**Suositus: Yhteinen.** Kiintiö on tilauksen, ei ajastuksen, joten sen loppuessa epäonnistuvat kaikki samaa tilausta käyttävät ajot. Yksi valinta korjaa ne kerralla ja koskee myös ajastuksia, joita agentit tekevät myöhemmin. Poikkeuksen voi silti tehdä ajastuksen omalla sivulla.

| Suunta | Missä valitaan | Mitä se maksaa |
| --- | --- | --- |
| 1 Ajastuksessa | Ajastuksen sivulla, sen oman mallin alla. | Sama valinta tehdään joka ajastukselle. Agentin tekemä uusi ajastus jää ilman varamallia, ellei agentti aseta sitä. |
| 2 Yhteinen | Kerran Ajastukset-sivulla, listan yläpuolella. Ajastus voi poiketa tai olla ilman. | Uusi asetus sivun yläosaan. Jos varamalli maksaa käytön mukaan, sama lupa koskee myös tulevia ajastuksia. |
| 3 Ajosta | Epäonnistuneen ajon ilmoituksessa: Jatka ja käytä jatkossakin tai Jatka vain tämä ajo. | Jokaisen ajastuksen ensimmäinen epäonnistunut aamu menetetään. Varautua ei voi, eikä sivulla näy, että varamallin voisi valita. |

## Mitä katsoa

Yläreunan kolme hetkeä ovat samat joka suunnassa, ja hetki säilyy, kun suunta vaihtuu.

1. **Valinta** (to 17.12. klo 8.05): Claude-tilauksen kiintiö loppui yöllä, ja kaksi ajoa epäonnistui. Valitse varamalli. Aja nyt näyttää suunnissa 1 ja 2, että ajo onnistuu varamallilla.
2. **Ajastus**: varamalli näkyy rivillä ja sivulla. Kuukausikoosteella on käytön mukaan maksettava varamalli.
3. **Aamulla** (ma 21.12. klo 8.05): Aamukatsauksen teki varamalli. Riippuvuuksien tarkistuksessa myös varamallin kiintiö oli lopussa. Su 20.12. ajossa malli vaihtui kesken; avaa ajo nähdäksesi, miten keskustelu kertoo sen.

Malliluettelo on tuotannon `ModelListPicker`. Vain keskusteluihin käyvä malli näkyy siinä harmaana syineen, kuten ajastuksen mallivalinnassa nyt, eikä sitä voi valita. Ajastuksen oma malli ei kelpaa varamallikseen. Kaksi huomautusta on uusia:

- API-avaimen malli: "maksu käytön mukaan" (sanat ovat jo `web/src/text/aiOfferList.ts`:ssä). Sama lukee rivillä ja sivulla, koska Sonnet 5.5 voi tulla tilauksesta tai avaimesta.
- Saman tilauksen toinen malli: jos kiintiö loppuu, varamallikaan ei ehkä toimi.

Varamalleja on yksi. Ketjulle ei löytynyt syytä: kun kaksi palvelua on poissa, ihmisen kannattaa tietää siitä.

## Mitä koodissa tapahtuu nyt

- **Mallia ei voi käyttää alussa.** `startRun` (`internal/daemon/schedule_runs_linux.go`) kutsuu `checkScheduleModel`ia (`schedule_model_linux.go`). Se tarkistaa sivuston säännöt, Pi:n malliluettelon, Claude-kirjautumisen ja sen, käykö malli ajastettuihin ajoihin. Jos malli puuttuu, ajo epäonnistuu syyllä `model_unavailable` ennen kuin keskustelua on. Vain keskusteluihin käyvä malli keskeyttää lisäksi ajastuksen. Sivuston säännön pysäyttämä ajo kirjataan väliin jääneeksi. Koodin kommentti sanoo, ettei ajastus koskaan vaihda mallia itse.
- **Loppunutta kiintiötä ei tarkisteta alussa.** Keskustelu alkaa, ohje lähtee ja palvelu hylkää ensimmäisen pyynnön. Tapaus näyttää siis samalta kuin kesken loppunut ajo.
- **Malli lakkaa kesken.** `runOutcome` lukee keskustelusta virheen, ja ajo saa tilan `failed` ja syyn `turn_error`. `scheduleFailureFromProvider` (`schedule_attention_linux.go`) tunnistaa kiintiön, pyyntörajan ja evätyn pääsyn, Claudelta usein myös uusiutumisajan. Mitään ei yritetä uudelleen.
- Kolme epäonnistumista peräkkäin keskeyttää ajastuksen (`pauseAfterFailures`).
- **Selain:** `web/src/app/SchedulesPage.tsx` näyttää epäonnistumisen, sen syyn ja neuvon valita toinen malli (`web/src/text/schedules.ts`). `ScheduleModelSetting.tsx` tallentaa yhden mallin. Ajorivi näyttää mallin nimen vain, kun se poikkeaa ajastuksen nykyisestä.
- **CLI:** `schedule create` ja `update` tuntevat vain `--model`in (`internal/cli/schedule_linux.go`).

## Mikä on mahdollista

- **Alussa puuttuva malli:** keskustelua ei vielä ole, joten ajon voi aloittaa suoraan varamallilla.
- **Kiintiö loppu heti tai kesken:** alusta aloittaminen voisi lähettää saman viestin toiseen kertaan. Prototyyppi jatkaa samaa keskustelua: malli vaihdetaan ja agenttia pyydetään jatkamaan ja tarkistamaan ensin, mitä on jo tehty. Se pienentää kaksoislähetyksen riskiä mutta ei poista sitä, jos työkalun tulos jäi saamatta.
- Pi:llä on komento `set_model`, mutta Habitat käyttää sitä nyt vain tyhjässä keskustelussa (`first_choice_linux.go`). Vaihtoa kesken keskustelun ei kokeiltu tässä kierroksessa. Se on toteutuksen ensimmäinen kokeiltava asia.
- Vaihdon peruste olisi vain tunnistettu syy: puuttuva malli, loppunut kiintiö, pyyntöraja tai evätty pääsy. Tuntematon virhe epäonnistuu kuten nyt. Sivuston sääntö tarkistetaan myös varamallista.
- Ajolle pitää tallentaa molemmat mallit ja vaihdon syy; nyt sillä on yksi `model`. Suunta 2 tarvitsee lisäksi yhteisen arvon ajastusten tiedostoon. CLI tarvitsee oman valitsimen, jotta agentti voi asettaa varamallin pyynnöstä.

## Ylläpitäjän päätettävä

1. Mikä suunta?
2. Saako varamalli jatkaa ajoa, joka ehti jo alkaa? Suositus: kyllä, samassa keskustelussa. Varovaisempi vaihtoehto on vaihtaa vain, kun mitään ei ole vielä tehty.
3. Saako yhteinen varamalli maksaa käytön mukaan? Suositus: kyllä, kun valinta sanoo sen selvästi. Kulurajaa kierros ei ehdota.

## Videota varten

`window.varamalli` toimii, kun sivu on latautunut:

```js
varamalli.direction(2)     // 1 Ajastuksessa, 2 Yhteinen, 3 Ajosta; hetki säilyy
varamalli.moment(3)        // 1 Valinta, 2 Ajastus, 3 Aamulla; palauttaa hetken alkutilan
varamalli.open('kirj')     // ajastus: 'aamu', 'kirj' tai 'kuuk'; ilman arvoa lista (puhelin)
varamalli.choose()         // avaa suunnan oman mallivalinnan, tarkoitettu hetkeen 1
varamalli.run('aamu', 42)  // ajon keskustelu hetkessä 3: 43 alusta, 42 kesken, ('kirj', 20) kumpikaan ei toiminut
```

Suunta piirtyy seuraavassa ruudunpäivityksessä, joten odota yksi ruutu ennen seuraavaa kutsua. Osoite `?v=2&m=3&theme=dark` avaa suunnan, hetken ja teeman suoraan. Painikkeiden valitsimet: `[data-choose]`, `[data-save]`, `[data-once]` ja `[data-testid="model-openai-codex-gpt-6.1-luna"]`. Tila on `round.tsx`:n funktiossa `preset(direction, moment)`. Aja nyt ja Jatka valmistuvat 1,5 sekunnissa.

## Rajat

Sivupalkki, Alkuperä, toimintovalikko ja Muuta keskustelussa on jätetty pois. Malli- ja Varamalli-rivit korvaavat nykyisen Vaihda ajastuksen malli -painikkeen kaikissa suunnissa. Sisältö on keksittyä, eikä mikään tallennu.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-25-ajastusten-varamalli-1
node design-system/prototypes/check-round.mjs rounds/2026-12-25-ajastusten-varamalli-1 --out <kuvahakemisto>
```
