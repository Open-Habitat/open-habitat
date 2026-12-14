# Suoraan · mitä jatkossa on mukana?

Kaikissa suunnissa viimeinen vastaus tarjoaa valmiin jatkon. Aloitusviestin voi lukea, mutta yksi painallus riittää. **Jatka tässä** jättää keskustelun auki. Luonnosta voi muuttaa: sitä ei lähetetä vaihdossa. Vertaa samaa Kalliojärven sivua näppäimillä 1–3 tai nuolilla. R, ↻ ja Nollaa aloittavat valitun tilanteen alusta kentän ulkopuolella.

| Suunta | Mitä näet vaihdossa | Mitä jatko maksaa |
| --- | --- | --- |
| Alusta | Vanha keskustelu ja sivu pysyvät näkyvissä, kunnes jatko vastaa. Paneeli sulkeutuu. Uudessa luettelossa on vain uusi puhelinnäkymä. | **Aiempi aineisto** avaa vanhat tarjoukset tähän keskusteluun, mutta lukukohta katoaa. |
| Mukana | Uusi otsikko ja rivi tulevat heti. Seuranta on vielä vanhassa, kunnes uusi vastaa. Reittisivu, ohje ja mahdollinen muu avoin tarjous näkyvät jatkossa viitteinä. | Olennaiset pitää tunnistaa. Tässä esimerkissä agentti on valinnut kaksi ensimmäistä. Muut löytyvät aiemmasta aineistosta. |
| Jatkumo | Keskustelu vaihtuu avoimen paneelin rinnalla. Uusi katselmus ja kaikki aiemmat tarjoukset ovat samassa luettelossa alkuperän mukaan. | Yksikään vanha versio ei unohdu, mutta pitkässä ketjussa vanhat luonnokset kilpailevat uusien kanssa. |

**Suositus: Mukana.** Valitse kartasta 4 ja vieritä laavun kohdalle. Sama valinta ja lukukohta säilyvät, eikä kaikkia edellisen vaiheen vaihtoehtoja tarvitse nähdä päivittäin. Kokeile myös jättää `matkat.csv` auki. Puhelimessa paneeli peittää keskustelun kuten tuotteessa: sulje se ennen vaihtoa. Suljettu paneeli ei ole avoin valinta.

## Kokeile

- Avaa ennen ja jälkeen vaihdon kentän yläpuolelta työntekijät, prosessi ja sen tuloste, aineisto sekä kellonaika. **Klo 14.35** laukaisee yhden herätyksen, **Ajo päättyy** vie linkkitarkistuksen loppuun. Tuloste löytyy sen jälkeen päättyneistä. Nämä ovat simulaation ajan siirtoja, eivät agentin komentoja.
- **Ei käynnisty** palauttaa alkuperäiseen luonnoksineen. Yritä uudelleen. **Sidottu prosessi** odottaa tässä keskustelussa ajon loppua; voit jäädä tänne tai antaa vaihdon jatkua automaattisesti painamalla **Ajo päättyy**. **Herätys vaihdossa** laukaisee kellon käynnistyksen aikana. Käy arkistossa ja palaa takaisin: vain jatko sai herätyksen.
- `havainnot.txt` on käyttäjän lähettämä liite vanhassa viestissä. `reittiohje.md` ja `matkat.csv` ovat agentin tarjoamia jäädytettyjä tiedostoja, eivät työtilan tiedostojen pikakuvakkeita. Keskustelun tiedoista avattava `sivut/kalliojarvi.md` on työtilan lähde. Sekä tiedostotarjoukset että kaksi HTML-näkymää kuuluvat alkuperäiseen keskusteluun. Viite ei luo uutta tarjousta, laajenna jakoa tai liitä sisältöä aloitusviestiin. Historiaa, liitettä ja työtilaa ei kopioida. Uusi puhelinnäkymä on jatkon oma tarjous.

## Missä nykyinen tuote loppuu

- `internal/daemon/run_owners_linux.go` tuntee jo kelvollisten Taskfleet-ajojen vastuunoton (`agent run update --current`). Se ei siirrä käynnissä olevaa odotusprosessia. `internal/daemon/processes_linux.go`, `process-extension.mjs` ja `web/src/components/BackgroundStrip.tsx` yhdistävät tunnistetun `taskfleet run wait` -odotuksen työntekijään. Kaksi työntekijää, kaksi odotusta ja yksi erillinen seuranta näkyvät siksi kahtena työntekijänä ja yhtenä prosessina.
- `internal/daemon/archive_linux.go` tarkistaa tilan, peruu ajastettuja herätyksiä ja sulkee joutilaaksi jääneen Pi:n. `process-extension.mjs` voi lopettaa Pi:n hallitsemia prosesseja sammutuksessa. Tavallinen arkistointi ei toteuta tätä vaihtoa. `web/src/app/ViewHost.tsx` ja `ConversationAssets.tsx` kokoavat keskustelukohtaisen aineiston; viitteet yli keskustelurajan ja kaksisuuntainen jatkolinkki ovat ehdotuksia.
- Ehdotus: avaa jatko ensin ilman itsenäistä työvuoroa. Varmista samat ajot tunnisteittain ja valmistele uudet odotukset sekä riippumattoman tarkistustyön `retki-42` seuranta. Siirrä **ilmoitusvastuu**, ei PID:tä. Esimerkin `job watch` on kuvitteellinen erillisen työn tarkkailija. Sidottu `check-links` ei selviäisi Pi:n sammutuksesta, joten se valmistuu vanhassa. Kumpaakaan varsinaista työtä ei aloiteta uudelleen eikä tapeta.
- Vain yksi vastaanottaja saa käsitellä tuloksen tai kertaherätyksen. Esitys pitää kesken vaihdon saapuneen tapahtuman odottamassa ja toimittaa sen onnistuttua jatkoon, epäonnistuttua alkuperäiseen. Ennen vaihtoa jo käsitelty tapahtuma jää alkuperäiseen. Arkisto tulee näkyviin vasta vastuun varmistuttua. Tuote tarvitsisi katkoista palautuvan vastuunvaihdon, tapahtumien yksilöinnin ja vanhan herätystien sulkemisen ennen uuden avaamista; ajastin selaimessa ei todista näitä.

Prototyyppi käyttää tuotannon kehystä, kirjoituskenttää, taustapalkkia, prosessi-ikkunaa, herätystä, aineistoluetteloa ja paneelin säätimiä. Sisältö ja vastaukset ovat synteettisiä paikallisia malleja. Prosessien hallinta on vain katseltavissa. Tuotteen muu navigaatio, aito agentti, jako, tiedostojärjestelmä ja palvelinyhteydet eivät kuulu kokeeseen.

Rakennus: `node design-system/prototypes/build-round.mjs rounds/2026-12-14-vaihda-keskustelua-2`. Tarkistus: sama kierros `check-round.mjs`-komennolla sekä rakennetun `offline.html`:n kokeilu `sandbox="allow-scripts"` -kehyksessä.
