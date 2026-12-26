# Ajastettu ajo jatkaa siitä, mihin jäätiin, kierros 1

Issue: `schedule-continues-conversation`. Akseli: mikä pysyy samana aamusta
toiseen. Sisältö on keksitty: pyöräpajan aamukatsaus 14.–21.12., jossa yksi
asia ratkeaa itsestään (renkaat), yksi pysyy auki ja muuttuu (koulun tarjous)
ja yksi on uusi joka päivä.

| # | Suunta | Mikä pysyy | Milloin oikea | Mitä maksaa |
| --- | --- | --- | --- | --- |
| 1 | Jatkaa (suositus) | Avoin keskustelu | Samoista asioista puhutaan monta päivää, ja vastaukset halutaan näkyviin | Tarvitsee kaksi mekanismia: jatkamisen ja vaihdon. Ajo voi tulla keskusteluun, jossa on puhuttu muutakin. |
| 2 | Siirtyy | Avoimet asiat | Ajot ovat raskaita ja aamun raportti riittää | Eilinen keskustelu on aina linkin takana. Muistiinpanosta puuttuva asia unohtuu, ja riski toistuu joka aamu. |
| 3 | Pysyvä | Paikka | Avustaja on kuin työkaveri, jolla on oma huone | Muisti on tiivistelmien tiivistelmä. Henkilö ei näe, mitä puuttuu. Tarvitsee uuden paikan listaan, eikä ”käsitelty” ole enää sama kuin arkistoitu. |

Nyt-painike näyttää nykytilan: 4 keskustelua ja 9 kysymystä, vaikka avoimia
asioita on 3.

## Suositus

**Jatkaa.** Se on ainoa, jossa henkilö ei opettele uutta: auki tarkoittaa
kesken, arkistoitu tarkoittaa käsitelty. Neljän päivän jälkeen näkyy yksi
keskustelu, ja siinä ovat myös omat aiemmat vastaukset.

Suositukseen kuuluu kaksi kustannusta rajaavaa osaa:

1. **Siivous ajon alussa.** Edellisten ajojen työkalutulosteet jätetään pois
   mallin kontekstista. Raportit, kysymykset ja henkilön viestit jäävät.
2. **Vaihto uuteen**, kun konteksti on siivouksen jälkeen yli 100 000 tokenia
   tai yli puolet mallin ikkunasta. Vaihto on suunnan 2 mekanismi, joten
   suunta 2 on samalla ensimmäinen toteutusaskel.

Jos siivous ei onnistu Pin omin keinoin, tavallinen päivittäinen ajo ylittää
rajan joka aamu ja Jatkaa toimii käytännössä kuin Siirtyy. Prototyypin viikko
yhdessä keskustelussa edellyttää siis siivousta tai kevyitä ajoja.

## Mitä koodissa on jo ja mitä puuttuu

- **Ajon alku** (`internal/daemon/schedule_runs_linux.go`): `startRun` luo aina
  uuden keskustelun ja lähettää ohjeen `sendKind`illä. `previousRun` tuntee jo
  edellisen keskustelun. Kohdekeskustelun valinta puuttuu.
- **Ohitus**: jos edellinen ajo on kesken, `processDueSchedules` kirjaa
  `previous_running`. Tämä jää ennalleen. Henkilön oma vuoro samassa
  keskustelussa on uusi tapaus: ajo odottaa eikä jää väliin.
- **Odotus** (`scheduled_wake_linux.go`): `deliverWake` käynnistää pysähtyneen
  Pin, palauttaa `busy` vuoron, kysymyksen tai jonossa olevan viestin aikana ja
  yrittää myöhemmin kuluttamatta yrityksiä. `s.waking` pitää henkilön viestin
  odottamassa, kunnes ajon vuoro on alkanut. Sama reitti sopii ajolle.
- **Ajon päättyminen** (`runOutcomeWithFallback`) lukee koko haaran. Jatketussa
  keskustelussa se erehtyisi kahdesti: eilinen vastaus näyttäisi valmiilta
  ajolta, ja eilinen avoin kysymys tekisi uudesta ajosta kysyvän. Tulos pitää
  lukea ajon oman ensimmäisen viestin jälkeisestä osasta. **Tämä on työn
  virhealttein kohta.**
- **Vaihto** (`conversation_handoff_linux.go`, `handoff_questions_linux.go`):
  Jatkumo siirtää kysymykset samoilla avaimilla, workerit ja herätykset ja
  arkistoi lähteen vasta, kun aloitusviesti on tallessa. Puuttuu aloitus ilman
  henkilön painallusta.
- **Tiivistys** (`compaction_linux.go`): Pin oma `compact` vaatii elävän Pin ja
  voi kestää minuutteja. Sen aikana ajo ei ala (`s.compacting`).
- **Kontekstin koko** on historiassa jokaisen vastauksen `context_tokens`-
  kentässä (`history_linux.go`), joten sen voi lukea Pin ollessa pysähtynyt.
  Tiivistyksen tai kontekstin muokkauksen jälkeen koko on tuntematon seuraavaan
  vastaukseen asti (`web/src/app/contextUsage.ts`).
- **Siivous**: Pi tuntee istunnossa `context_edit`-merkinnän, ja sitä käytetään
  jo epäonnistuneen vastauksen poistamiseen kontekstista
  (`pi-device-test/turn-modes.test.mjs`). En ole kokeillut, voiko laajennus
  tehdä sen vanhoille työkalutulosteille. Se on ensimmäinen selvitettävä asia.
- **Luonnos** on selaimen `sessionStorage`ssa avaimella
  `nah:<henkilö>:draft:<keskustelu>`. Palvelin ei tiedä siitä. Siksi suunta 2
  ei voi jättää arkistointia tekemättä luonnoksen takia, vaan sivu tarjoaa
  luonnoksen siirtoa.

## Kustannus

Koot ovat Pin istuntohistoriasta mitattuja mediaaneja, pyöristettynä. Raskas
rivi perustuu kahden päivittäisen ajastuksen 29 ajoon, kevyt yhteen ajoon,
joten kevyt on vain suuntaa antava.

| | Alussa | Lopussa | Mallikutsuja | Kasvu | Siitä puhetta |
| --- | --- | --- | --- | --- | --- |
| Kevyt ajo | 34 000 | 62 000 | 25 | 27 000 | noin 1 500 |
| Raskas ajo | 40 000 | 215 000 | 75–135 | 175 000 | 3 000–8 000 |

Kasvu on lähes kokonaan työkalutulosteita. Puheen määrä on arvioitu merkeistä
(4 merkkiä tokenilta).

Laskelma olettaa tavalliset hintasuhteet: välimuistista luettu token 0,1,
välimuistiin kirjoitettu 1,25 ja tuotettu 5 kertaa tavallisen syötteen hinta.
Aamulla välimuisti on vanhentunut, joten mukana kulkeva token maksaa ensin 1,25
ja sitten 0,1 jokaisessa kutsussa: kevyessä ajossa 3,75 ja raskaassa 14,65.

- **Kymmenen kevyttä ajoa yhdessä**: konteksti kasvaa noin 300 000 tokeniin, ja
  ajot maksavat noin 2,8 kertaa sen, mitä erilliset ajot.
- **Kymmenen raskasta**: konteksti olisi noin 1,8 miljoonaa, joka ei mahdu.
- **Yksi mukana kulkeva raskas ajo** lähes kaksinkertaistaa seuraavan hinnan.
- **Siivottuna** viikko lisää noin 35 000 tokenia, ja raskas ajo maksaa noin
  viidenneksen enemmän kuin yksinään.

**Miksi 100 000.** Uusi keskustelu alkaa noin 35 000 tokenista. Rajalla mukana
kulkee siis noin 65 000, joka enintään kaksinkertaistaa kevyen ajon hinnan ja
lisää raskaaseen noin kolmanneksen. Pelkän hinnan perusteella vaihto
kannattaisi joka aamu, joten raja on se, mitä keskustelun jatkumisesta
maksetaan. Puolet ikkunasta suojaa pieniä malleja. Henkilöltä ei kysytä lukua.

## Kuka kirjoittaa mukaan otettavan

**Vanha agentti ajon lopussa, uusi varalla.** Ajon lopussa välimuisti on lämmin
ja asia tuoreessa muistissa, joten lyhyt muistiinpano on lähes ilmainen.
Habitat lisää siihen itse sen, mikä ei saa riippua muistista: avoimet
kysymykset ja henkilön muistiinpanon jälkeen kirjoittamat viestit.

Jos ajo epäonnistui tai mallin kiintiö loppui, muistiinpano puuttuu tai on
vanha. Silloin uusi agentti lukee vanhan keskustelun lopun
(`open-habitat agent history list`). Se ei tarvitse vanhaa mallia. Vanha
arkistoidaan vasta, kun uuden aloitusviesti on tallessa.

## Säännöt

Koskevat kaikkia suuntia, ellei toisin sanota.

**Mihin keskusteluun**
- Ajastuksen uusimpaan keskusteluun, jos se on auki. Vastaaminen tai muusta
  puhuminen ei muuta tätä, koska henkilö ei voisi muuten ennustaa, minne ajo
  tulee.
- Arkistoitu: uusi alkaa ilman vanhoja asioita. Arkistoitu ja palautettu on
  taas auki, joten siinä jatketaan, ellei uudempaa ole.
- Jaettu muiden kanssa: ajo aloittaa uuden yksityisen keskustelun. Muuten aamun
  posti näkyisi muille ilman, että henkilö on paikalla. Jatkumolla on jo sama
  raja (`handoffPersonal`).
- Suunta 2 ei arkistoi keskustelua, jossa agentti tai työprosessi on kesken.
- *Aja nyt* noudattaa samaa sääntöä, ja jos agentti on kesken, ajo odottaa.

**Kiire**
- Ajo ei keskeytä vuoroa. Se odottaa vuoron loppua, enintään seuraavaan
  ajankohtaan tai 24 tuntia. Sen jälkeen rivi on *Jäi väliin*.
- Luonnos säilyy. Ajon aikana lähetetty viesti menee perille raportin jälkeen
  eikä ohjaa ajoa, jonka alkua henkilö ei ehkä huomannut.

**Avoimet kysymykset**
- Ajo saa avointen kysymysten avaimet. Sama asia: kysymys jää. Tieto muuttui:
  vanha suljetaan ja uusi avataan samassa vuorossa. Asia ratkesi: kysymys
  perutaan. *Vain jos…* -ajastus ei siirrä keskustelua Hiljaisiin, jos siinä on
  kysymys auki.

**Aiempi lupa**
- Ajon aloituslohko (`internal/scheduleblock`) sanoo englanniksi: "Earlier
  approvals in this conversation covered what was proposed then. They do not
  cover this run. Ask again before you send, buy, publish or delete." Tavallinen
  aamu näyttää tämän: eilinen lupa koski 46 pyörää, ja 49 pyörästä kysytään
  uudestaan. Tämä on ohje eikä tekninen esto, kuten muutkin agentin ohjeet.

**Malli**
- Ajo käyttää ajastuksen mallia tai sen varamallia. Sen jälkeen keskustelu
  palaa malliin, jonka henkilö valitsi. Välimuisti on aamulla vanhentunut, joten
  mallin vaihto ei silloin maksa lisää.

**Epäonnistunut ajo**
- Virhe näkyy keskustelussa ajon kohdalla, ja seuraava ajo jatkaa samassa.
  Suunnassa 2 epäonnistunut uusi ei arkistoi vanhaa.
- Ajastuksen sivu ryhmittelee ajot keskusteluittain. Rivi avaa keskustelun
  kyseisen aamun kohdalta, joten ajo tallentaa ensimmäisen viestinsä avaimen.

**Asettaminen**
- Pyytämällä, kuten muutkin ajastuksen asiat, ja ajastuksen sivun rivistä
  *Keskustelu*.
- Habitat ehdottaa sitä kerran, kun samasta ajastuksesta on vähintään kolme
  avointa keskustelua, joita ei ole luettu. *Pidä erillisinä* lopettaa
  ehdotukset siltä ajastukselta. Hyväksyminen ei koske vanhoihin.
- Uuden ajastuksen oletus on yhä uusi keskustelu. En löytänyt syytä muuttaa
  sitä: erillinen ajo on halvempi, eikä sen aihe jatku.

## Toteutus pienin askelin (suositukselle)

1. Kokeile, voiko `context_edit` jättää vanhat työkalutulosteet pois. Tulos
   ratkaisee, kuinka monta aamua keskusteluun mahtuu.
2. Rajaa ajon tuloksen luku ajon omaan osaan ja tallenna viestin avain.
3. Ajastukselle kenttä: uusi tai jatkaa, komento ja sivun rivi.
4. Ajo avoimeen keskusteluun herätyksen odotusreittiä pitkin; mallin palautus.
5. Aloituslohkoon avoimet kysymykset ja lupaa koskeva virke.
6. Ajojen ryhmittely ja linkki kohtaan; aiemmat aamut yhdeksi riviksi.
7. Muistiinpano ajon lopussa ja vaihto Jatkumon mekanismilla.
8. Siivous, raja ja lopuksi ehdotus.

Askel 7 tulee ennen käyttöönottoa, koska ilman sitä keskustelu kasvaa rajatta.

## Mitä ylläpitäjä päättää

1. Suunta.
2. Saako Habitat tehdä Jatkumon itse, kun ajastus on asetettu jatkamaan?
   `internal/daemon/handoff-context.md` sanoo nyt, että vain henkilö voi
   aloittaa sen. Suosittelen kyllä, vain ajon alussa ja vain ajastuksen omassa
   keskustelussa.
3. Saako vanhat työkalutulosteet jättää pois agentin muistista? Suosittelen
   kyllä. Ne pysyvät luettavissa, ja agentti voi hakea ne uudelleen.
4. Ehdottaako Habitat jatkamista itse? Suosittelen kyllä, kerran.

## Kierroksen avaaminen ja video

Osoite: `?v=1|2|3&at=<hetki>`, lisäksi `&theme=light|dark` ja `&now=1` (nykytila).
Sivulla sama kutsulla, joka toimii myös kehyksessä:

    window.roundShow({ v: 2, at: "vaihto-vanha", theme: "dark" })
    window.roundShow({ now: true })

Suunnan vaihto piirtyy seuraavassa kuvaruudussa; saman suunnan hetki heti.

| Hetki | `at` |
| --- | --- |
| Paluu neljän päivän jälkeen (avautuu ensin) | `paluu` |
| Tavallinen aamu | `aamu` |
| Vaihto, uusi ja vanha puoli | `vaihto`, `vaihto-vanha` |
| Asettaminen: sivu, pyytämällä, ehdotus | `asetus`, `asetus-pyynto`, `asetus-ehdotus` |
| Viesti kesken: ennen, ajo alkaa, valmis | `kirjoitus`, `kirjoitus-ajo`, `kirjoitus-valmis` |
| Puhelin: keskustelu ja lista | `puhelin`, `puhelin-lista` |

Tilat ovat `data.ts`:n `world(suunta, hetki)`-funktiossa. `.sj-`-alkuiset osat
ovat kierroksen omia, muut tuotannon komponentteja. Ajastuksen sivu on koottu
tuotannon tyyleistä, koska sen osat eivät ole erikseen tuotavissa.

    node design-system/prototypes/build-round.mjs rounds/2026-12-26-ajastus-jatkaa-1
    node design-system/prototypes/check-round.mjs rounds/2026-12-26-ajastus-jatkaa-1 --out <hakemisto>
    node design-system/prototypes/rounds/2026-12-26-ajastus-jatkaa-1/check-view.mjs <offline.html> <hakemisto> press
