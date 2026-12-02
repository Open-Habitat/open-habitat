# Design instructions quality

## Faktantarkistus 1.12.

Tarkistus tehtiin `/fact-check-instructions`-ohjeen mukaan lähtörevisiosta
`be249b909461e58d2f94c94be91f71dd5971afda`. Kohteena olivat pyydetyt kahdeksan
Markdown-ohjetta ja yhdeksän HTML-ohjekorttia. Korjaukset koskevat faktoja,
eivät ohjeiden rakennetta tai designin uudelleensuunnittelua. Lisäksi
`TESTING.md`:n yksi evidenssikappale sovitettiin samaan tallennussääntöön,
jotta design-ohjeiden viittaama testausohje ei neuvoisi vastakkaista.

**Tuomioiden merkitys:** oikein = nimetty lähde tukee väitettä; korjattu =
vanhentunut tai ristiriitainen väite muutettu; rajattu = esimerkki erotettu
nykyisestä toteutuksesta; ei todennettu = lähteistä ei saada kyseistä näyttöä.
Designpäätös on tavoite, ei koodin olemassaolosta johdettu fakta. Taulukon
lähdekoodihavainnot eivät ole tuotannon käyttökokeita.

| Tiedosto | Väite | Tarkistettu lähde | Tuomio | Muutos |
| --- | --- | --- | --- | --- |
| `design-system/AGENTS.md`, `design-system/design.md` | Käyttöliittymä on vain suomeksi. | `web/src/i18n/languages.ts`, `web/src/text/`, `web/AGENTS.md` | Korjattu | Suomi ja englanti; englannin US/UK-valinnat säilyvät web-ohjeessa. |
| `design-system/design.md`, `design-system/process.md` | Tuettuja teemoja on kaksi. | `design-system/tokens/colors.css`, `web/src/theme.ts` | Korjattu | Päivä, Yö ja korkea kontrasti. |
| `design-system/AGENTS.md` | Järjestelmäteema huomioi väri- ja kontrastitoiveen; teema on laitekohtainen. | `web/src/theme.ts` | Oikein | Ei muutosta. |
| `design-system/AGENTS.md` | `styles.css` tuo tokenit; sovellus ja Storybook tuovat saman tiedoston. | `design-system/styles.css`, `web/src/main.tsx`, `web/.storybook/preview.ts` | Oikein | Ei muutosta. |
| `design-system/AGENTS.md`, `design-system/design.md`, `web/AGENTS.md` | Tuotantokomponentit ja storyt ovat `web/src/components/`-hakemistossa. | Hakemisto, `ConversationStates.stories.tsx`, `WarningBanner.stories.tsx`, `ServerSection.stories.tsx` | Oikein | Ei rinnakkaista komponenttikopiota ohjeisiin. |
| `design-system/design.md` | Painikkeiden primitiivit, page/row/inline-roolit, koot ja puhelinmuutokset. | `ControlElements.tsx`, `Controls.module.css`, `tokens/spacing.css` | Oikein | Nimet ja mittataulukko säilyivät. |
| `design-system/design.md` | Fokus 2 px + 1 px, tila 3 px, väli 6 px ja sisäänpäin piirretty segmenttifokus. | `tokens/spacing.css`, `Controls.module.css` | Oikein | Ei muutosta. |
| `design-system/design.md` | Odottava on ontto rengas, taustatyötä odottava liikkumaton rengas, työskentelevä sykkivä piste. | `HabitatMark.tsx`, `HabitatMark.css`, `markState.ts`, `agentPresentation.ts` | Korjattu | Nykyinen ovellinen merkki, huomion erillinen yhdistäminen ja taustatyön hidas liike. |
| `design-system/design.md` | Taustaprosessi liikuttaa ovea muuttamatta merkin muuta tilaa. | `HabitatMark.css`, `markState.ts` (`markDrifts`) | Oikein | Ei muutosta. |
| `design-system/design.md` | Varoituksella on palvelimen yritystä näyttävä sävy, mutta se tulee vasta kun palvelin ei korjaa itse. | `WarningBanner.tsx`, `WarningBanner.css`, `WarningBanner.stories.tsx` | Korjattu | Poistettu sisäinen ristiriita; yritys näkyy hiljaisena rivinä. |
| `design-system/design.md` | Työtilan poisto on estetty kunnes palautettava poisto toteutetaan. | `WorkspaceActions.tsx`, `app/WorkspaceDeletion.tsx`, `app/workspaceTrash.ts`, `app/PersonalStorage.tsx` | Korjattu | Poistotarkistus ja vahvistus sekä roskakorista palauttaminen ovat olemassa. |
| `design-system/design.md` | `ArchiveControls`, `ServerSection` ja `InstructionsEditor` ovat yhteisiä komponentteja; arkiston esimerkit ovat nimetyssä storyssa. | Samannimiset tuotantomoduulit ja `ConversationStates.stories.tsx` | Oikein | Ei muutosta. |
| `design-system/design.md` | Pitkän tulosteen raja on kymmenen riviä; rivitys ei ole oletus; kontekstihuomion rajat ovat 70/90 %. | `OutputBox.tsx`, `ContextRing.tsx` | Oikein | Ei muutosta. |
| `design-system/design.md` | Liitteen merkki näyttää edistymisen ja tallessa-tilan. | `AttachmentChips.tsx`, `AttachmentChips.stories.tsx`, `AttachmentChips.test.tsx` | Oikein | Ei muutosta; testilähteiden lukeminen ei ole niiden ajotulos. |
| `design-system/design.md` | Käyttöönottoreitti on aina GitHub → Repot → OpenAI. | `OnboardingFrame.tsx`, `app/GitHubOnboarding.tsx`, `app/onboardingConfig.ts` | Korjattu | Reitti riippuu palvelimen valinnoista, integraatioista ja tekoälypalvelusta; OpenAI-kirjautumisen kuvaus rajattu siihen kirjautumiseen. |
| `design-system/design.md` | Ohjeet agentille on kokeellinen `agent-instructions`-vaihe. | `app/GitHubOnboarding.tsx` (`instructionsStep = !skipChooser`), `app/AgentInstructionsOnboarding.tsx` | Korjattu | Kuvattu ensikäyttöönoton viimeiseksi vaiheeksi ilman poistunutta kokeellisuusrajausta. |
| `design-system/design.md` | Nimetyt vedokset, tokenihakemisto ja prosessiohje löytyvät linkeistä. | Tiedostopuu ja Markdown-linkkien tarkistus | Oikein | Historiallisia kierrosnimiä ei muutettu nykyisiksi tiedostolinkeiksi. |
| `design-system/process.md` | `design-package`-skill kokoaa paketin ja omistaa pysyvät ohjeet. | Repositorion skill-hakemistot ja tämän istunnon asennetut skillit | Korjattu | Skill ei ole käytettävissä; kokoajan vastuu kuvataan ilman olematonta komentoa. |
| `design-system/process.md` | Inventaario, tallennin ja mittausvertailu ovat olemassa. | `web/lab/inventory.json`, `capture-inventory.mjs`, `measure-fidelity.mjs` | Oikein | Säilytetty rajaus kartoittamattomista tiloista aukkoina. |
| `design-system/process.md` | Mittaus kirjoittaa Markdownin, JSONin ja AVIF-parit. | `web/lab/measure-fidelity.mjs` | Oikein | Esimerkin tulospaikaksi hyväksytty, ignoroitu `.cache/lab/<kierros>/pairs`, ei commitoitava issuehakemisto. |
| `design-system/process.md` | Kaikkien kolmen teeman inventaario on jo kattava. | `web/lab/inventory.json` (`presentations`) | Ei tällainen näyttö | Nykyinen matriisi kattaa light/dark × desktop/phone, ei contrastia. Ohjeen kattavuusvaroitus säilyy; inventaariota ei laajennettu tässä työssä. |
| `design-system/prototypes/AGENTS.md` | Rakennusliput, kirjaston osat, `app`, `composer`, `account`, `density`, `quiet`, `strip`, `R.startOpen`. | `prototypes/build.mjs`, `lib/`, `lib/live.js` | Oikein | Ei muutosta rakennusrajapintaan. |
| `design-system/prototypes/AGENTS.md` | Valitsin perustuu `/prototype`-taidon `PICKER.md`:hen. | Asennettu `PICKER.md`, `lib/picker.js`, `lib/picker.css`, `build.mjs`, `picker-check.mjs` | Oikein | Ei muutosta. |
| `design-system/prototypes/AGENTS.md` | Teema välittyy fragmentilla ja mediakyselyllä. | `lib/stage.js`, `lib/view-theme.js`, `web/src/components/ViewPanel.tsx` | Oikein | Light/dark-välitys säilyy; tämä ei väitä contrast-fragmenttia tuetuksi. |
| `design-system/prototypes/AGENTS.md` | Merkkipeti ja highlight.js:n uudelleenrakennus ovat nimetyissä poluissa. | `merkki/build.mjs`, `merkki/peti.js`, `vendor-hljs.mjs`, `web/src/components/SyntaxCode.tsx` | Oikein | Ei rakennettu uudelleen eikä ladattu fontteja. |
| `design-system/prototypes/AGENTS.md` | `check.mjs` tarkistaa suunnat, teemat, puhelimen ja annetut klikkaukset; yksittäinen node-kutsu ei kysy lupia. | `prototypes/check.mjs` | Osin korjattu | Tarkistuksen kuvaus säilyi; lupaus harnessin luvista korvattu todellisella tiedolla tuloshakemiston tyhjentämisestä. Klikkaukset tehdään vain valitussa suunnassa ensimmäisessä tilassa. |
| `design-system/prototypes/AGENTS.md` | `--ah-sunken` ja `--ah-hover` odottavat siirtoa yhteisiin tokeneihin. | `lib/language.css`, `tokens/colors.css` | Korjattu | Yhteiset tokenit ovat jo olemassa; kirjaston arvot ovat paikallisia ohituksia. Ohituksia ei poistettu sivuvaikutuksena. |
| `design-system/prototypes/AGENTS.md` | Poistettu kierros voidaan löytää `from-history.sh`:llä. | `scripts/from-history.sh` | Oikein | Hakemistopolku on sallittu; se listaa usean tiedoston palautuskomennot. |
| `design-system/drafts/AGENTS.md` | Nimetyt vedokset ja `support.js` ovat olemassa, agentin vuoro rakennetaan prototyyppikirjastosta. | `drafts/`, `prototypes/agentin-vuoro/round.mjs`, `prototypes/build.mjs` | Oikein | Ei muutosta. |
| `design-system/drafts/AGENTS.md` | Vedoksissa on ulkoisia esikatseluriippuvuuksia; vertailu käyttää erillistä kontekstia ja paketoituja fontteja. | Vedosten script/link-viitteet, `web/lab/measure-fidelity.mjs` | Oikein | Ei muutosta. Vedosten ehdollisia tiloja ei nostettu tuotantolupauksiksi. |
| `design-system/fonts/AGENTS.md` | Fonttiperheet, painovälit, Latin/Latin-ext-tiedostot ja paikalliset URL:t. | `tokens/typography.css`, `fonts/` | Oikein | Ei muutosta. |
| `design-system/fonts/AGENTS.md` | OFL 1.1 -tekstit ja Habitat Composerin generaattori ovat mukana; generaattori vaatii FontTools 4.60.1:n. | Molemmat paketoidut OFL-tekstit, `build-composer-font.py` | Oikein | Ei muutosta. Derivaatan uudelleenrakennusta ei ajettu. |
| `design-system/fonts/AGENTS.md` | Fontit haettiin 24.9. tietyistä URL-revisioista. | Nykyiset tiedostot ja ohje | Ei todennettu | Ohje ei yksilöi tarkkoja toimitus-URL:eja; historiallista hakupäivää ei väitetä tämän tarkistuksen todistamaksi. |
| `guidelines/colors-light.html` | Vaalean teeman harmaansiniset hex-arvot. | `tokens/colors.css` | Korjattu | Näytteet ja tunnisteet käyttävät `--ah-*`-tokeneita. |
| `guidelines/colors-dark.html` | Tumman teeman vanhat pinnat ja tekstivärit. | `tokens/colors.css`, selaimen laskettu tyyli | Korjattu | Tokenit; lisäksi tumman näytealueen teksti saa saman teeman ink-arvon eikä peri vaalean bodyn tekstiä. |
| `guidelines/colors-accent.html` | Vanha sinivihreä korostus ja tumman teeman vanha hex. | `tokens/colors.css` | Korjattu | Korostusperheen tokenit ja `--ah-on-accent`. |
| `guidelines/colors-state.html` | Onnistumisen vanha vihreä ja vaalea pinta; punainen vain virheelle. | `tokens/colors.css`, `Controls.module.css`, `design.md`:n vaaralliset painikkeet | Korjattu | Näytteet tokeniviitteiksi; punainen kattaa myös vaaralliset toiminnot kuten tuotannon danger-painikkeissa. |
| `guidelines/motion.html` | Syke 2,4 s, laajennus 900 ms, ilmestyminen 380 ms vasemmalta. | `tokens/motion.css` | Korjattu | Tokeninimet; nykyiset arvot ovat 1,6 s / 180 ms / 180 ms ja ilmestyminen 4 px ylhäältä. Liikkeen vähentämissääntö säilyi. |
| `guidelines/spacing.html` | Välit 9/12/14/18/24 ja kulmat 5/8/10/12. | `tokens/spacing.css` | Oikein | Ei muutosta. |
| `guidelines/type-ui.html` | Otsikkokoko 15 px. | `tokens/typography.css` | Korjattu | `--ah-size-title` (15,5 px), sekä näytteeseen että tunnisteeseen. Muut näytteen arvot täsmäävät. |
| `guidelines/type-mono.html` | Monospace-perhe ja koodikoko 12,5 px. | `tokens/typography.css` | Oikein | Komento ja tiedostonimi ovat esimerkkisisältöä, eivät olemassaololupauksia. |
| `guidelines/states.html` | Kortin ympyrät näyttävät tuotannon nykyiset merkit. | `HabitatMark.css`, `markState.ts` | Rajattu | Otsikko ja johdanto kertovat kortin esittävän merkityksiä pelkistetyin merkein; nykyisen esityksen lähde on nimetty. Ei rakennettu toista merkkikomponenttia HTML-korttiin. |
| `web/AGENTS.md` | Fokusoidun ajon `--writers-paused` ja `--untracked`. | `scripts/test-focused.sh`, `scripts/browser-focused.py`, komentojen valitsimet | Korjattu | Poistettu olemattomat valitsimet. |
| `web/AGENTS.md` | Labin, Storybookin, snapshotin ja fixture-preview'n polut ja komennot. | `web/package.json`, `web/lab/session.mjs`, `web/lab/shoot.mjs`, `web/.storybook/preview.ts`, `scripts/lab.sh` | Oikein | Ei väitettä näiden koko käyttöpolkujen ajamisesta tässä tarkistuksessa. |
| `web/AGENTS.md` | Prune poistaa yksittäisen issuen capture-skriptin. | `scripts/prune-closed.py` (`one_off_lab_scripts`) | Täsmennetty | Tunnistus perustuu lähteessä oleviin issuepolkuihin ja niiden hakemistojen puuttumiseen. |
| Design- ja prototyyppiohjeet, `web/AGENTS.md`, `TESTING.md` | Kuvaparit ja kaapattu HTML talletetaan issuehakemistoon. | Tämän työn evidenssirajaus, snapshotin ja mittausskriptin tulospolut | Korjattu | Yhtenäistetty: kuvat ja snapshotit versionhallinnan ulkopuolelle, sijainti issueen. Julkisten sivujen erikseen katselmoituja kuvia koskevaa poikkeusta ei muutettu. |
| `website/AGENTS.md` | Astro/Starlight, renderöintikierros, virtuaalimoduuli, englanninkielinen juuri ja assettien synkronointi. | `website/package.json`, `astro.config.mjs`, `landing.mjs`, `src/pages/index.astro`, `scripts/sync-landing-assets.mjs` | Oikein | Ei muutosta. |
| `website/AGENTS.md` | Viisi demoa, sandbox, laiska iframe, yhden demon toisto ja viestien lähettäjätarkistus. | Kierroksen `screens.mjs`, `client.js` | Oikein lähdekoodista | Ei sivuston uudelleenjulkaisua tai koko demotestin ajoa. |
| `website/AGENTS.md` | Kuusi muuta kuin CC0-logoa ja lähteiden luettelo. | Kierroksen `logos/index.json`, `page.mjs` | Oikein paikallisen luettelon mukaan | Kuusi: gimp, git, inkscape, pandoc, r, rust. Ei uusi ulkoinen lisenssiauditointi. |
| `website/AGENTS.md` | Jaon metatiedot, OG-generaattori ja tuotteen dokumenttien renderöinti paikallaan. | `src/share.ts`, `src/routeData.ts`, `scripts/og-image.mjs`, `docs.mjs` | Oikein | Ei muutosta. |
| `website/AGENTS.md` | Teemat eivät vielä ole design systemissä; brand.css on muuttumaton kopio. | `tokens/colors.css`, `website/src/styles/brand.css`, `astro.config.mjs` | Korjattu | Kolme teemaa ovat jo tokeneissa; verkkosivun tiedosto yhä ohittaa arvoja ja sisältää merkin tyylejä. |
| `website/AGENTS.md` | Teemavalinta jaetaan dokumentaation kanssa; kontrasti vain dokumentaation Autossa. | `src/pages/index.astro`, kierroksen `client.js`, `contrast.mjs` | Oikein | Ei muutosta. |
| `website/AGENTS.md` | `indexable=false`, julkaisu vain main-commitin dispatchilla. | `website/launch.mjs`, `.github/workflows/pages.yml` | Oikein | Ei julkaisua. |
| Viereiset `CLAUDE.md`:t | Ne ovat ohjeiden osoittimia. | Viisi symlinkkiä: design-system, drafts, fonts, prototypes, website | Oikein | Osoittavat edelleen `AGENTS.md`:hen. `web/CLAUDE.md`:tä ei ole, eikä sitä luotu. |

### Tarkistukset

- Kaikkien 17 kohdetiedoston Markdown-linkkien ja `var(--ah-…)`-käyttöjen
  paikallinen tarkistus: ei puuttuvia linkkejä tai tuntemattomia tokenikäyttöjä.
- `timeout 60s python3 scripts/validate-project-view.py`: hyväksytty.
- `git diff --check`: hyväksytty.
- `timeout 60s issuectl doctor --json`: hyväksytty hyväksymiskriteerin
  päivityksen jälkeen; ei skeemavirheitä eikä varoituksia.
- Erillinen Playwright-tarkistus yhdeksälle ohjekortille 700 ja 390 pikselin
  leveydellä, yksi selain ja sivu kerrallaan, vähennetty liike: **18/18**.
  Ei konsoli-/sivuvirheitä, epäonnistuneita pyyntöjä, vaakaylivuotoa,
  puuttuvaa Instrument Sansia tai läpinäkyviä värinäytteitä. Vaalean ja
  tumman värikortin kuvat katsottiin; tummaan korttiin korjattiin havaittu
  vaaleasta bodysta periytyvä tekstiväri ja tarkistus ajettiin uudelleen.
- Ajossa käytettiin `umask 077`:ää, scratch-leasen jaettua lukkoa sekä
  120 sekunnin timeoutia. Tarkistuksen JSON ja kuvat ovat
  `/var/tmp/agent-keep/design-instructions-quality/`-hakemistossa.
  Nämä ovat staattisten ohjekorttien renderöintejä, eivät labin tai
  tuotantopalvelimen käyttökokeita. Kuvia, kaapattua HTML:ää tai
  kertakäyttöistä tarkistusskriptiä ei commitoitu.

### Review ja rajat

Valittu review-taso on lähdekoodiin sidottu oma diff-katselmointi sekä
linkki-, tokeni-, dokumentti- ja renderöintitarkistukset. Muutos koskee vain
ohjeita ja niiden staattisia näytteitä: ei sessioita, sopimuksia, daemonin
tilaa, auktoriteettirajaa eikä tuotannon komponentteja. Siksi riippumaton
`/llm-review` ja `/assess-findings` eivät ole tässä muutoksessa tarpeen.

Koko selainpakettia, clean gatea, Storybook-buildia, design-paketin koontia,
labin vastaavuusmittausta tai sivuston julkaisua ei ajettu. Ne eivät ole tämän
dokumenttimuutoksen hyväksymistarkistuksia. Historiallisten katselmointien
päivämääriä ja ihmisen hyväksyntöjä ei voida vahvistaa nykykoodista; niitä ei
kirjoitettu uusiksi. Tilainventaarion nykyinen kontrastiaukko, prototyyppien
paikalliset väriylikirjoitukset ja vanhojen vedosten suhde uusiin merkkeihin
ovat näkyvissä tässä raportissa, eivät väitetysti korjattuja toteutuksia.

### Decisions for later review

- **Värikorttien arvot:** korvattiin vanhat hex-tekstit tokeninimillä eikä
  uusilla kovilla arvoilla. Vaihtoehto oli päivittää numerot vain kerran;
  tokenit toteuttavat jo voimassa olevan yhden lähteen säännön ja estävät
  saman virheen palaamisen. Korttien rakenne säilyi.
- **Tilakortti:** säilytettiin pelkistetty semanttinen näyte ja nimettiin
  tuotannon oikea merkkikomponentti. Vaihtoehto olisi kopioida SVG ja
  animaatiot korttiin; se loisi uuden vanhenevan esitystoteutuksen.
- **Paketin kokoaminen:** poistettiin riippuvuus tässä ympäristössä
  puuttuvasta `design-package`-skillistä, ei itse paketin tarkoitusta tai
  sisältöä. Skillin rakentaminen uudelleen ei kuulu faktakorjaukseen.
- **Evidenssin ristiriita:** noudatettiin tämän työn sääntöä pitää
  ruutukaappaukset ja snapshotit gitin ulkopuolella ja korjattiin myös
  `TESTING.md`:n vastakkainen lause. Kuvien formaattimuunnin ja mittausskripti
  jäivät ennalleen.
- **Design vs. toteutus:** komponenttien olemassaolo ja tekniset nimet
  tarkistettiin, mutta visuaalisia päätöksiä ei kumottu sillä perusteella,
  että vanha vedos tai jokin tuotantonäkymä poikkeaa niistä. Seuraava
  rethink-kierros saa päättää vanhojen esimerkkien roolista.

Näissä valinnoissa käytettiin tehtävän sallimaa omaa harkintaa; vanhemmalta
ajolta ei tarvittu päätöstä. Uusia issueita ei avattu eikä aikataulutusta
muutettu.

## Uudelleenkirjoitus, erä 1

Kohde: `design-system/design.md` (`/rethink-instructions`). Kieli säilyi
suomena. Sivu on lähes kokonaan tietoa (sovittuja ratkaisuja), ei
menettelyä, joten se ei lyhentynyt paljon: tavoite oli, että lukija löytää
säännön ja sen syyn.

| | Rivejä | Sanoja | Merkkejä |
| --- | --- | --- | --- |
| Ennen | 476 | 3655 | 31740 |
| Jälkeen | 530 | 3623 | 30847 |

Rivimäärä kasvoi, koska Keskustelu-osion pitkät (jopa 700 merkin) rivit
rivitettiin ja osio sai väliotsikot; teksti lyheni.

**Poistettu**

- Päiväykset ja "(Jari D.M.YYYY)" -merkinnät, kierrosten polut ja suuntien
  nimet (noin 45 kohtaa). Repositorion ohjesääntö sijoittaa ne
  commit-viestiin; tämän erän commit-viesti luettelee ne säännöittäin.
  Neljästätoista nimetystä kierroksesta yksitoista oli jo poistettu puusta.
  Tilalle tuli yksi lause sivun alkuun: ratkaisut on sovittu Jarin kanssa,
  muutos on hänen päätöksensä, päivä ja kierros löytyvät Git-historiasta.
- Luonnostunnisteet "A4.1 Keskustelu" ja "B1" sekä suuntien nimet
  ("Rooli ratkaisee", "Merkki täyttyy" jne.): ne nimesivät kierroksen
  vaihtoehdon, eivät sääntöä.
- Erillinen "Toteutuksen lähteet" -osio; sen neljä viitettä ovat nyt sivun
  alun lähdekappaleessa.

**Yhdistetty** (sama asia oli kahdessa paikassa)

- Reunaraita: varoituksen "sivureunan korostusraitaa ei käytetä" sulautui
  yleissääntöön.
- Kuvake ennen sanaa: kaksi eri päivän kappaletta yhdeksi.
- Vedosten ehdolliset tilat (sivun alku ja Keskustelun loppu).
- "PI · malli" avausnappina, yksirivinen ajattelu, yli kymmenen rivin
  tuloste ja oma ikkuna, valmiin säikeen yhteenvetorivi, puhelimen
  tilamerkki: kukin oli kahdesti Keskustelu-osiossa.
- "Otsikko ja malli ovat jo yläpalkissa" perustelee nyt yhdessä kappaleessa
  kaikki kolme asiaa, joita keskustelu ei siksi toista.

**Järjestetty uudelleen**

- Agentin tilat ovat luettelona tila kerrallaan (aiemmin yksi kappale).
- Keskustelu jaettu väliotsikoihin: Yläpalkki, Puhelimen yläpalkki, Agentin
  vuoro, Työkalut ja tulostelaatikko, Sisällön rajat, Agentin taustatyö,
  Tilannekatsaus, Kirjoituskenttä, Pi:n kysymykset. Sovelluskehys ja Tilat
  samoin.

**Lisätty** (ei uusia sääntöjä)

- Lukuohje sivun alkuun: mitä sivu on ja miten toimitaan, kun se ei sano
  jotain.
- Reunaraidan kohdalle selvityksen (`study.md`) havainto: raita syntyy, kun
  tarvitaan korostettu laatikko, ja sitä on vanhassa koodissa ja
  kierroksissa, jotka eivät ole malleja.
- Viite testiin `web/tests/control-spacing.ts`, joka mittaa painikkeiden
  välit ja poiston etäisyyden. Reunaraidan testiä ei ole vielä, joten sääntö
  on yhä kokonaan proosana.

**Tarkistus:** vanhan ja uuden tiedoston koodinimet, lainatut
käyttöliittymätekstit ja luvut verrattiin koneellisesti; uudesta puuttuvat
vain päiväykset ja kierrospolut. Faktantarkistuksen 1.12. korjaamat väitteet
ovat ennallaan. `validate-project-view.py`, `git diff --check` ja
Markdown-linkkien tarkistus menivät läpi. Review: oma diff-luku; muutos on
yksi ohjetiedosto, joten riippumatonta `/llm-review`tä ei ajettu.

### Decisions for later review (erä 1)

- **Kierrosviitteet pois myös kolmelta vielä olemassa olevalta
  kierrokselta.** Vaihtoehto oli jättää ne linkeiksi. Kierrokset poistuvat
  karsinnassa, ja vedokset ovat sivun viite.
- **Kaksi perustelua on omaa päättelyäni,** ei Jarin kirjattua sanaa:
  rooli ratkaisee koon, "jolloin sama toiminto on samankokoinen
  kaikkialla", ja varoitusta ei voi sulkea, "koska se kuvaa tilaa eikä
  tapahtumaa". Jos ne ovat vääriä, lauseet voi poistaa sääntöä muuttamatta.
- **"Kun sivu ei sano jotain" -lause** tiivistää sivun omat periaatteet
  (hiljainen oletus, tila sellaisena kuin host sen tietää); se on
  lukuohje, ei uusi sääntö.
- **Kokeilu-merkinnät säilyivät** (taustatyö merkissä, ajastettu herätys),
  koska en voinut tästä erästä varmistaa, ovatko ne jo vakioita.

## Uudelleenkirjoitus, erä 5

Kohde: `website/AGENTS.md` (`/rethink-instructions`). Kieli säilyi
englantina. Tiedostossa ei ollut portteja eikä kieltolistoja purettavaksi:
se on lähes kokonaan tietoa. Vika oli järjestyksessä. Sivuston kuusi
lupausta olivat rivillä 119, pitkän toteutuskuvauksen takana, ja
etusivun kuvaus oli yksi 75 rivin jakso ilman väliotsikoita.

| | Rivejä | Sanoja | Merkkejä |
| --- | --- | --- | --- |
| Ennen | 158 | 1499 | 9470 |
| Jälkeen | 190 | 1654 | 10224 |

Tiedosto piteni: väliotsikot ja demojen luettelo tuovat rivejä, ja
säännöt saivat syynsä. Lyhentäminen olisi vaatinut tarkistettujen
faktojen poistamista, mitä tehtävä ei sallinut.

**Poistettu**

- "(Jari, 21.11.2026)" etusivun luonnetta koskevasta säännöstä ja kappale
  suomenkielisten sivujen poistosta 24.11.2026 (vanha `/fi/`-etusivu ja
  käännetty dokumentaatio). Sääntö on nyt alussa yhtenä lauseena: sivusto on
  vain englanniksi, suomenkielistä versiota ei ole. Päiväykset ovat tämän
  erän commit-viestissä.
- "English only" oli kolmesti (Layout-osion alku, etusivun kuvaus,
  loppukappale); nyt kerran.
- Osio "Launch switches" omana otsikkonaan; sen sisältö on julkaisun
  kanssa samassa osiossa.

**Yhdistetty**

- Korkea kontrasti: "etusivulla ei ole" oli dokumentaation teemakappaleessa;
  nyt etusivun teemojen kohdalla.
- `check-landing.mjs`:n tarkistusluettelo ryhmiteltiin sen mukaan, mitä
  sääntöä kukin tarkistus valvoo, ja loppuun tuli viite skriptin otsakkeeseen,
  jossa täysi luettelo on. Itsenäisyyssääntö (ei pyyntöjä muualle) mainitsee
  nyt, että sama tarkistus valvoo sitä.

**Järjestetty uudelleen**

- Lupaukset ensin ("What the site keeps true"), sitten rakenne.
- Etusivu omana osionaan, jonka otsikko sanoo työn kannalta tärkeimmän:
  etusivu on prototyyppikierros, joten kierroksen muokkaus muuttaa julkista
  sivua seuraavassa julkaisussa. Alaosiot: Themes, Live demos, Binary assets,
  Checking it.
- Demojen käyttäytyminen luettelona, kukin kohta syineen (aiemmin yksi
  kappale).

**Lisätty** (ei uusia sääntöjä)

- Johdantokappale: sivusto on se osa repositoriota, jonka vieras lukee
  ensin, ja siksi sen lupaukset ovat ennen rakennetta.
- Syy neljälle säännölle, joilla sitä ei ollut (ks. alla).
- `<shots>` on repositorion ulkopuolella: sama evidenssisääntö, jonka
  faktantarkistus yhtenäisti muihin ohjeisiin.

**Tarkistus:** vanhan ja uuden tiedoston koodinimet ja luvut verrattiin
koneellisesti; uudesta puuttuvat vain `/fi/` ja kaksi päiväystä.
Faktantarkistuksen 1.12. korjaama `brand.css`-kappale on sisällöltään
ennallaan. `validate-project-view.py` ja `git diff --check` menivät läpi.
Sivustoa ei rakennettu eikä `check-landing.mjs`:ää ajettu, koska koodi ei
muuttunut. Review: oma diff-luku; muutos on yksi ohjetiedosto, joten
riippumatonta `/llm-review`tä ei ajettu.

### Decisions for later review (erä 5)

- **Neljä perustelua on omaa päättelyäni,** ei Jarin kirjattua sanaa.
  Turvallisuusmalli sanotaan paikan päällä, "because a reader choosing
  where to put their files decides on it". Kypsyys: formaatit muuttuvat
  oikeasti, joten vakautta ei väitetä. Tokenit: arvo lisätään tokeneihin,
  "so the site and the product cannot drift apart in colour or type".
  Kohtaus ei lataa mitään tiedostonsa ulkopuolelta, mikä mahdollistaa
  hiekkalaatikon ja pitää sivuston itsenäisenä. Jos jokin on väärä, lauseen
  voi poistaa sääntöä muuttamatta.
- **Kaksi seurausta on kirjoitettu auki** olemassa olevista faktoista:
  lisätty tai vaihdettu logo tarvitsee merkintänsä `index.json`iin ja
  alatunnisteeseen, ja sivulle tehdyn kohtauksen on vastattava
  `postMessage`-viesteihin. Vaihtoehto oli jättää ne lukijan pääteltäviksi.
- **Toteutuskuvausta ei karsittu,** vaikka osa siitä toistaa koodin
  kommentteja (`landing.mjs`, kierroksen `client.js`, `check-landing.mjs`:n
  otsake), mikä on vastoin repositorion "koodi on tallenne" -periaatetta.
  Vaihtoehto oli jättää näistä vain syyt ja viitteet, jolloin tiedosto olisi
  noin puolet lyhyempi. Tehtävä käski säilyttää tarkistetut faktat, joten
  karsinta jää Jarin päätettäväksi.

## Uudelleenkirjoitus, erä 4

Kohde: `web/AGENTS.md`:n designiin liittyvät kappaleet
(`/rethink-instructions`). Kieli säilyi englantina. Tila-, turva-, käännös-,
kirjoitus-, editori- ja testi-infrakappaleisiin ei koskettu. Kappaleet ovat
enimmäkseen tietoa, joten tiedosto ei lyhentynyt: yhden rivin mittainen
labikappale (1 700 merkkiä) rivitettiin, mikä selittää rivimäärän kasvun.

| | Rivejä | Sanoja | Merkkejä |
| --- | --- | --- | --- |
| Ennen | 338 | 3711 | 24569 |
| Jälkeen | 376 | 3850 | 25303 |

**Käsitellyt kappaleet:** näppäinoikotiet ja design-lähteet (avauskappaleen
loppu), käyttöliittymän tekstit, selitystilan kortit sekä labi ja
käyttöliittymäevidenssi.

**Poistettu**

- "(Jari 8.11.2026, after the Avustajat chip shipped without)":
  ohjesäännön mukaan päiväys ja tapaus kuuluvat commit-viestiin, jossa ne
  nyt ovat. Sääntö (kortiton ohjain on keskeneräinen) säilyi.
- Käskymuodot "must work", "Do not explain", "never require": tilalla on
  syy, josta sääntö seuraa. Evidenssin raja (vain labi, ei oikeaa hostia,
  profiilia, kotia tai dataa) on yhä suora kielto, koska se on todellinen raja.

**Yhdistetty**

- Evidenssi oli kahdessa paikassa: labikappaleen lopussa (`shoot.mjs`,
  `.cache/lab/`, "Never use a personal Chrome profile or real home") ja
  45 riviä myöhemmin ("UI evidence is always…", "Never capture a live
  host…"). Ne ovat nyt yksi kappale labikappaleen jälkeen, ja kaksi
  kieltoa on yksi lause.

**Järjestetty uudelleen**

- Avauskappaleesta erotettiin kaksi omaa kappaletta: design-lähteet ja
  näppäinoikotiet. Tilanomistusta kuvaavat virkkeet ovat sanasta sanaan
  ennallaan.
- Labikappale jaettiin kolmeen: mitä labi on ja mitä se ei todista,
  evidenssin kaappaus, yhden issuen kaappausskriptit ja README-poikkeus.
- Selitystilan kappale alkoi viittauksella "these cards" ennen kuin kortit
  oli esitelty; skilliviite on nyt kortin kirjoittamisen kohdalla.

**Lisätty** (ei uusia sääntöjä)

- Viite testiin: `tests/lab-explain-coverage.spec.ts` ja sen sallittujen
  lista `tests/explain-coverage.ts` (selvityksen taulukko "Ohjeteksti, jonka
  testi voi korvata"). Testi hyväksyy ympäröivän alueen kortin eikä lue
  sanamuotoa, joten ohje sanoo, mikä jää tekijälle.
- Viite `design-system/design.md`:hen design-lähteiden kappaleeseen.
- Syyt, jotka puuttuivat: `event.code` on fyysinen näppäin; ruututeksti
  luetaan seuraavan painalluksen päättämiseksi; tunniste säilyy, kun se on
  se, mitä ihminen katsoo tai valitsee; kaappaus oikeasta asennuksesta
  sisältää oikeiden ihmisten aineistoa ja repositorio on julkinen
  (juuren `AGENTS.md`:n sääntö).

**Jätetty ennalleen:** äänikappale (pelkkää tietoa, ei menettelyä),
jaettujen keskustelujen kappale (auktoriteettiraja, ei design) ja
fixture-esikatselun kappale (tuotantobundlen erottelu).

**Tarkistus:** vanhan ja uuden tiedoston koodinimet, polut, portit ja
komennot verrattiin koneellisesti; uudesta ei puutu yhtään, ja uusia ovat
vain kaksi testipolkua ja `design-system/design.md`. Faktantarkistuksen
1.12. korjaamat `web/AGENTS.md`-väitteet (ei `--writers-paused`- tai
`--untracked`-valitsimia, prune tunnistaa skriptit issuepoluista, evidenssi
gitin ulkopuolelle) ovat ennallaan. Kattavuustestin ehto luettiin
lähteestä (`missing = !c.card && !c.allowed`); testiä ei ajettu, koska
muutos ei koske koodia. `validate-project-view.py`, `git diff --check` ja
`issuectl doctor` menivät läpi. Review: oma diff-luku; muutos on yksi
ohjetiedosto ilman sessio-, sopimus- tai auktoriteettimuutoksia, joten
riippumatonta `/llm-review`tä ei ajettu.

### Decisions for later review (erä 4)

- **Mitkä kappaleet ovat "designiin liittyviä".** Valitsin ne, joita
  design- ja prototyyppityöntekijä tarvitsee: oikotiet, tekstit,
  selityskortit, labi ja evidenssi. Vaihtoehto oli ottaa mukaan myös
  editorin ja jaettujen keskustelujen käyttöliittymäsäännöt; ne ovat
  tila- ja auktoriteettirajoja, ja tehtävä käski jättää ne.
- **Kaksi perustelua on omaa päättelyäni,** ei Jarin kirjattua sanaa:
  ruututeksti luetaan seuraavan painalluksen päättämiseksi, ja valitsimen
  tunniste säilyy, koska se on valinnan kohde. Lauseet voi poistaa
  sääntöä muuttamatta.
- **Väliotsikoita ei lisätty.** Tiedostossa ei ole otsikoita, ja niiden
  lisääminen vain design-kappaleille olisi jakanut tiedoston kahteen
  tyyliin. Koko tiedoston otsikointi olisi oma muutoksensa.
- **Kattavuustestin raja kirjoitettiin näkyviin** eikä väitetty testin
  valvovan sääntöä kokonaan: se hyväksyy alueen kortin, joten "jokainen
  uusi ohjain saa oman korttinsa" on yhä osin tekijän varassa.

## Side-stripe test (proposal 1)

Proposal 1 is implemented: fast web tests and the prototype `check.mjs` path reject side accent stripes, with eight named production exceptions owned by `replace-remaining-production-side-stripes` (filed unlaned). Production styles are unchanged.

### Verification

- `./scripts/test-focused.sh --area web`: static checks, TypeScript and 274 test files / 2333 tests passed, including the shared scanner's seven regression checks.
- `OH_BROWSER_WORKERS=1 ./scripts/test-focused.sh --area browser --spec run-takeover.spec.ts`: 1 passed after installing the pinned Pi test fixture. This spec received only a formatter correction.
- `node --test design-system/prototypes/picker-check.test.mjs`: passed in headless Chromium.
- `node --check design-system/prototypes/check.mjs`, `python3 scripts/validate-project-view.py`, `issuectl doctor --json`, and `git diff --check`: passed.
- Logs: `/var/tmp/agent-keep/design-instructions-quality/`. No screenshots or captured HTML were committed.

Review: focused self-review plus negative/boundary tests; no session, contract, daemon, authorization or rendered UI behavior changed. The scanner is a source heuristic, not a CSS cascade evaluator: it does not detect painted pseudo-element bars or dynamically assembled styles. No full browser suite, clean gate or live installation verification was needed or claimed.

### Decisions for later review (proposal 1)

- Scan prototype CSS, HTML and JS/MJS sources, including embedded CSS and inline HTML styles, rather than only `.css`: custom round builders otherwise escape the rule. Only correctly dated `YYYY-MM-DD-name` rounds before `2026-12-01` are historical; same-day, future and undated rounds are checked.
- Use one dependency-free Node scanner and regression suite, invoked by Vitest and the prototype checker, rather than duplicate detection logic. The prototype checker scans all current sources so custom output names cannot bypass it.
- Neutral `--ah-line*` side borders up to 1 px and neutral 1 px inset dividers (`--ah-line*` or `--ah-surface`) pass. Wider sides, state-coloured sides and sharp one-sided inset accents fail; full borders and blurred overflow shadows pass. Existing neutral quote guides, meter ticks and disclosure icons have exact file/selector exceptions with reasons. Stale exceptions fail the test.
- The parent explicitly authorized a separate formatter-only commit for `web/tests/run-takeover.spec.ts`, whose pre-existing formatting failure blocked the web check. No decision was taken by timeout default.

## Uudelleenkirjoitus, erä 3

Kohde: `design-system/prototypes/AGENTS.md` (`/rethink-instructions`). Kieli
säilyi suomena. Tiedosto on enimmäkseen tietoa (kirjaston osat, kytkimet,
ansat), joten se ei lyhentynyt: tavoite oli, että worker näkee ensin, mitä
varten kierros on, ja löytää säännön syineen.

| | Rivejä | Sanoja | Merkkejä |
| --- | --- | --- | --- |
| Ennen | 169 | 1163 | 10575 |
| Jälkeen | 205 | 1218 | 10756 |

Rivimäärä kasvoi, koska 45-rivinen `lib/`-luettelokohta ja Rakenne-osion
sekalaiset kohdat jaettiin lyhyiksi kappaleiksi ja listoiksi; sanamäärä on
käytännössä sama.

**Poistettu**

- Päiväykset ja kierrosnimet: kirjaston pilkkominen yhdestä tiedostosta
  (12.10.2026) ja sen kuvavertailu, "(Jari 15.10.2026)" prototyyppi ennen
  toteutusta -säännöstä ja taustatyön palkin kierros
  `2026-10-16-taustatyo-riff`. Säännöt säilyivät; päivät ovat commit-viestissä.
- Sivuraitatestin päivämääräraja ja nimimuoto (`YYYY-MM-DD-nimi`, ennen
  `2026-12-01`). Ohje kertoo nyt säännön kerran ja osoittaa
  `scripts/side-stripes.mjs`:ään, jossa raja on; kopio vanhenisi.
- `check.mjs`:n tuloshakemiston oletusnimi ja "`--help`-tyyppinen ohje":
  tiedoston alku kertoo ne.
- Workerin tarkistuslistan toisto ("vaalea, tumma, puhelin,
  vuorovaikutukset klikattuina, konsoli puhdas"), joka oli jo
  Rakentaminen-osiossa.

**Yhdistetty**

- "Kolme suuntaa yhdellä akselilla, sisältö samaa kaikissa" oli johdannossa
  ja workerin listassa; nyt kerran johdannossa.
- Prototyyppi ennen toteutusta -sääntö siirtyi workerin osiosta sivun
  alkuun, koska se on koko hakemiston tarkoitus.
- Valitsinta koskevat lauseet (oma rakennus, `picker-check.mjs`) yhdeksi
  kappaleeksi.

**Järjestetty uudelleen**

- Rakenne-osio jaettu kolmeen: Kierros (mitä hakemisto sisältää), Kirjasto
  (aina mukana olevat osat erikseen valituista ratkaisuista, jotka kierros
  voi korvata) ja "Mikä ei näy koodista" (teeman välitys, kehystysrajat,
  vierityksen seuranta, `closest`-ansa, elävän rivin päivitys).
- Workerin viisi käskykohtaa ovat proosaa, jossa kullakin on syynsä:
  "älä lue" on nyt tieto tiedostojen koosta, "älä tee `convert … && rm`"
  tieto siitä, mitä muunnosskripti varmistaa.
- Kiellot muutettu toteaviksi lauseiksi siellä, missä syy oli jo vieressä
  (vierityksen tulkinta, elävän rivin uudelleenpiirto).

**Lisätty** (ei uusia sääntöjä; koodista tarkistettuja tietoja)

- `recap.*` ja `recap = false`: `build.mjs` tuo tilannekatsauksen kortin
  kehyksen mukana, mutta ohje ei maininnut sitä.
- `etusivu/` on olemassa `agentin-vuoro/`:n rinnalla; ohje ei maininnut sitä.
- `density = false` ja viite `build.mjs`:n alkuun kytkinten lähteenä.
- Klikkaukset tehdään vain yhdessä suunnassa ensimmäisessä tilassa (`--at`):
  faktantarkistuksen 1.12. toteama rajaus, joka ei ollut ohjeessa.
- `check.mjs` hylkää vertailun, jonka valitsin ei näy: aiempi "oma rakennus
  ei ohita tarkistusta" sanottuna sen mukaan, mitä koodi tekee.
- Viite `../design.md`:hen visuaalisten sääntöjen lähteenä.

**Tarkistus:** vanhan ja uuden tiedoston koodinimet verrattiin koneellisesti;
uudesta puuttuvat vain yllä luetellut. Faktantarkistuksen 1.12. toteamat
väitteet ovat ennallaan. `validate-project-view.py` ja `git diff --check`
menivät läpi. Review: oma diff-luku; muutos on yksi ohjetiedosto eikä koske
istuntoja, sopimusta, daemonia tai valtuusrajaa, joten riippumatonta
`/llm-review`tä ei ajettu.

### Decisions for later review (erä 3)

- **Neljä perustelua on omaa päättelyäni,** ei kirjattua sanaa: sama
  sisältö kaikissa suunnissa, "jotta hän vertaa yhtä ratkaisua kerrallaan";
  "prototyypin koodi ei ole toteutuksen malli"; "vanha kierros on usein
  hylätty suunta eikä malli uudelle"; ja valitsinsäännön syy "Jari valitsee
  joka kierroksella samalla valitsimella". Jos jokin on väärä, lauseen voi
  poistaa sääntöä muuttamatta.
- **`etusivu/`:n kohde jätettiin sanomatta.** Sen `round.mjs` nimeää
  vedoksen `../drafts/Etusivu.proto.html`, jota ei ole puussa. Vaihtoehto
  oli toistaa kommentin väite; en korjannut kommenttia, koska erä koskee
  vain tätä ohjetta.
- **Kirjastoluettelo säilyi,** vaikka se osin toistaa `build.mjs`:n alkua.
  Vaihtoehto oli pelkkä viite; faktantarkistus oli todennut luettelon
  oikeaksi ja ohje pyysi säilyttämään sen tiedot.
- **Rivimäärä ei laskenut.** Vaihtoehto oli karsia ansakohtia; ne ovat
  tietoa, jota worker ei saa muualta.

## Uudelleenkirjoitus, erä 2

Kohteet: `design-system/AGENTS.md`, `design-system/process.md`,
`design-system/drafts/AGENTS.md` ja `design-system/fonts/AGENTS.md`
(`/rethink-instructions`). Kielet säilyivät: kaksi ensimmäistä suomeksi,
kaksi jälkimmäistä englanniksi. Tiedostoissa oli hyvin vähän menettelyä
purettavaksi: ne ovat lähes kokonaan tietoa ja Jarin päätöksiä syineen.
Viat olivat toisto, väärään kohtaan päätyneet lauseet, puuttuvat syyt ja
kahden pienen tiedoston yhden rivin mittaiset kappaleet. Siksi tiedostot
eivät lyhentyneet; rivimäärän kasvu on enimmäkseen rivitystä.

| Tiedosto | Ennen (riviä / sanaa / merkkiä) | Jälkeen |
| --- | --- | --- |
| `design-system/AGENTS.md` | 106 / 669 / 5934 | 116 / 718 / 6446 |
| `design-system/process.md` | 128 / 787 / 7406 | 136 / 805 / 7439 |
| `design-system/drafts/AGENTS.md` | 22 / 253 / 1883 | 44 / 326 / 2222 |
| `design-system/fonts/AGENTS.md` | 10 / 140 / 1059 | 23 / 199 / 1363 |
| Yhteensä | 266 / 1849 / 16282 | 319 / 2048 / 17470 |

**Poistettu**

- `drafts/AGENTS.md`: päiväys "of 2026-10-12" agentin vuoron vedoksen
  valinnasta. Ohjesäännön mukaan se kuuluu commit-viestiin, jossa se nyt on.
  Sääntö (vedos on agentin vuoron viite ja ohittaa vanhemman vedoksen
  kuplattoman vastauksen ja suljetun ajattelun) säilyi.
- `design-system/AGENTS.md`: kieltolista "Se ei avaa verkkoa, muodosta
  command ID:tä, …" on nyt toteava lause siitä, mikä kuuluu
  sovelluskerrokselle. Sisältö ja syy ovat samat.
- `design-system/AGENTS.md`: käskymuoto "lisää tai korjaa token sen sijaan,
  että teet näkymään poikkeuksen" on nyt kuvaus siitä, miten täällä
  toimitaan; syy säilyi.

**Yhdistetty** (sama asia oli kahdessa paikassa)

- `process.md`: "Mittaus ei korvaa kuvaparin ihmistulkintaa" ja "Mittaus
  kertoo vertaamistaan ominaisuuksista; kuvat antavat Jarille kokonaisuuden"
  ovat yksi virke.
- `process.md`: aukko oli neljässä lauseessa kahdessa osiossa (kartasta ja
  labista puuttuvat vastineet, sisältöerot, "puuttuva vertailutila on aukko,
  ei onnistunut vertailu", "muut jäävät raporttiin aukoiksi"). Nyt yksi
  kappale kertoo, mikä aukko on ja mistä se syntyy.
- `process.md`: mittauskomento ja `inventory.json`in rooli olivat sekä
  osiossa "Miten vastaavuus osoitetaan" että "Työkalujen nykytila"; ne ovat
  nyt vain jälkimmäisessä, ja edellinen osio kertoo pelkän periaatteen.
- `drafts/AGENTS.md`: "ehdollinen esimerkki, ei tuotannon käytöstä" oli
  kahden vedoksen kohdalla erikseen; nyt yksi kappale nimeää molemmat.

**Järjestetty uudelleen**

- `design-system/AGENTS.md`: sivuraitakappale kertoo nyt ensin säännön
  yhdellä lauseella ja osoittaa `design.md`:n osioon, jossa sääntö, syy ja
  korvaava ratkaisu ovat; sen jälkeen testin. Aiemmin kappale kuvasi vain
  testin eikä sanonut, missä itse sääntö on.
- `design-system/AGENTS.md`: tiedoston ainoa englanninkielinen kappale
  (visuaalinen evidenssi) on suomeksi ja Storybook-osion yhteydessä.
- `drafts/AGENTS.md`: yksi 250 sanan kappale on jaettu luetteloksi "mikä
  vedos on minkä näkymän viite", kappaleeksi vanhoista koosteista,
  kappaleeksi ehdollisista tiloista ja osioksi avaamisesta.
- `fonts/AGENTS.md`: yhden rivin kappale jaettu kahdeksi (paikallinen
  lataus; lisenssi ja alkuperä).

**Lisätty** (ei uusia sääntöjä)

- `design-system/AGENTS.md`: viite `process.md`:hen lähteiden luetteloon,
  testin polku `web/src/sideStripes.test.ts` ja prototyyppien `check.mjs`,
  sekä testin raja (se lukee lähdetekstiä eikä näe pseudo-elementillä
  maalattua tai ajossa koottua raitaa; kirjattu tämän tiedoston osioon
  "Side-stripe test"). "Tilojen sanasto on tuotantodesignissa" nimeää nyt
  tiedoston `design.md`.
- `process.md`: inventaarion nykyinen kattavuus (vaalea ja tumma, työpöytä
  ja puhelin; korkea kontrasti puuttuu). Faktantarkistus 1.12. totesi tämän
  mutta jätti sen vain raporttiin; ohje lupaa kolme teemaa, joten aukko
  kuuluu osioon "Työkalujen nykytila".
- Syyt säännöille, joilla sitä ei ollut (ks. alla).

**Tarkistus:** vanhan ja uuden tiedoston koodinimet ja luvut verrattiin
koneellisesti; uudesta puuttuu vain päiväys 2026-10-12, ja uusia ovat
`check.mjs`, `design.md` ja `web/src/sideStripes.test.ts`. Faktantarkistuksen
1.12. korjaamat väitteet (suomi ja englanti, kolme teemaa, paketin kokoaja
ilman olematonta skilliä, `.cache/lab/<kierros>/pairs`, evidenssi gitin
ulkopuolelle) ovat ennallaan. Linkkien kohteet ovat olemassa;
`validate-project-view.py`, `git diff --check` ja `issuectl doctor` menivät
läpi. Koodi ei muuttunut, joten testejä ei ajettu. Review: oma diff-luku;
muutos on neljä ohjetiedostoa ilman sessio-, sopimus- tai
auktoriteettimuutoksia, joten riippumatonta `/llm-review`tä ei ajettu.

### Decisions for later review (erä 2)

- **Fonttien hakupäivä 2026-09-24 säilyi.** Ohjesääntö siirtää päiväykset
  commit-viesteihin, mutta tämä ei ole päätöksen päiväys vaan alkuperätieto:
  se on ainoa, mikä yksilöi paketoitujen fonttien revision. Vaihtoehto oli
  siirtää se commit-viestiin; silloin lisenssin alkuperäkirjaus ei olisi
  enää tiedostojen vieressä.
- **Viisi perustelua on omaa päättelyäni,** ei Jarin kirjattua sanaa.
  Fontit ladataan paikallisesti, jolloin sivun lataus ei kerro käynnistä
  kolmannelle osapuolelle ja toimii ilman ulkoverkkoa. Lisenssitekstit
  kulkevat fonttien mukana, koska OFL vaatii sitä jakelulta. Vedokset
  avataan erillisessä selainkontekstissa, koska ne lataavat kirjastoja
  verkosta ja vieras skripti ajetaan avaavassa selaimessa. Agentin vuoron
  vedokseen tehty muokkaus katoaa seuraavassa rakennuksessa. Pysyvät
  odotukset kuuluvat `process.md`:hen, koska brief poistuu issuen mukana.
  Jos jokin on väärä, lauseen voi poistaa sääntöä muuttamatta.
- **"Ensimmäinen versio on työpöytäsovellus, ja puhelinleveys pidetään
  mukana" jäi ilman syytä.** En löytänyt syytä lähteistä enkä keksinyt
  sellaista Jarin päätökselle.
- **Otsikko "Agent Host UI" säilyi,** vaikka tuotteen nimi on Open Habitat.
  Nimen vaihto ei ole uudelleenkirjoitusta.
- **`process.md`:n toteutuskuvausta ei karsittu.** Osio "Työkalujen
  nykytila" kuvaa koodin tilaa ja vanhenee sen mukana; se säilyi, koska
  tehtävä käski pitää tarkistetut faktat.

## Side-stripe check removed

Removed the Vitest entry, shared source scanner, its eight named production
exceptions and scanner tests, and the shared prototype `check.mjs` hook.
Removed the enforcement paragraphs from both design instruction files.
`design.md` now discourages decorative stripes while allowing information-bearing
stripes such as multiplayer author colour, without making colour the only cue.
The replacement campaign is closed as `wontfix`; multiplayer author presentation
is being prototyped separately. Production CSS and the formatter fix in
`efe31dfe6` are unchanged.

The deleted tests caught source-level coloured/widened side borders and sharp
inset accents outside an exception list. That prohibition is intentionally no
longer automated: visual design review applies the contextual guidance instead.
No additional shared round build/check integration was present at the tested
base `8ef96fcf7`. Historical report sections above describe superseded work.

### Verification and review

Tested the working diff on `8ef96fcf7`:

- `timeout 240 ./scripts/test-focused.sh --area web` under `umask 077`: passed
  formatting, type checks and all 273 test files / 2,332 tests.
- `timeout 60 node --test design-system/prototypes/picker-check.test.mjs design-system/prototypes/view-theme.test.mjs`:
  all four tests passed, including the Chromium picker check. The initial attempt
  lacked web dependencies; installed them with `npm ci --prefix web` and reran.
- `node --check design-system/prototypes/check.mjs`: passed.
- `python3 scripts/validate-project-view.py`, `issuectl doctor --json` and
  `git diff --check`: passed.
- Repository search found no remaining shared scanner imports or enforcement
  references outside historical issue text.

Review: focused self-review of the complete diff and reference search. This
removes tooling and adjusts design guidance, with no production rendering,
session, contract, daemon-state or authorization changes; independent model
review and product browser journeys were not warranted. No live verification,
whole browser suite or clean gate was run. No test-server trial note is needed
because the product UI is unchanged.

### Decisions for later review

- Kept round-specific visual assertions in existing prototype rounds: these
  describe those particular proposals, not the shared enforcement added by
  `8cc74b899`. Removing them too would change unrelated prototype checks.
- Kept earlier issue result sections as history and recorded this reversal here,
  rather than rewriting the evidence of the original implementation.

## Pinnat ja huomautukset, kierros 1

Kierros `design-system/prototypes/rounds/2026-12-01-pinnat-ja-huomautukset-1/`
on esittely eikä valinta kolmen asettelun välillä, joten siinä ei ole
valitsinta. Sivulla on yksi näkymä: kymmenen ryhmää käyttötarkoituksen mukaan,
vasemmalla tuotannon nykyiset variantit ja oikealla ehdotettu `Surface` tai
`Callout` samalla sisällöllä. Rakennus: `node build.mjs` kierroshakemistossa,
ja tulos menee `design-system/prototypes/dist/2026-12-01-pinnat-ja-huomautukset-1/offline.html`.

- **Nyt** (vasen palsta): tuotannon oma CSS tuodaan sellaisenaan, näytteet
  käyttävät tuotannon luokkanimiä (ja säännön tarvitsemia vanhempia), ja
  `WarningBanner` ja `InlineNotice` ovat tuotannon komponentit. Jokaisen alla
  ovat tiedosto ja luokka sekä selaimen mittaama pohja, reuna, kulma, täyte ja
  varjo token-niminä.
- **Ehdotus** (oikea palsta): `Surface` (taso card, sunken tai floating;
  täyte card, row tai none; tila selected tai attention) ja `Callout` (sävy
  neutral, info, ok, warning tai danger: pehmeä pohja, koko reunan 1 px:n
  sävyviiva, pyöreä merkki, enintään yksi toiminto).

### Yhteenveto (sivun omat mittaukset)

72 näytettä, joista 58 on keskenään erilaisia. Ehdotuksen jälkeen niitä on 12,
kahdesta komponentista. 18 näytettä ei sovi ehdotukseen (alla), ja kolmessa on
sivuraita tai inset-varjolla piirretty reuna.

| Mikä katoaa | Nyt (ehdotukseen sopivat) | Ehdotus |
| --- | --- | --- |
| Pohjat | 8 (myös `bg` ja ei pohjaa) | 7 (yksi uusi: varoituksen pehmeä pohja) |
| Reunat | 12 (accent, err, ok ja currentColor täysvärisinä, sekä ei reunaa) | 7, kaikki `*-line`-tokeneita |
| Kulmat | 3 (0, 8, 10) | 2 (8 huomautukselle ja upotetulle, 10 kortille) |
| Täytteet | 16 | 4 (0, 6/9, 9/12, 12/14) |
| Varjot | 4 (float, menu, dialog, ei) | 2 (float kelluvalle, ei) |

Ryhmittäin: asetuskortti 8 → 2, sisältökortti 10 → 1, upotettu 5 → 1,
kelluva 5 → 1, valittu ja huomiota vaativa 6 → 2, tiedote 13 → 3,
varoitus 7 → 1, virhe 10 → 1, onnistui 4 → 1, tyhjä 4 → 1.

Mitä erot ovat nyt: seitsemän asetuskortin luokkaa on sama `.s-card` eri
täytteellä; `.ob-notice` ja `.sk-notice` ovat sama sääntö kahdesti; virhe on
viittä eri laatikkoa (reuna `err-line`, `err` tai currentColor, pohja
`err-soft`, `surface-2`, `surface` tai ei mitään); varoitusta ei ole omana
sävynään, vaan se on vuoron väri, virheen väri tai harmaa, eikä yhteisessä
`WarningBanner`issa ole varoitussävyä lainkaan.

### Mikä ei sovi ehdotukseen (merkitty sivulla)

- **Raidat ja tuplareunat:** `.sb-card[data-state=control]` (`inset 3px 0 0`,
  koristeellinen raita, jota design.md neuvoo välttämään; ehdotuksessa attention ja ohjaus merkistä ja sanasta),
  `.ws-card[data-checked]` (1 px:n reuna ja 1 px:n inset-varjo),
  `.ah-yaml-card` (reuna pelkkänä inset-varjona).
- **Eivät ole Surface tai Callout:** kuvake ja teksti ilman laatikkoa
  (`.si-warn`, `.ap-warn`, `.ws-warn`, `.mo-problem`, `.ah-clone-problem`)
  kuuluvat tilariviin tai kentän virheeseen (selvityksen ehdotus 6); pillerit
  (`.ar-warn`, `.sb-canvas-hint`, `.sb-ime-note`) ovat siruja tai vihjeitä;
  `.ah-editor-workspace-warning` on paneelin yläreunan nauha
  (`WarningBanner`in page-sijoitus); keskustelun kupla (`.ah-agent-letter`) on
  Agentin vuoron esityskieltä; käyttöönoton kehyksen `.card` on sivun runko.
- **Merkitys muuttuu:** `.rk-warn` ja `.ig-warn` ovat varoituksia virheen
  sävyssä, `.ah-link-card` nostaa reunan aksenttiin ilman tilaa ja
  `.ah-trash-empty` käyttää katkoviivaa, jonka design.md varaa epävarmalle ja
  vain luku -tilalle.
- Sivun lopussa ovat haun osumat, jotka eivät ole kortteja eivätkä
  huomautuksia (kontrollien osat, QR-pohja, reunattomat paneelit, sirut,
  tallennusmittarin rajaviiva, sivun yläreunan nauhat).

### Suositus

Ota `Surface` ja `Callout` käyttöön tällaisinaan. Ne kattavat kaikki 54 ehdotukseen sopivaa
näytettä ilman näkyvää menetystä: sama sisältö näyttää
oikeassa palstassa samalta, ja vain sattumanvaraiset erot (täytteet, kulmat,
täysväriset reunat) katoavat. `WarningBanner` jää yläreunan ja kirjoituskentän
yllä olevaksi varoitukseksi, ja sen sisältö voisi käyttää `Callout`in sävyjä,
jolloin varoitussävy tulee sinnekin.

### Kysymykset Jarille

1. **Varoituksen sävy.** Tokeneissa ei ole `--ah-turn-soft`ia. Ehdotus
   sekoittaa pohjan (`turn` 9 % `surface`n päällä). Lisätäänkö token, vai
   jääkö varoitus harmaalle pohjalle `turn-line`-reunalla kuten nykyinen
   `InlineNotice`?
2. **Valittu kortti.** Ehdotuksessa valittu on `accent-line`-reuna ja
   `accent-soft`-pohja, eikä reunaa enää tuplata. design.md:n mukaan nykyinen
   navigaatiokohde erottuu neutraalilla pinnalla. Onko valintakortti (kuten
   työtilan valinta) eri asia kuin navigaatiokohde, vai pitäisikö sekin olla
   neutraali?
3. **Huomio ilman pohjaa.** Attention on vain `accent-line`-reuna. Riittääkö
   se, vai tarvitseeko huomiota vaativa kortti (uusi vastaus, kysymys) myös
   merkin?
4. **Upotetun pinnan pohja.** Ehdotus yhdistää `sunken`, `surface-2` ja
   `surface` yhdeksi `sunken`iksi. Hyväksytkö, että esimerkiksi
   tallennuksen erittely ja tiivistyksen ilmoitus tummenevat hieman?
5. **Tyhjä tila.** Roskakorin katkoviiva poistuu, ja tyhjä tila on upotettu
   pinta tai pelkkä teksti. Vai jätetäänkö tyhjä tila omaan EmptyState-kierrokseensa
   (selvityksen ehdotus 8)?

### Tarkistukset ja evidenssi

`node check.mjs <offline.html> <out>` meni läpi Päivässä ja Yössä leveydillä
1440 ja 390 (135 tarkistusta): ylärivit, yhteenvedon luvut ja viisi riviä,
kymmenen ryhmää näytteineen, jokaisella näytteellä mittausrivi ja tiedosto,
ehdotuksessa ei raitaa eikä inset-reunaa, teeman vaihto, ei vaakavieritystä,
ei ulkoisia pyyntöjä ja konsoli puhdas. Kuvakaappaukset ovat versionhallinnan ulkopuolella:
`/var/tmp/agent-keep/design-instructions-quality/pinnat-1/`.
Tuotantokoodi ei muuttunut.

### Decisions for later review (pinnat 1)

- **Ei valitsinta.** Vaihtoehtona oli pakottaa kaksi "suuntaa" (nyt ja
  ehdotus) valitsimen taakse. Toimeksianto pyysi rinnakkaisesitystä, ja
  valitsin piilottaisi juuri sen vertailun, joten `check.mjs` ei aja
  valitsintarkistusta.
- **Näytteet tuotannon CSS:stä eivätkä tuotantokomponenteista.** Vaihtoehtona
  oli renderöidä jokainen tuotantokomponentti tiloineen. Useimmat tarvitsevat
  host-dataa ja kontekstia; laatikon ulkonäön ratkaisee CSS, joten näyte
  käyttää tuotannon luokkia sellaisinaan. Kaksi yhteistä komponenttia
  (`WarningBanner`, `InlineNotice`) ovat aitoja.
- **Mittaus ajonaikana.** Luvut lasketaan sivulla `getComputedStyle`illa
  eikä kirjoiteta käsin, jotta ne eivät eroa näytteistä. `inventory.mjs`
  listaa tuotannon laatikon piirtävät säännöt (41 kortti- ja 62
  huomautussääntöä), joista näytteet on valittu; saman säännön toistot ja
  tilat on yhdistetty.
- **Ryhmittely.** Toimeksiannon esimerkkiryhmien lisäksi upotettu, kelluva
  ja onnistui ovat omia ryhmiään, koska niiden pinnat eroavat
  käyttötarkoitukseltaan.
- **Täytteet.** Ehdotuksessa on kolme täytettä (card 12/14, row 6/9, none)
  ja huomautukselle 9/12, koska selvitys totesi, että nykyiset erot ovat
  osin tarkoituksellisia eikä yksi arvo riitä.

## Katkaisukohtien tutkimus

Raportti: `issues/design-instructions-quality/breakpoints.md`.
Lähtörevisio `7372bc485`. Tuotantokoodi, designpäätökset ja issuen tila eivät
muuttuneet. Suositus on säilyttää 800px kehykselle, nimetä 600px
korkeusraja ja käyttää sisältöpalstan 520/760px sääntöjä siellä, missä sisältö
ne perustelee. Paneelit tarvitsevat omasta tilastaan johdetun ehdon; nykyiset
mitoitustavoitteet ovat näkymälle 320 + 360px ja editorille 560 + 320px.

Raportti vertaa neljän pyydetyn issuen aiempaa ajattelua nykykoodiin.
Oleellinen ero: vanha 80rem/two-row-otsakeratkaisu on korvattu mitatulla
lyhentämisellä; sitä ei ehdoteta takaisin. Liitteessä ovat kaikki 185
mediakyselyn ja 20 container-kyselyn sijainnit, JavaScriptin leveyskyselyt
sekä paneelien, navigaation ja kirjoituskentän mitoitusperiaatteet.

### Tarkistukset ja review

- Koneellinen vertailu raportin taulukoiden ja `web/src`-lähteiden välillä:
  **205/205 kyselyesiintymää**, 38 eri ehtoa; ei puuttuvia tai ylimääräisiä.
- Kaikki kuusi raportissa nimeltä ehdotettua selainspesiä löytyvät puusta.
- `timeout 60s python3 scripts/validate-project-view.py`: hyväksytty.
- `timeout 60s issuectl doctor --json`: hyväksytty, ei varoituksia tai
  metatietomuutoksia.
- `git diff --check`: hyväksytty.
- Lähteisiin sidottu oma katselmointi: aiempi tulos ei ole nykytilan todiste,
  paneelitaulukko on laskelma eikä renderöintimittaus, ja uudet rajat ovat
  ehdotuksia. Ulkoiset lähteet ovat W3C:n ja selaintoimittajan omia ohjeita.

Selainajoa, kuvakaappauksia, deployta, koko testipakettia tai clean gatea ei
tehty. Tutkimus ei muuta sessioita, sopimusta, daemonin tilaa tai
auktoriteettirajaa, joten riippumatonta mallireviewtä ei tarvittu.
Ehdotettujen uusien rajojen visuaalinen validointi kuuluu jatkotyöhön eikä
sitä väitetä tehdyksi. Vaaditut dokumenttitarkistukset onnistuivat.

### Decisions for later review (katkaisukohdat)

- **Ei laiteluokkien breakpoint-portaita.** Vaihtoehto oli tablet/laptop/wide;
  avoin paneeli voi kuitenkin kaventaa saman ikkunan sisällön puhelinleveyteen.
  Siksi 800px kehys ja sisältökohtaiset säännöt ovat suositus.
- **520/760px ovat aloitusarvoja, eivät mitattuja uusia minimileveyksiä.**
  Ne ovat jo nykyisissä sisältökyselyissä; niiden yhteistäminen vaatii
  pitkien tekstien, zoomauksen ja molempien kielten tarkistuksen.
- **700px tilivalikkoa ei muuteta tutkimuksen sivutuotteena.** Se oli aiemman
  työn kirjattu valinta. Suositus on verrata sen yhtenäistämistä 800px:iin
  prototyypissä yhdessä muiden viewport-valikoiden kanssa.
- **Editorin johdettu 880px-raja ei määrää fallbackia.** Nykyinen pystypino
  ja yhden pinnan/paluutoiminnon vaihtoehto pitää näyttää rinnakkain, etenkin
  matalassa vaakapuhelimessa. Vanha teksti tai näkymäpaneelin 680px ei ratkaise
  editorin tilantarvetta.
- **Ei käyttöjakaumaa eikä uutta laitelupausta.** Raportin laitemitat ovat
  ehdotettu testimatriisi; käyttäjien laiteosuuksia ei ollut lähteenä.
- **Jatkotyöt ehdotuksina, ei uusina issueina.** Kolme ehdotusta toimitetaan
  ajon `spinoff_proposals`-kentässä. Laajemman design-issuen sulkeminen ja
  aikataulutus jäävät konduktorille. Vanhemmalta ajolta ei tarvittu päätöstä,
  eikä timeout-oletuksella tehty päätöksiä.

## Kirjasinasteikko, kierros 1

Kierros `design-system/prototypes/rounds/2026-12-01-kirjasinasteikko-1/`
(rakennus ja tarkistus sen `NOTES.md`:ssä). Yksi suunta tuotantoa vasten;
valitsin vaihtaa näkymää: **Rinnakkain** (oletus), **Nyt** ja **Nostettu**.

- **Meta-kokoon nostettuna:** jokainen tuotannon teksti, joka on nyt alle
  12,5 px, on 12,5 px (`--ah-size-meta`); uutta askelta ei tule, rivikorkeudet,
  välit ja muodot pysyvät.

**Mitä on alle metan.** 266 kohtaa 55 tiedostossa: 12 px 100, 11,5 px 47,
11 px 93 (näistä `--ah-size-label` 24), 10,5 px 11, 10 px 10, 9,5 px 1,
8 px 3, 7 px 1. 93 niistä on `font`-lyhenteen sisällä, jonka tutkimuksen
laskenta (`font-size` yksin, 172) ohitti. Yksi 12 px:n kohdista on kentän ja
palkin sisäisten kontrollien token `--ah-control-inline-font`. Lajeittain: juokseva
teksti 183, monospace 35, label-token (isot kirjaimet) 24, merkki piirretyn
muodon sisällä (nimikirjaimet, laskurit, työtilan kirjainkuvake) 23,
kontrollitoken 1. Sivun lopun taulukko listaa jokaisen tiedostoineen,
riveineen ja valitsimineen; lista tehdään rakennettaessa tuotannon CSS:stä.

**Näkymät.** 24 tuotannon näkymää niiden omista storyistä, jokainen kahdesti:
sivupalkki (leveä ja kapea), vaihtaja, keskustelu (yhteisen keskustelun
viestit, vuoron muutokset, seuraava odottava), alakerta (jono, komento,
sanelu), Git-tiedot, pääte, tilakello, työntekijän näkymä, asetusten
integraatiot, palvelinintegraatiot, Microsoftin tasot, kokeelliset, avaimet,
käyttöönotto, tekoälypalvelun valinta, uusi työtila, työtilan kuvake ja
kuvake-ehdotukset, kirjainkuvakkeet, selaineditori ja työtilan sivu. Niissä
näkyy 76 kohtaa 266:sta (puhelimessa 69); nostettuja tekstejä 242.

**Rikkoutumat** (sivu liputtaa ne numeroin; Päivä ja Yö samat):

1440 px, 12 rikkoutumaa, 7 sääntöä:
- *Ei mahdu*: hiljaisten keskustelujen kirjainpino osion otsikossa
  (`.ah-quiet-letters` 8 px, `QuietSection.css:76`): 16 × 15 px:n laattaan
  tulee 20 px tekstiä, kirjaimet menevät päällekkäin (5 laattaa).
- *Katkeaa*: päätteen välilehden "vain luku" -merkki (`.ah-terminal-ro`
  10,5 px) jää 15 px piiloon.
- *Rivittyy*: Microsoftin tasojen varoitukset (`.ml-cmp-warn`), uuden
  työtilan vajaan listan vihje (`.ah-clone-hint`), kuvakevalitsimen
  logon polku (`.ah-wsip-opt-text small` ja `code`).
- *Rivi korkeampi*: selaineditorin tiedostopuun rivi +5 px
  (`.ah-tree-row code`, label-token).

390 px, 11 rikkoutumaa, 5 sääntöä: sama kirjainpino (5), Microsoftin
tasojen taulukko (sarakeotsikot ja solut rivittyvät, rivit +7 ja +21 px)
ja uuden työtilan vihje.

Näkymien korkeus kasvaa muualla vain rivikorkeuden verran: kokeelliset
+33 px, uusi työtila +29 px, muut 2–9 px. Vaihtaja, alakerta, keskustelu,
sivupalkin rivit, tilakello ja asetusten lomakkeet nousevat rikkoutumatta.

**Suositus.** Nostetaan juokseva teksti, monospace ja label-token metaan,
mutta ei merkkejä. Kaikki muodon sisällä olevat 23 kohtaa ovat kuvakkeita
eivätkä luettavaa tekstiä, ja juuri ne rikkoutuvat: niiden koko kuuluu
muodolle (merkin koko -token tai `em` muodon koosta), ei tekstiasteikolle.
Muut rikkoutumat korjataan siinä yhteydessä: päätteen merkki saa tilaa,
Microsoftin tasojen puhelinasettelu tiivistyy (se on jo nyt ahdas) ja
tiedostopuun rivi saa kiinteän korkeuden. Kontrollitoken 12 → 12,5 px
nousee rikkomatta, mutta se on Jarin roolipäätöksen arvo, joten se on
kysymyksenä.

**Kysymykset Jarille.**
1. Jätetäänkö merkit (nimikirjaimet, laskurit, kirjainkuvakkeet) asteikon
   ulkopuolelle omaksi muodon mukaiseksi kookseen?
2. Nousevatko isoilla kirjaimilla kirjoitetut otsikot (label-token 11 px)
   metaan, vai pidetäänkö label omana askeleenaan? Kierroksessa ne
   nostettiin; isot kirjaimet näyttävät samassa koossa suuremmilta kuin
   pienet, joten sivupalkin osio-otsikot korostuvat nostettuina.
3. Nostetaanko myös kontrollien sisäinen koko (`--ah-control-inline-font`
   12 px, pillerit ja segmentit) 12,5 px:iin?

**Mitä näkymä olettaa.** Synteettinen sisältö storyistä, ei hostin tietoja.
Rikkoutumat on mitattu sillä leveydellä, jolla sivu on auki; sivu ei näytä
toista leveyttä samanaikaisesti, joten puhelinlista on yllä. Näkymät, joita
mikään story ei näytä (taustatyön palkki, prosessit, työpuuhälytys,
käyttöönoton kehyksen moduulit), ovat vain taulukossa.

**Tarkistukset.** `check.mjs` Päivä ja Yö, 1440 ja 390: 152 tarkistusta
läpi (valitsin, suunnan rivi, yhteenveto, jokainen näkymä piirtyi, kopiot
samaa rakennetta, nostettu kopio isompi, jokainen rikkoutuma liputettu,
taulukko täydellinen, Nyt/Nostettu-tilat, ei ulkoisia pyyntöjä, puhdas
konsoli). Kuvat ja
`breakages.json`: `/var/tmp/agent-keep/design-instructions-quality/kirjasinasteikko-1/`.

### Decisions for later review (kirjasinasteikko 1)

- **Kirjainkoko luettiin myös `font`-lyhenteestä ja kontrollitokenista.**
  Vaihtoehto oli tutkimuksen `font-size`-laskenta (172). Lyhenteessä on 93
  kohtaa, jotka näkyvät käyttäjälle aivan yhtä pieninä; ilman niitä
  esimerkiksi alakerran ja kokeellisten näkymien pienet tekstit eivät olisi
  nousseet.
- **Suhteellisia `em`-kokoja (0,92em, 0,95em) ei laskettu.** Ne seuraavat
  vanhempaansa ja nousevat sen mukana.
- **Merkit ja label nostettiin kierroksessa,** vaikka suositus jättää merkit
  pois. Vaihtoehto oli rajata ne pois jo suunnasta; nostettuina näkyy, mitä
  ne maksaisivat, ja kysymys on Jarin.
- **Lajit (teksti, monospace, label, merkki) on päätelty valitsimista**
  `scan.mjs`:n listalla, ei mitattu; taulukko näyttää jokaisen kohdan lajin.
- **Yksi suunta ja valitsimessa näkymätilat.** Brief pyysi yhtä suuntaa
  vertailuineen; valitsin vaihtaa rinnakkain-, nyt- ja nostettu-näkymän,
  jotta kierros täyttää valitsinsäännön ja eron voi vilkuttaa täysikokoisena.
- **Storyt eivätkä labin näkymät.** Storyt ovat tuotannon komponentteja
  valmiilla fixtureilla, ja ne voi piirtää kahdesti verkotta yhteen
  tiedostoon; lab olisi vaatinut hostin ja kuvakaappaukset.

## Shared prototype build and check (study proposal 3)

The pre-rebase implementation and verification used `d2d466693`, based on
`fca69b819`. New TSX rounds use
`node design-system/prototypes/build-round.mjs rounds/<name>` and
`node design-system/prototypes/check-round.mjs rounds/<name> --out <evidence>`.
The two converted rounds are `2026-12-01-ajastetut-ajot-5` and
`2026-12-01-moninpeli-5`; their existing detailed interaction checks are
preserved under `design-system/prototypes/tests/`, not replaced by a weaker
smoke check. Other rounds are unchanged. No production or test-server UI
changed, and no deployment was performed.

The shared build uses the same three esbuild plugins, loaders and production
defines. It reads exported literal `title` and `check` data through the parser
already installed by the locked web toolchain, without executing the TSX
entrypoint in Node. Output remains `offline.html`, the font-free `index.html`,
and `build-inputs.json`. The source gate catches explicit picker hiding in
`round.css`; the browser gate establishes actual visibility, active direction,
switching, theme, overflow, clickability, console cleanliness and absence of
external requests. A missing click list for any direction fails the check.

### Evidence and verification

Evidence is synthetic and untracked, at
`/var/tmp/agent-keep/shared-prototype-round/`:

- `before/<round>/offline.html`: built with the original builders before edits.
- `final-smoke/<round>/`: shared checks of all three directions in light/dark
  at 1440 × 900 and 390 × 844, with their exported click lists: 48 schedule
  captures and 28 multiplayer captures, all passed.
- `final-equivalence/<round>/`: exact PNG-buffer comparisons of before/after
  renders. Schedule: 48 matching pairs, including each configured click.
  Multiplayer: 12 matching pairs, the initial view of every direction/theme/
  width. Both rounds' entire bundled CSS is also byte-identical to before.
- Multiplayer post-click pixel comparison was attempted but is not claimed:
  the bottom-of-page rendering varies even when comparing the original HTML
  with itself (`self-comparison/`). Repeating with another Chromium executable
  and without GPU did not eliminate that variation. Initial-view comparisons
  and the full interaction assertions provide the equivalence evidence; this
  is not proof of post-click pixel equality for multiplayer.
- `regression/<round>/` and `<round>-check.log`: both original detailed suites
  passed against the new output, without `--quick`: **1,340** schedule checks
  and **1,095** multiplayer checks. Their assertions are unchanged; only the
  imports changed when the files moved.

Checks run under `umask 077`, with bounded timeouts:

- `node --test design-system/prototypes/{round-config,build-round,check-round,picker-check}.test.mjs`:
  6 passed. Covers literal parsing/refusal, pre-build picker failure without
  publishing output, all three build plugins, font stripping, browser matrix,
  page errors, unexpected requests and missing pickers.
- `./scripts/test-focused.sh --area web`: 274 files / 2,333 tests passed,
  plus static/component checks (`web-fast.log`). No whole browser suite or
  clean gate was run.
- `python3 scripts/validate-project-view.py`, `issuectl doctor --json` and
  `git diff --check`: passed.

Review: focused self-review of the final diff and the negative tests. The
change is confined to prototype tooling and fixtures; no session, contract,
daemon state or authorization boundary changed, so no independent model
review was required or run.

After rebasing onto `0d6255806`, the six tooling tests, both rebuilt shared
smoke checks, both full legacy interaction suites, project-view validation,
issue doctor and diff checks passed again. Fast web checks also passed again:
274 files / 2,337 tests (`web-fast-rebased.log`). Rebased captures are in
`rebased-smoke/` and `rebased-regression/`. Only the shared issue metadata and
append-only result log needed conflict resolution; other workers' entries
and the conductor's `preparation: pending` value were preserved. A subsequent
rebases through `9dace78a7` integrated issue/research documents and an
independent new prototype round; none of this implementation's runnable
inputs changed.

### Decisions for later review (shared prototype scripts)

- **Conductor decision:** omit the side-stripe integration. Jari withdrew
  that check during this run; neither new entrypoint imports or invokes it.
- **Keep the old detailed checks as regression fixtures.** Deleting them
  would lose actual interaction assertions; requiring future rounds to copy
  them would defeat the shared harness. New rounds only supply literal
  selectors; these two historical suites remain available separately.
- **Literal TSX exports, not importing the module.** Importing would execute
  its DOM mounting code in Node; evaluating extracted JavaScript would also
  execute configuration code. The existing Babel parser reads literals and
  rejects calls, references and spreads without adding a dependency.
- **Evidence scope:** keep strict initial-view pixel comparisons for both
  rounds, full clicked-state comparisons for schedules, and the complete
  existing interaction suites for both. Do not mask the nondeterministic
  multiplayer post-click pixels to manufacture a comparison pass.
- The personal `/prototype` skill was not edited. Its current Phase 4 has
  generic project/static branches, not an explicit `build.mjs` instruction.
  The exact proposed shared-tooling amendment is in this run's discussion
  report for the conductor to apply outside this repository.

## Type-scale prototype document scrolling

The production selector `html/body:has(.ah-app-shell .ah-rail)` set both
roots to `height: 100%; overflow: hidden`. The sidebar story activated it.
The round's existing `html` overflow override left `body` clipped: the
new regression failed before the fix because document scrollHeight was no
larger than the viewport. The round now restores automatic height on both
roots and visible body overflow, retaining the html override for modal locks.
Production CSS and the shared prototype harness are unchanged.

Verification on the worker tree based on `d19b6e044`:

- Built with `node design-system/prototypes/rounds/2026-12-01-kirjasinasteikko-1/build.mjs`;
  output rebuilt in the main checkout at
  `design-system/prototypes/dist/2026-12-01-kirjasinasteikko-1/offline.html`.
- Round `check.mjs <offline.html> <evidence-directory>`: **188 checks passed,
  three consecutive runs**. Each covers 1440 × 900 and 390 × 844, light and
  dark, both top-level and in an opaque `sandbox="allow-scripts"` frame.
  The document must exceed the viewport, move under wheel and touch input,
  reach its bottom with wheel input, and expose the last table row. Existing
  picker, specimen, breakage and console checks remain green.
- `timeout 180 ./scripts/test-focused.sh --area web`: **274 files / 2,339
  tests passed**. An initial run using symlinked dependencies failed Vite's
  path allowlist; installing the checkout's own locked dependencies resolved
  it. No product defect was involved.
- Evidence: `/var/tmp/agent-keep/type-scale-scroll/final-{1,2,3}/`, including
  top and bottom captures; build and web logs are in its parent directory.
  Desktop light and phone dark bottom captures were visually inspected.
- Build warnings about existing CSS-module composition and `import.meta`
  remain; no new runtime console errors. Project-view, issue doctor and
  whitespace validation passed.

Review: focused self-review plus a demonstrated failing-before/passing-after
browser regression. This changes only this prototype and its check, not
sessions, contracts, daemon state or authorization. No independent model
review, full browser suite or clean gate was required or run. The sandbox is
synthetic, not a live-server verification; physical trackpad hardware and
Safari were not exercised. Wheel input covers the browser path shared by
mouse wheels and trackpads; touch input is Chromium CDP emulation.

### Decisions for later review (scrolling fix)

- Keep the override local. The shared builder adds no scroll lock; other
  current app-shell rounds deliberately use a fixed full-height shell with
  internal scrolling, rather than a long specimen document. A shared blanket
  reset would change those intended layouts. No equivalent long-document
  failure was found by source inspection of the other new rounds.
- Test real input as well as geometry: programmatic scrollIntoView alone can
  pass on an overflow-hidden ancestor even when a reader cannot scroll it.
  Use the outer review gutter so specimen-local scrollers do not consume the
  gesture. Touch cancellation avoids a synthetic fling leaking into the
  next assertion.
- These were bounded implementation choices; no parent decision or timeout
  default was needed. The design issue stays open for its remaining work.

## Pinnat ja huomautukset, kierros 2

Kierros `design-system/prototypes/rounds/2026-12-01-pinnat-ja-huomautukset-2/`
soveltaa kierroksen 1 vastaukset (Jari 1.12.2026 18:50) ja näyttää ehdotetut
`Surface` ja `Callout` niin kuin ne oikeasti näyttäisivät: jokainen rivi on
tuotannon komponentti niillä kontrolleilla, joita se kantaa (`ControlButton`,
`Segmented`, `NumberStepper`, tilamerkit, Habitatin merkki), piirrettynä
kahdesti samoilla propseilla. Ryhmät ovat kierroksen 1 ryhmät ilman tyhjää
tilaa: asetuskortti, sisältökortti, upotettu, kelluva, valittu ja huomiota
vaativa, tiedote, varoitus, virhe, onnistui. Rivejä on 39: 21
tuotantokomponenttia suoraan, 9 Storybook-storynsa propseilla ja 9 tuotannon
luokilla ja kontrolleilla, koska komponentti vaatii elävän hostin tai avoimen
valintaikkunan. Rakennus:
`node design-system/prototypes/build-round.mjs rounds/2026-12-01-pinnat-ja-huomautukset-2`,
tulos `design-system/prototypes/dist/2026-12-01-pinnat-ja-huomautukset-2/offline.html`.

- **Nyt** (vasen): tuotannon komponentti sellaisenaan.
- **Ehdotus** (oikea): sama komponentti, laatikko vaihdettuna `Surface`ksi tai
  `Callout`iksi; sisältö ja kontrollit ovat tuotannon, koskematta.
- Valitsin: **Rinnakkain** (oletus), pelkkä **Nyt** tai pelkkä **Ehdotus**
  täydessä leveydessä, jolloin eron näkee vilkuttamalla. Teemat Päivä, Yö ja
  Korkea kontrasti.

### Mitä kierroksen 1 vastauksista tuli

- **`--ah-turn-soft`**: Päivä `#faf0dc`, Yö `#2a2110`, Korkea kontrasti
  `#2a2000`. Sivun lopussa on varoitus kolmessa teemassa ja sivun itse
  tokeneista laskemat kontrastit. Kaikki parit ylittävät rajansa (teksti
  4,5:1, merkki ja tilan reuna 3:1; korkeassa kontrastissa 7:1 ja 4,5:1):

  | Pari | Päivä | Yö | Korkea kontrasti |
  | --- | --- | --- | --- |
  | otsikko (`ink`) pohjalla | 14,76 | 13,14 | 16,09 |
  | teksti (`ink-2`) pohjalla | 8,85 | 9,32 | 16,09 |
  | merkki (`turn`) pohjalla | 4,14 | 8,37 | 11,25 |
  | reuna (`turn-line`) pohjaa vasten | 3,28 | 3,13 | 11,25 |
  | reuna (`turn-line`) korttia vasten | 3,71 | 3,46 | 14,68 |

  Pohja nousee kortin pinnasta saman askeleen kuin muut pehmeät pohjat
  (Päivä 1,13, kun `accent-soft` on 1,17, `ok-soft` 1,14 ja `err-soft` 1,11;
  Yö 1,10, kun muut ovat 1,23, 1,10 ja 1,10). Päivän `turn` jää pohjalla alle
  tekstin rajan (4,14), joten varoituksen otsikko on `ink` eikä sävyn väri.
- **Valittu** on `accent-line`-reuna ja `accent-soft`-pohja; äänivalitsimen
  ruudun tuplareuna (reuna ja `inset`-varjo) poistuu.
- **Huomio** on pelkkä `accent-line`-reuna: etusivun uusi vastaus, yhteisen
  keskustelun pyyntö, selaimen pyyntö ja ohjaus. Selainkortin koristeellinen
  sivuraita poistuu, ja täysvärinen `accent`-reuna vaihtuu `accent-line`ksi.
- **Upotettu** on yksi `sunken`.
- **Tyhjä tila** ei ole kierroksessa.

### Mitä aidot kontrollit näyttivät (muutokset ehdotukseen)

- **`Surface` tarvitsee `divided`-valinnan.** Asetuskortin rivien väliviivat
  ja kulmien leikkaus tulevat nyt `.s-card`ista. Ilman niitä rivit sulavat
  yhteen, joten `pad="none"`-pinta saa valinnan, joka piirtää
  `line-soft`-viivan lasten väliin.
- **Neutraalin `Callout`in reuna on `line-strong`**, ei `line` kuten
  kierroksella 1: laatikko kantaa tilaa ja sen pohja on lähes kortin värinen,
  joten reunan pitää yltää 3:1:een kuten `WarningBanner`issa nyt.
- **Toiminto siirtyy oikeaan reunaan.** `InlineNotice`n painike on nyt tekstin
  alla; `Callout`issa se on oikealla kuten `WarningBanner`issa ja puhelimessa
  tekstin alla. Laatikko madaltuu selvästi.
- **Painike toimii sävypohjalla.** Toissijainen `ControlButton` erottuu
  varoituksen pohjalla kaikissa kolmessa teemassa ja muilla sävyillä Päivässä
  ilman omaa varianttia; muut sävyt Yössä ja korkeassa kontrastissa on
  katsottu vain yksirivisinä ilman painiketta.

### Mikä ei vielä sovi (merkitty sivulla)

- **Odottava etusivukortti.** Tuotannossa Odottaa sinua -kortilla on aksentin
  reuna, vaikka vastaus on nähty. Ehdotuksessa se on tavallinen kortti, ja
  vain uusi vastaus tai kysymys on `attention`.
- **Linkkikortti (`LinkCard`).** Katkoviiva ja aksentti kertovat viestin
  odottavan päätöstä. `Surface`lla ei ole odottavaa tilaa, joten ehdotuksessa
  kortti näyttää lainaukselta.
- **Kortin sisäinen huomautuskaista** (Gitean Vain luku -rivi). Se on kortin
  alareunan levyinen kaista; `Callout`ina se on laatikko laatikossa.
- **Lomakkeen virhelista (`FormErrorSummary`).** Otsikko on `h2` sivun
  otsikkokoossa ja reuna `ink`; paikallaan piirrettynä otsikko jää liian
  suureksi, joten se tarvitsee `Callout`in oman otsikon.

Lisäksi rivien huomautuksissa: keskustelun sisäiset kortit käyttävät nyt
reunaa `line-strong` ja muut `line`; työntekijän päätteen runko on kortin osa
eikä upotettu `Surface`; `EditorReplaceNote` on nimestään huolimatta kortti
(otsake, sulkupainike, lista, päätoiminto) ja siksi `Surface`; editorin
tallennusvirhe on neutraali kelluva pinta, vaikka sisältö on virhe.

### Suositus

Ota `Surface` (taso card, sunken tai floating; täyte card, row tai none; tila
selected tai attention; `divided`) ja `Callout` (neutral, info, ok, warning,
danger; enintään yksi toiminto oikealla) käyttöön tällaisinaan ja lisää
`--ah-turn-soft` yllä olevilla arvoilla. Aidoilla kontrolleilla 39 rivistä
neljä on merkitty sopimattomiksi, ja ne ratkeavat alla olevilla vastauksilla
ilman uusia komponentteja. Siirto kannattaa aloittaa
huomautuksista (`InlineNotice` → `Callout`, varoitussävy myös
`WarningBanner`iin), koska siellä ero on suurin ja varoitus saa vihdoin oman
sävynsä; kortit siirtyvät alue kerrallaan labin vertailulla.

### Kysymykset Jarille

1. **Keskustelun korttien reuna.** `SharedCard`, Selain nyt -kortti ja
   työntekijän pääte käyttävät reunaa `line-strong`, vuoron muutokset ja kaikki
   muut kortit reunaa `line`. Suositus: kaikki kortit `line`; vahvempi reuna
   jää tilaa kantaville laatikoille (`Callout`, valittu, huomio).
2. **Odottava pinta.** Saako `Surface` kolmannen tilan `pending`
   (katkoviivareuna), jota linkkikortti käyttäisi? Suositus: kyllä, koska
   design.md käyttää katkoviivaa jo odottavalle ja epävarmalle (Odottaa Pi:tä
   -kupla, epävarma lähetys), ja ilman sitä linkkikortti jää omaksi
   laatikokseen.
3. **Huomautus kortin sisällä.** Suositus: kortin sisäinen kaista ei ole
   `Callout` vaan tilarivi (selvityksen ehdotus 6), ja se jää ennalleen siihen
   asti. `Callout` on aina oma laatikkonsa sisällön seassa.
4. **Odottava etusivukortti.** Suositus: tavallinen kortti. design.md:n
   mukaan huomio on uusi vastaus tai kysymys, ja jos jokainen odottava kortti
   saa aksentin, lähes kaikki etusivun kortit ovat korostettuja.
5. **Kulma.** Pienet ruudut ja kelluvat ilmoitukset (äänivalitsimen ruutu,
   editorin ilmoitus) ovat nyt 8 px, ehdotuksessa kortin 10 px. Hyväksytkö,
   vai saako `Surface` pienen koon 8 px:n kulmalla?

### Tarkistukset ja evidenssi

`node design-system/prototypes/check-round.mjs rounds/2026-12-01-pinnat-ja-huomautukset-2 --out <hakemisto>`
meni läpi: kolme valitsimen tilaa Päivässä ja Yössä leveyksillä 1440 ja 390,
76 kaappausta, valitsin näkyvissä ja vaihtuu, jokaisen ryhmän hyppypainike
toimii, ei vaakavieritystä, ei ulkoisia pyyntöjä, konsoli puhdas. Sivu
kirjoittaa itse konsolivirheen, jos näkymä ei piirry, rivin laatikkoa ei
löydy tai `--ah-turn-soft`in kontrastipari jää alle rajansa, joten nekin ovat
tarkistuksessa. Sivun vieritys rullalla varmistettiin erikseen molemmilla
leveyksillä. Korkea kontrasti katsottiin token-osiosta, ei koko sivulta.
Kuvakaappaukset ovat versionhallinnan ulkopuolella:
`/var/tmp/agent-keep/design-instructions-quality/pinnat-2/`. Tuotantokoodi ei
muuttunut.

Review: oma läpikäynti lopullisesta diffistä ja kuvista. Muutos on yksi
prototyyppikierros ja tämä issue; istuntoihin, sopimukseen, daemonin tilaan
tai valtuutusrajoihin ei kosketa, joten riippumatonta mallikatselmusta ei
tarvittu eikä ajettu.

### Decisions for later review (pinnat 2)

- **Valitsin Rinnakkain / Nyt / Ehdotus.** Kierroksella 1 ei ollut valitsinta.
  Vaihtoehtona oli pitää oma `check.mjs` ilman valitsinta. Yhteinen
  `check-round.mjs` vaatii valitsimen, ja kirjasinasteikon kierros käytti
  samaa kolmen tilan mallia, joten rinnakkaisesitys on oletus ja kaksi muuta
  tilaa näyttävät kummankin kopion yksin.
- **Laatikko vaihdetaan paikallaan.** Vaihtoehtona oli rakentaa jokainen
  kortti uudelleen ehdotetun komponentin sisään. Silloin sisältö olisi
  jäljitelmä; nyt toinen kopio on sama tuotantokomponentti, ja vain laatikon
  pohja, reuna, kulma, täyte ja varjo korvataan. Yhteisten huomautusten
  rinnalla on ehdotettu `Callout`-komponentti, koska sen rakenne (merkki,
  toiminto oikealla) on osa ehdotusta.
- **39 riviä, ei kierroksen 1 kaikkia 72 näytettä.** Mukana on jokaisesta
  ryhmästä ne laatikot, joilla on oma komponentti ja kontrolleja; saman
  säännön toistot ja pelkät tekstilaatikot jäivät pois, koska kierros 1
  näyttää ne jo.
- **Yhdeksän riviä tuotannon luokilla.** Selityskortti, äänivalitsimen ruutu,
  editorin ja päätteen ilmoitukset, työntekijän pääte ja riskialttiin
  ominaisuuden varoitus vaatisivat elävän hostin tai avoimen valintaikkunan.
  Työntekijän näkymän story jäi pois, koska se tuo etäselaimen katselimen,
  jota yhteinen rakentaja ei tynkää.
- **`divided` ja neutraalin `Callout`in `line-strong`** lisättiin ehdotukseen
  ilman kysymistä, koska ilman niitä ehdotus olisi näkyvästi huonompi kuin
  nykytila (rivit ilman väliviivoja, tilalaatikko ilman erottuvaa reunaa).
- **`--ah-turn-soft`in arvot** valittiin muiden pehmeiden pohjien askeleen ja
  kontrastirajojen mukaan. Vaihtoehto oli kierroksen 1 sekoitus (`turn` 9 %
  pinnalla), joka ei anna arvoa korkealle kontrastille eikä ole token.
- **Pitkät asetusnäkymät on leikattu** (kokeelliset ominaisuudet, yhteydet),
  koska ne jatkuvat samanlaisina ja veivät kaksi kolmasosaa sivusta.

## Katkaisukohdat, kierros 1

Kierros `design-system/prototypes/rounds/2026-12-01-katkaisukohdat-1/` näyttää
`breakpoints.md`:n nimeämät vaikeat kohdat ennen toteutusta. Sivulla on yksi
näkymä: viisi kohtaa, joissa tuotannon komponentit ja tuotannon CSS piirtyvät
tarkan kokoisiin kehyksiin kahdesti, vasemmalla tuotanto ja oikealla ehdotettu
sääntö. Sivu mittaa kehykset itse ja merkitsee punaisella kehyksellä ja
numerolla kohdat, jotka eivät täytä mittaansa. Rakennus:
`node design-system/prototypes/rounds/2026-12-01-katkaisukohdat-1/build.mjs`,
tulos `design-system/prototypes/dist/2026-12-01-katkaisukohdat-1/offline.html`.

- **Nyt**: asettelu kysyy ikkunan leveyttä (800, 760, 700 ja 600 px), ja
  paneelin leveys lasketaan ikkunasta, vaikka navigaatio vie siitä osan.
- **Ehdotus**: 800 px on vain kehyksen raja (navigaatio, yläpalkki, koko
  näytön valikot). Paneelit, kortit ja laatat katsovat omaa palstaansa:
  näkymä 320 + 360, editori 560 + 320, kortit yhteen palstaan alle 760.
- **Vaihtoehto** (vain kohdassa 1, 1024 px): navigaatio kapenee itse 52 px:n
  kaistaksi paneelin ajaksi.

Valitsin vaihtaa Rinnakkain-, Nyt- ja Ehdotus-näkymän välillä; kaksi
jälkimmäistä näyttävät yhden puolen täydessä koossa.

### Mitä sivu mittaa

Seitsemän kohtaa on rikki nyt, ei yhtään ehdotuksessa.

| Kohta | Kehys | Nyt | Ehdotus |
| --- | --- | --- | --- |
| 1. Näkymä, navigaatio auki | 820 × 700 | näkymä peittää keskustelun (jako 524 px) | sama |
| | 1024 × 768 | **keskustelu 215 px** (vähintään 360), näkymä 512 | keskustelu 360, näkymä 367 |
| | 1100 × 768 | **keskustelu 253 px**, näkymä 550 | keskustelu 360, näkymä 443 |
| 2. Editori, navigaatio auki | 1024 × 768 | **editori 287 px** (tavoite 560), keskustelu 440 | yksi pinta kerrallaan: editori 687 px ja keskustelun kaista |
| | 1280 × 800 | **editori 483 px**, keskustelu 440 | editori 560, keskustelu 363 |
| 3. Vaakapuhelin | 844 × 390, editori | **editori 227 px**, keskustelu 320 | yksi pinta kerrallaan |
| | 740 × 360, editori | pino: editori 235 px, **keskustelusta näkyy 125 px** (vähintään 330) | yksi pinta kerrallaan |
| | 844 × 390, näkymä | näkymä peittää keskustelun | sama |
| 4. Valikot | 720 × 800, tilivalikko | laatikko ja sen päällä 296 px:n ankkuroitu valikko | laatikko ja alalaidan arkki |
| | 780 × 700, mallin valinta | 400 px:n ankkuroitu valikko kentän yllä | alalaidan arkki koko leveydellä |
| 5. Kortit ja laatat | 1024 × 768, etusivu | kaksi palstaa 646 px:n alueella, **otsikko rivittyy** | yksi palsta |
| | 690 × 768, etusivu | yksi palsta 654 px:n alueella | sama |
| | 1280 × 800 ja 860 × 760, äänet | 5 ja 3 laattaa rinnakkain | sama tulos ilman kolmea ikkunarajaa |

Havainnot, jotka eivät näy pelkistä luvuista:

- **Näkymäpaneelin vika on laskennassa, ei rajassa.** Näkymän oma 680 px:n
  ehto katsoo jo jakoa ja toimii (820 px ja vaakapuhelin). Vika on, että
  leveys ja sen yläraja lasketaan ikkunasta: 1024 px:n ikkunassa näkymä saa
  puolet ikkunasta (512 px), vaikka jaossa on vain 728 px. Kun sama kaava saa
  jaon oman leveyden, molemmat mahtuvat. Jakajan 1 px pitää laskea mukaan,
  muuten keskustelu jää 359 px:ään.
- **Editori on sama vika pahempana**, koska sen tarve on 880 px. Navigaatio
  auki se täyttyy vasta noin 1240 px:n ikkunassa, joten tavallinen kannettava
  (1280 px) on rajalla ja 1024 px selvästi alle.
- **Yksi pinta kerrallaan käyttää tuotannon omaa kaistaa.** Editoripuoli on
  tuotannon nykyinen tila, jossa keskustelu on piilotettu reunan kaistaan;
  ehdotus lisää vain saman kaistan toiseen suuntaan (keskustelusta takaisin
  editoriin). Kehyksessä sitä voi kokeilla.
- **Valikoissa mikään ei ole rikki nyt.** Tilivalikko ja mallin valinta
  mahtuvat ja toimivat 700–800 px:ssä ankkuroituina. Ero on yhtenäisyys:
  ehdotuksessa kaikki, mikä on laatikon kanssa samassa kehyksessä, on arkki.
  Mallin valinnassa arkki peittää kirjoituskentän leveämmin kuin nykyinen
  valikko.
- **Äänilaatoissa ei löytynyt näkyvää vikaa.** Asetusten palsta on aina
  vähintään noin 507 px, joten 1100/900/600 px:n porras osuu kohdalleen.
  Laattojen oma ruudukko (vähintään 132 px laatta) antaa saman tuloksen
  kolmella säännöllä vähemmän; se on siivous, ei korjaus.

### Suositus

Toteuta ehdotus kahdessa osassa, joista ensimmäinen korjaa näkyvät viat:

1. **Jaot mittaavat itsensä** (kohdat 1–3): näkymän ja editorin leveys ja
   rajat lasketaan jaon omasta leveydestä jakajan pikseli mukaan lukien, ja
   editori näyttää yhden pinnan kerrallaan, kun jako on alle 880 px. Pino jää
   kapeaan ja riittävän korkeaan ikkunaan (leveys enintään 800 ja korkeus yli
   600 px), jossa sen vähimmäiskorkeudet mahtuvat.
2. **Korttialue kysyy omaa leveyttään** (kohta 5): etusivun kortit yhteen
   palstaan alle 760 px:n alueella, kuten työtilasivu jo tekee.

Valikoiden siirto 800 px:ään ja äänilaattojen ruudukko ovat yhtenäistämistä,
joiden puolesta sivu ei näytä vikaa. Tilivalikon siirtäisin (laatikko ja arkki
kuuluvat yhteen, ja 701–800 px on nyt ainoa väli, jossa laatikon päälle
aukeaa ankkuroitu valikko). Mallin valinnan jättäisin 760 px:ään, kunnes
jokin muu syy siirtää sen: nykyinen valikko on tässä välissä parempi kuin
arkki. Navigaation automaattista kapenemista (Vaihtoehto) en ottaisi mukaan
ensimmäiseen toteutukseen: ehdotus korjaa saman ilman, että kehys muuttuu
käyttäjän tekemättä mitään.

### Kysymykset Jarille

1. **Editori alle 880 px:n jaossa.** Hyväksytkö yhden pinnan kerrallaan
   (editori, ja keskustelu reunan kaistasta) myös työpöydällä, eli 1024 px:n
   ikkunassa navigaatio auki editori peittää keskustelun? Vaihtoehto on pitää
   molemmat näkyvissä ja antaa editorin olla kapeampi kuin 560 px.
2. **Navigaation kapeneminen paneelin ajaksi.** Pitäisikö navigaation
   kaventua itse, kun näkymä tai editori avataan eikä tila riitä (kohdan 1
   kolmas kehys)? Silloin 1024 px:ssä näkymä pitää puolen ikkunan leveytensä
   ja keskustelu saa 459 px. Hinta on, että kehys muuttuu avaamisesta, ja
   paluu vaatii säännön (palaako navigaatio, kun paneeli suljetaan).
3. **Vaakapuhelin, jonka leveys ylittää 800 px.** 844 × 390 saa nyt
   työpöydän kehyksen ja 296 px:n navigaation, ja sisällölle jää 548 px.
   Ehdotus ei muuta tätä (matala ikkuna ei yksin vaihda navigaation tilaa).
   Riittääkö se, vai pitäisikö matalan ikkunan (korkeus enintään 600 px)
   saada laatikko leveydestä riippumatta?
4. **Tilivalikko 701–800 px:ssä.** Siirretäänkö arkin raja 700 px:stä
   800 px:ään, jolloin arkki ja laatikko vaihtuvat samassa kohdassa?
5. **Mallin valinta ja muut 760 px:n valikot.** Siirretäänkö nekin 800 px:ään
   yhtenäisyyden vuoksi, vaikka arkki peittää kirjoituskentän leveämmin, vai
   jäävätkö ne nykyiselleen?
6. **Korttien raja.** Onko 760 px oikea kohta etusivun korteille? Kehyksessä
   646 px:n alueella kaksi palstaa rivittää pitkän otsikon, yksi palsta ei.

### Tarkistukset ja evidenssi

`node check.mjs <offline.html> <out>` meni läpi Päivässä ja Yössä leveyksillä
1440 ja 390 (618 tarkistusta): suuntarivit, yhteinen valitsin ja sen kolme
tilaa, jokaisen 29 kehyksen tarkka koko ja mittaukset, kehys vastaa omalla
koollaan (laatikko ja puhelimen palkki 800 px:ssä ja alle, navigaatio sen
yli), yllä olevat seitsemän rikkoutumaa ja niiden puuttuminen ehdotuksesta,
valikoiden muoto kummallakin puolella, yhden pinnan vaihto keskusteluun ja
takaisin, navigaation sulkeminen kehyksessä, teeman vaihto, ei vaakavieritystä,
ei ulkoisia pyyntöjä ja konsoli puhdas. Kuvakaappaukset ovat versionhallinnan
ulkopuolella: `/var/tmp/agent-keep/design-instructions-quality/katkaisukohdat-1/`.
Tuotantokoodi ei muuttunut. Muutos on prototyyppikierros ja dokumentti eikä
koske sessioita, sopimusta, daemonin tilaa tai auktoriteettirajaa, joten
katselmointi oli oma läpikäynti kuvakaappauksista ja tarkistuksen tuloksista
ilman riippumatonta mallireviewtä.

### Decisions for later review (katkaisukohdat 1)

- **Yksi näkymä, vertailu rinnakkain, valitsin vaihtaa vain näkymää.**
  Vaihtoehtona oli kolme suuntaa valitsimen takana. Toimeksianto pyysi
  tuotannon ja ehdotuksen rinnakkain, joten valitsin näyttää molemmat, vain
  tuotannon tai vain ehdotuksen, kuten kirjasinasteikon kierros.
- **Kehykset ilman iframea, mediakyselyt luokkina.** Vaihtoehtona oli käsin
  kirjoitettu kopio kustakin tilasta. Rakennus muuttaa tuotannon kokoa
  kysyvät mediakyselyt kehyksen juuren luokiksi ja kehys vastaa
  `matchMedia`- ja `innerWidth`-kysymyksiin, jolloin sama tuotannon CSS ja
  samat komponentit piirtyvät jokaiseen kokoon. Kehys ei ole oikea ikkuna:
  näppäimistö, turva-alueet ja kosketus eivät ole mukana.
- **Pienennetyt kehykset.** Kaksi 1024 px:n kehystä ei mahdu rinnakkain, joten
  Rinnakkain-näkymä pienentää parin ja kertoo sen; mitat ovat kehyksen omia
  pikseleitä. Vaihtoehtona oli vaakavieritys, joka olisi piilottanut
  ehdotuksen oletusnäkymästä.
- **Näkymän sisältö on piirretty paikalleen.** Tuotannossa se on eristetty
  kehys; kierroksessa ei saa olla iframeja, ja vertailu koskee jaon leveyksiä.
- **Editorin fallback on yksi pinta, pino jää korkeaan kapeaan ikkunaan.**
  `breakpoints.md` jätti fallbackin auki. Vaihtoehdot olivat pino kaikkialla
  alle 880 px:n jaossa tai editorin päästäminen alle 560 px:n. Yksi pinta
  käyttää tuotannon omaa kaistaa eikä vaadi uutta komponenttia.
- **Lomakerivit eivät ole kehyksissä.** Asetusten rivit, joilla on 600 px:n
  ikkunasääntö (koodipalveluiden oikeudet, vaaralliset toiminnot,
  integraatiot), tarvitsevat hostin tietoja, joita kierroksessa ei ole.
  Asetusten palsta on lisäksi aina vähintään noin 507 px leveä tai koko
  ikkunan levyinen, joten näkyvää vikaa ei löytynyt äänilaatoistakaan.
  520 px:n rivisääntö jää siksi näyttämättä ja arvioitavaksi toteutuksen
  yhteydessä oikealla datalla.
- **Mittarit.** Näkymän ja editorin rajat ovat tuotannon omat vakiot
  (320, 360, 560, 320, pinon 235 ja 330). Kortin rikkoutuman mittari on
  otsikon rivittyminen, koska korteille ei ole sovittua vähimmäisleveyttä.
- **Äänilaattojen 132 px ja jakajan 1 px** ovat kierroksen omia arvoja:
  ensimmäinen on nykyisen 600 px:n säännön laatan vähimmäiskorkeus käytettynä
  leveytenä, jälkimmäinen mitattu paneelin reunaviiva.
- **Ajon päätökset.** Vanhemmalta ajolta ei kysytty mitään, eikä
  timeout-oletuksella tehty päätöksiä.

### Vieritys Habitatin näkymänä (korjaus 2.12.2026)

Sivu ei vierinyt, joten sitä ei voinut arvioida. Syy on sama kuin
kirjasinasteikon kierroksessa (alla "Type-scale prototype document
scrolling"): tuotannon sääntö `html/body:has(.ah-app-shell .ah-rail)` lukitsee
molemmat juuret ikkunan korkuisiksi (`height: 100%; overflow: hidden`), ja
kehyksissä on tuotannon kuori navigaatioineen. Dokumentin korkeus oli
tarkalleen ikkunan korkeus (900 / 900), myös ilman Habitatin kehystä. Vika ei
ole yhteisessä prototyyppikirjastossa: sääntö tulee tuotannon CSS:stä, jonka
vain omalla `build.mjs`:llä rakennettu kierros tuo sivulle.

Kierroksen `round.css` pitää nyt molemmat juuret normaalissa virrassa ja
antaa `html`:n vieriä, myös silloin kun kehyksessä avattu react-aria-ikkuna
lukitsee `html`:n. Tuotannon CSS ja yhteinen kirjasto eivät muuttuneet.
Sääntö on kirjattu `design-system/prototypes/AGENTS.md`:ään, koska sama vika
tuli kahdessa kierroksessa peräkkäin.

`check.mjs` tarkistaa vierityksen jokaisessa neljässä tilassa (Päivä ja Yö,
1440 × 900 ja 390 × 844) sekä päätasolla että Habitatin näkymää vastaavassa
`sandbox="allow-scripts"`-kehyksessä: dokumentti on ikkunaa korkeampi, rulla
ja kosketus vierittävät sitä sivun omasta reunuksesta, rulla pääsee loppuun ja
viimeinen mittausrivi on silloin näkyvissä. Tarkistus kaatui ennen korjausta
ensimmäiseen kohtaan ja menee nyt läpi: **678 tarkistusta**. Kuvat (alku ja
loppu kustakin tilasta):
`/var/tmp/agent-keep/design-instructions-quality/katkaisukohdat-1-scroll/`.

Mitä tarkistus ei kata: rulla kehyksen päällä vierittää ensin kehyksen omaa
vieritettävää sisältöä (keskustelu, asetukset) ja siirtyy sivulle vasta sen
loputtua, kuten selaimessa aina. Puhelinleveydessä kehykset ovat noin 5 px
sivun palstaa leveämmät, koska sovitus laskee leveyden ennen vierityspalkin
tilaa; tämä oli jo ennen korjausta eikä aiheuta vaakavieritystä.

## Kirjasinasteikko, toteutus

Tuotannon alle meta-kokoiset tekstit, monospace-tunnisteet ja labelit
nostettiin `--ah-size-meta`-tokeniin, myös `font`-lyhenteistä. Label- ja
inline-kontrollitoken ovat saman tokenin aliaksia. Suhteellisille
pienennyksille lisättiin meta-alaraja. Päätteen numerona tarvitsema koko
luetaan sen CSS-isännän lasketusta koosta, joten puhelimen päätekin seuraa
asteikkoa. Rivi- ja välimitat sekä merkkien muodot säilyvät.

Inventaarion lajittelu ei ollut auktoriteetti: `.ah-place-tile` sisältää
luettavia nimiä, jotka nostettiin; sen sijaan useita laskuripillereitä,
askelnumeroita, kysymysmerkkiympyrä ja OH-kirjainlaatta puuttui merkkilistalta.
Ne säilyttävät vanhan kokonsa. Sanalliset merkit (esimerkiksi kutsun tila)
ovat tekstiä, vaikka niillä on tausta. Pi-kirjautumisen ympyränumero
irrotettiin label-tokenista, jotta tokenin nosto ei suurenna sitä.

`web/src/test/typeScale.test.ts` tarkistaa tuotannon CSS:n ja inline-koot,
myös lyhenteet, tokenien aliakset, eri tiedostojen ja inline-tyylien
kontrollikokojen ylikirjoitukset sekä suhteelliset pienennykset. Merkit ovat
tiedosto- ja valitsinkohtainen sallittujen lista; kuvakkeen yhteydessä
piilotettu label saa vain nollakoon. Tuntematon dynaaminen tekstikoko ei
mene läpi huomaamatta. PostCSS on nyt suora testiriippuvuus; sama versio oli
jo Viten mukana lukossa, eikä paketteja lisätty riippuvuuspuuhun.
`design.md` ja typografian ohjekortti kertovat saman alarajan.

Kapean editorijaon tarkistus löysi aidon kahden pikselin päällekkäisyyden:
Tiedosto-painike päättyi kohtaan 1080 ja Ohjaa alkoi kohdasta 1078. Rivin
olemassa oleva kuvaketila piilottaa nyt myös toimintatavan sanan, ei vain
aputoimintojen sanoja. Kuvake, saavutettava nimi ja vihje säilyvät; osumapinta
saa saman minimileveyden kuin muut rivin kuvakepainikkeet. Päätteen
vain-luku-tunniste ei enää kutistu tekstinsä alle. Editorin tavalliset
puurivit pysyivät labissa 32 px:n korkuisina ilman uutta kiinteää korkeutta.

### Tarkistukset

Tarkistettu toteutus: `10b00e1734e9efb62ed93c3073d7ce86ca13e029`
(ennen mainin päälle uudelleenpeluuta
`f717310082c86e266967aa03b46c7aac8700f1ed`). Tuotannon web- ja design-tiedostot
ovat identtiset ennen ja jälkeen; tämän dokumentin rinnakkaisten
prototyyppikierrosten lisäykset säilytettiin.
Selainajoissa `umask 077`, `OH_PORT_BASE=23400`, `OH_BROWSER_WORKERS=2`
ja `OH_LAB_WORKERS=2`. Kohdennetun ajon komento oli
`timeout 1800 ./scripts/test-focused.sh --area browser`, jokaiselle
seuraavista oma `--spec <nimi>.spec.ts`:

```text
design-system, lab-sidebar-default, lab-adaptive-rail, switcher-search,
multiplayer, turn-changes, next-waiting-row, composer-geometry,
lab-composer-narrow-row, dictation-bar, lab-git-status, browser-terminal,
status-bell, worker-view, integrations, server-integrations,
microsoft-shared-setup, settings-experimental, account-keys, lab-onboarding,
site-ai-key, clone-page, lab-workspace-icon-setting,
lab-workspace-icon-suggestions, rail-icons-quiet, lab-filetree,
lab-browser-editor, lab-workspace-page, settings-width-sweep,
settings-breakpoint, phone-composer-keyboard, lab-asset-row-alignment,
lab-type-scale, own-machines, process-tray
```

Toistoajo oli `npx playwright test --config playwright.lab.config.ts
 tests/lab-type-scale.spec.ts tests/lab-composer-narrow-row.spec.ts
 --repeat-each 3` hakemistossa `web/`, 480 s:n timeoutilla, omalla
scratch-hakemistolla ja sen leasella; `OH_REPLY_DELAY_MS=60`.

- `timeout 180 ./scripts/test-focused.sh --area web`: **278 tiedostoa,
  2 379 testiä läpi**, mukaan lukien lähdetarkistuksen 20 tapausta;
  myös Biome ja TypeScript läpi (`web-complete.log`). Uudelleenpeluun
  jälkeinen koko web-tarkistus antoi saman tuloksen (`web-rebased.log`).
- 35 nimetyn specin kohdennettu ajo: **131 tavallista ja 47 labitapausta
  läpi**, neljä tarkoituksella ohitettua kuva-only-tapausta. Yksi ennestään
  epävakaa sanelurivin tapaus epäonnistui; koko `dictation-bar.spec.ts`:n
  erillinen uusinta oli **5/5 läpi** (`dictation-retry.log`). Kaikki valitut
  tapaukset ovat näin läpäisseet viimeisimmän oman ajonsa, mutta ensiajon
  virhettä ei ole peitetty: se toistui myös muuttamattomalla pohjakommitilla
  ja kirjattiin unlaned-intakeen `dictation-phone-geometry-flake`.
- `lab-type-scale.spec.ts` sekä `lab-composer-narrow-row.spec.ts`,
  `--repeat-each 3`, kaksi workeria ja 0–60 ms vastausviive: **27/27 läpi**
  (`repeat.log`). Vertailu kattaa 2/3/4 tasoa, 1440/390 px, lasketun
  minimikoon, katkeamattomat sanat ja viimeisen sarakkeen saavutettavuuden.
  Kirjoitusrivi kattaa 1280/1440 px:n kapeimman editorijaon ja 390 px:n
  puhelimen. Viimeinen kolmisarakkeisen taulukon leveyden täsmennys on
  mukana tässä toistoajossa ja lopullisissa kuvissa. Uudelleenpeluun jälkeen
  samat kaksi spec-tiedostoa ajettiin vielä `test-focused.sh --area browser`
  -kautta: **9/9 läpi**, kaksi workeria (`browser-rebased.log`).
- Alkuajoissa havaittu kirjoitusrivin aito päällekkäisyys korjattiin yllä.
  Katalogin Vite-moduulilataus epäonnistui yhdessä väliajossa; paikallisen
  Vite-välimuistin poiston jälkeen kaikki `design-system.spec.ts`:n
  varsinaiset tapaukset läpäisivät. Yksittäinen työtilan piilotuksen
  reload-odotus ei toistunut pohjakommitilla eikä viimeisessä labiajossa.
  Epäonnistuneet lokit säilyvät `browser.log`/`browser-final.log`-tiedostoissa.
- `python3 scripts/validate-project-view.py`, `issuectl doctor --json` ja
  `git diff --check`: läpi.
- Synteettisen labin kuvakaappaukset ja staattiset HTML-parit:
  `/var/tmp/agent-keep/design-instructions-quality/type-scale/visual-final/`.
  21 näkymää; kaappaaja `web/lab/capture-type-scale.mjs`. Kapeimman
  kirjoitusrivin lisäkuva on `narrow-probe.png` HTML-parinsa kanssa
  vanhemmassa hakemistossa. Lokit ja katselmoinnit saman
  evidenssihakemiston vanhemmassa. Sivupalkki leveänä ja suljettuna,
  keskustelu ja kirjoitusrivi 390 px:ssä, editorijako sekä asetukset ja
  tasotaulukot katsottiin kuvista. Mitatuissa näkymissä sivu ei levennyt
  ikkunaa leveämmäksi, ja jäljelle jääneet näkyvät alle-meta-koot olivat
  sallittuja merkkejä. Puhelimen tumma teema katsottiin erikseen.
  Samassa kapeimmassa editorijaossa havaittu live-tilarivin kellon
  leikkautuminen toistettiin myös muuttamattomalla pohjakommitilla;
  erillinen unlaned-intake `narrow-live-status-clips-timer`, ei tämän
  fonttinoston regressio.
- Ei live-asennuksen tarkistusta, koko selainsarjaa tai clean gatea:
  kyse on tuotantokomponenteista synteettisellä hostilla. Oikeaa
  mikrofoni-/palveluyhteyttä tai fyysistä puhelinta ei käytetty.

Katselmointi: oma lähde- ja kuvakatselmointi sekä kohdennettu riippumaton
`claude-fable-5-2`. Merkkiluokittelua, ohjekorttia ja lähdetarkistuksen
alias-/inline-aukkoja koskevat löydökset vahvistettiin ja korjattiin;
jatkokatselmoinnin eri tiedostojen ylikirjoitusaukko sai oman regression.
Dropboxin kolmisarakkeinen vertailu lisättiin sekä kuva- että selaintarkistukseen.
Viimeinen rajattu korjauskatselmointi ei löytänyt toiminnallista virhettä;
malli tarkisti lähteet ja lähdetestin, ei selainta. Ei muutoksia istuntoihin,
sopimukseen, daemonin tilaan tai valtuusrajoihin.

### Decisions for later review (kirjasinasteikon toteutus)

- **Merkkilista perustuu sisältöön ja muotoon, ei kierroksen heuristiikkaan.**
  Vaihtoehto oli säilyttää vain inventaarion 23 kohtaa. Se olisi suurentanut
  laskureita mutta jättänyt sivupalkin oikeita nimiä liian pieniksi.
- **Suhteelliset koot ja pääte kuuluvat samaan minimiin.** Kierros ei laskenut
  `em`-pienennyksiä eikä päätteen numeromuotoista asetusta. Niiden jättäminen
  ennalleen olisi silti jättänyt luettavaa tekstiä alarajan alle.
- **Pitkät tasotaulukot vierivät puhelimessa vaakaan.** Neljän tason taulukon
  minimileveys on 38 em ja kolmen 36 em; kahden tason taulukko mahtuu edelleen
  kokonaan ja antaa rivin nimelle 40 %. Vaihtoehtona oli katkoa pitkiä sanoja
  pieniksi palasiksi tai rakentaa toinen mobiilitaulukko. Nykyinen vieritys
  säilyttää taulukon rakenteen ja luettavuuden; viimeinen sarake tarkistetaan
  selaimessa vierittämällä näkyviin.
- **Ohjaa-/jonotustavan label väistyy vain rivin kuvaketilassa.** Vaihtoehdot
  olivat pienentää välejä tai kasvattaa keskustelupaneelin minimileveyttä.
  Nykyinen kuvaketila ratkaisee ahtauden ilman uusia katkaisukohtia,
  komponentteja tai pienempää tekstiä. Tämä koskee jokaista kuvaketilaan
  siirtyvää riviä, myös puhelinta, ei vain editorin kapeinta jakoa.
- **Tiedostopuun korkeutta ei lukittu.** Nykyinen rivitoken mahtuu nostetun
  tekstin ympärille; kiinteä korkeus voisi leikata linkin tai virheen lisärivin.
- Nämä olivat briefin sallimia toteutusvalintoja. Vanhemmalta ei tarvittu
  päätöstä eikä aikakatkaisun oletusta. Issue jää avoimeksi muille osille.

### Live check (kirjasinasteikko)

Kokeile julkaisun jälkeen sivupalkkia leveänä ja suljettuna, asetusten rivejä,
keskustelun metatietoja ja kirjoitusriviä 390 px:n leveydessä sekä kapean
editorin vieressä. Pienten tietojen pitää olla luettavampia; kirjainkuvakkeet
ja laskurit pysyvät ennallaan. Tasotaulukoiden viimeinen sarake löytyy
puhelimella vaakavierityksellä.

## Pinnat ja huomautukset, toteutus

Jarin päätös 2.12.2026: kierroksen 2 ehdotus sellaisenaan, kysymykset 1–4
suosituksen mukaan, ja pieni `Surface` pitää 8 px:n kulman. Tuotantoon tuli
kaksi komponenttia:

- **`Surface`** (`web/src/components/Surface.tsx`): `level` card · sunken ·
  floating, `pad` card · row · none, `state` selected · attention · pending
  (katkoviiva `accent-line`), `divided` ja `size="small"` (8 px). Attribuutit
  ovat nimiavaruudessa (`data-surface`, `data-surface-pad`,
  `data-surface-state` …), koska komponentit käyttävät omaa `data-state`ään
  testeille ja selitystilalle (esim. selainkortin ask/control).
- **`Callout`** (`web/src/components/Callout.tsx`): neutral · info · ok ·
  warning · danger, merkki, otsikko (tarvittaessa `h2`), enintään yksi
  toiminto oikealla ja puhelimessa tekstin alla.
- **`--ah-turn-soft`** kierroksen arvoilla (Päivä `#faf0dc`, Yö `#2a2110`,
  Korkea kontrasti `#2a2000`). `boundaryContrast.test.ts` pitää
  `turn-line`:n omalla pohjallaan sekä tekstin ja merkin pohjalla rajojen
  yläpuolella.

Siirto: ensin huomautukset (`InlineNotice` ja `WarningBannerView` piirtävät
`Callout`illa; `WarningBanner` sai sävyn `warning`, ja raskaan keskustelun
varoitus käyttää sitä; riskialttiin ominaisuuden ja integraatioiden varoitus
`Callout warning`; käyttöönottoasetusten tallennusvirheet ja lomakkeen
virhelista `Callout danger`), sitten kortit alue kerrallaan: asetusten
`.s-card` (41 korttia), kokeelliset ja yhteydet, etusivun ja katsauksen
kortit, keskustelun yhteinen kortti, muutokset, selainkortti ja työntekijän
pääte, lainaus ja linkkikortit (`sunken` + `pending`), tiivistyksen rivi,
selitys-, pääte- ja editorin kelluvat ilmoitukset, äänivalitsimen ruudut
(`small` + `selected`) ja editorin korvausilmoitus (kortti, ei huomautus).
Gitean Vain luku -kaista (`.ig-notice`) jäi kortin tilariviksi (kysymys 3).
Vanhoista luokista poistettiin pohja, reuna, kulma, täyte ja varjo; luokka
jää vain asettelun nimeksi. Pinta-, huomio- ja valintasäännöt tulevat nyt
yhdestä paikasta: kaikki kortit `line`, huomio pelkkä `accent-line`,
selainkortin sivuraita ja äänivalitsimen tuplareuna poistuivat, ja käyttäjää
odottava etusivukortti on tavallinen kortti.

**Selainkortin korkeat painikkeet.** `.ah-tc-head` (TurnChanges) on
`align-items: stretch` ja `.sb-card-head` `center` samalla spesifisyydellä,
joten voittaja riippui tyylitiedostojen latausjärjestyksestä. Kierroksen
sivulla TurnChanges.css latautui myöhemmin, ja `.sb-card-actions` venyi
monirivisen pyyntötekstin korkuiseksi. Painikerivi keskittää nyt itsensä
(`align-self` ja `align-items: center`) järjestyksestä riippumatta.
Mittaus kierroksen sivulla tuotantokomponenteilla: painikkeet 26 px
työpöydällä ja 32 px puhelimella kaikissa kolmessa teemassa. Sama
järjestysriippuvuus löytyi riippumattomassa katselmuksessa
`WarningBanner`in sivunauhasta, ja se korjattiin samalla tavalla.

`design.md` sai luvun *Pinnat ja huomautukset* (komponentit, kumpaa
käytetään milloin, kulma koon mukaan, varoitussävy), ja *Varoitus*-kohta
kertoo viidennen sävyn. Storybookissa on *Production/Surface and Callout*
ja `WarningBanner`in Warning-story.

### Tarkistukset (pinnat ja huomautukset)

- `npx vitest run src` (web): 276 tiedostoa, 2 376 testiä läpi, mukana uusi
  `Surface.test.tsx` ja laajennettu `boundaryContrast.test.ts`; `tsc` ja
  Biome puhtaat.
- Selainspecit kaikilta siirretyiltä alueilta `OH_BROWSER_WORKERS=3`:
  tavalliset 50 speciä, 366 läpi, 2 ohitettu, 1 kaatui kuormassa
  (`browser-conversation` *warm controlled return*: ylimääräinen
  työtilakuvake-ehdotusten haku; meni yksin ajettuna läpi, ei koske laatikoita).
  Lab-specit 27 speciä: 143 läpi, 1 kaatui kuormassa
  (`lab-onboarding` *cloned GitHub checkout …*: julkaisuotsikkoa ei löytynyt
  ajoissa; meni yksin läpi). `synthetic-demo` omalla asetuksellaan 8/8.
  Viimeisten CSS-korjausten jälkeen uudelleen: status-bell,
  github-connection-warning, recap-resting, storage-breakdown,
  connection-notice (23/23) ja lab-conversation, lab-notices-composer
  (19/19).
- `check-round.mjs` kierroksen 2 sivulle uudelleenrakennettuna: 76 kaappausta
  Päivä/Yö × 1440/390, konsoli puhdas, ei vaakavieritystä. Nyt-sarake näyttää
  tuotannon: mittarin rivit vastaavat ehdotusta (esim. varoitus `turn-soft` ·
  `turn-line` · 8 px · 9/12, kortit `surface` · `line` · 10 px · 12/14,
  linkkikortti katkoviiva `accent-line`). Kierroksen käsin kirjoitetut
  luokkanäytteet (selitys, pääte, äänivalitsin, `.rk-warn`) näyttävät nyt
  laatikottomilta, koska laatikko tulee komponentista.
- Evidenssi: `/var/tmp/agent-keep/design-instructions-quality/surface-callout/`
  (`round/`-kaappaukset ja `measured.json`).
- Review: oma läpikäynti ja yksi kohdennettu riippumaton katselmus
  (`/llm-review`, gpt-6-astra) CSS-kaskadista, saavutettavuudesta,
  attribuuttitörmäyksistä ja codemodista; yksi löydös, korjattu. Istuntoihin,
  sopimukseen, daemonin tilaan tai valtuutukseen ei kosketa.

### Decisions for later review (pinnat ja huomautukset)

- **`pending`-tilan väri on katkoviivainen `accent-line`.** Vaihtoehto oli
  `line-strong` kuten Odottaa Pi:tä -kuplassa. Linkkikortin aksentti kertoi
  jo, että viesti odottaa päätöstä, ja tilan reunaviivan pitää yltää 3:1:een.
- **Vanha luokka jää elementtiin asettelun nimeksi** (`s-card`, `ah-notice`,
  `ah-warning` …). Vaihtoehto oli poistaa ne ja kirjoittaa testit ja
  jälkeläissäännöt uusiin valitsimiin; luokat nimeävät nyt vain sisällön
  paikan, eivätkä enää piirrä laatikkoa, ja testit ja selitystila löytävät
  elementit ennallaan.
- **`InlineNotice` jäi `Action`-mallin sovittimeksi `Callout`in päälle**
  eikä 45 kutsukohtaa kirjoitettu suoraan `Callout`iksi: toimintojen
  saatavuus ja ongelmalohko pysyvät yhdessä paikassa. Lähtijärivin kaksi
  toimintoa mahtuvat samaan toimintopaikkaan.
- **Vain raskaan keskustelun varoitus vaihtui sävyyn `warning`.** GitHubin
  yhteysvaroitukset pitävät sovitun neutraalin sävynsä (ei toimi, ei
  kiireellinen), vaikka niissä on varoituskuvake.
- **`WarningBanner`in `data-tone` on nyt `Callout`in sävy** (`success` →
  `ok`); kaksi yksikkötestiä päivitettiin.
- **Linkkikortin viestilohko on `surface`-pohjalla**, koska kortti on nyt
  upotettu (`sunken`) eikä sama pohja erottuisi.
- **Selityskortin kiinnitys menetti `shadow-dialog`-varjon** (huomio on
  reuna); viipyvä kortti pitää hiljaisemman `shadow-menu`-varjon, koska se
  kertoo selitystilan omasta tilasta.
- **Korvausilmoitus on 10 px:n kortti** kierroksen mukaan, vaikka se oli
  8 px; se on keskikokoinen kortti eikä pieni ruutu.
- **Käyttöönoton reittilista sai `pad="row"`** (6/9 px aiemman 9/6 px:n
  sijaan) ja säilytti väliviivat.
