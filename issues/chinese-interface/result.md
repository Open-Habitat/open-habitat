# Kiinankielinen käyttöliittymä: prototyyppi ja koodisuunnitelma

## Kierros 1

Kierros: `design-system/prototypes/rounds/2026-11-28-kiina-1/` (`NOTES.md`
kertoo URL-parametrit ja komennot). Sivu:
`design-system/prototypes/dist/2026-11-28-kiina-1/offline.html`, tehdään
uudelleen komennolla
`node design-system/prototypes/rounds/2026-11-28-kiina-1/build.mjs`.
Koodisuunnitelma on [design.md](design.md).

Tuotannon näkymät yksinkertaistetulla kiinalla, oikean pituisin teksteinä:
sivupalkki, keskustelu kenttineen, tilivalikko, Asetukset › Ulkoasu ja Tili,
käyttöönoton repojen valinta ja uloskirjautumisen ikkuna, työpöydällä (1440)
ja puhelimessa (390), päivä- ja yöteemassa. Kieli-valitsimella saman näkymän
näkee suomeksi ja englanniksi pituuden vertailuun. Komponentit ovat
tuotannon, muuttamattomia; kiina tulee tuotannon luetteloihin liitetystä
`zh-CN`-kohdasta samalla tavalla kuin suunnitelman `locale()`.

**Akseli: mistä kiinan merkit tulevat.**

- **A · Nyt**: tuotannon pino sellaisenaan. Merkit tulevat siitä, mitä
  selain sattuu valitsemaan. Tarkistuskoneella se on WenQuanYi Zen Hei
  yhdellä painolla, joten lihavoinnit ovat keinotekoisia, kursiivi on
  vino Han-merkki ja isojen kirjainten harvennus levittää otsikot
  (*从 浏 览 器 中 移 除* uloskirjautumisen ikkunassa).
- **B · Pino** (suositus): kieli saa nimetyn CJK-pinon (PingFang,
  Microsoft YaHei, Noto Sans CJK) ja kiinan säännöt: rivikorkeus 1,75/1,6,
  pienin koko 12 px, ei kursiivia vaan paino, ei harvennusta, väli kiinan ja
  latinan välissä, tiukka rivitys. Ei latausta. Kiinankieliset koneet tuovat
  hyvän fontin mukanaan; pino vain valitsee sen.
- **C · Fontti**: B:n säännöt ja oma Noto Sans SC paloina. Sama ilme
  kaikkialla ja oikeat painot; hinta noin 3,7 Mt painoa kohden, näiden
  näkymien 54 palaa olivat 1,6 Mt kolmella painolla.

**Kielivalinta** (Asetukset › Ulkoasu): kuusi vaihtoehtoa omilla nimillään
(*Järjestelmä, Suomi, English (US), English (UK), 简体中文, 繁體中文*), ja
molemmissa kiinoissa käyttöliittymän kielellä merkintä Beta: tekoälyn
luonnos, natiivitarkastus kesken. Valinta vaihtaa kielen heti.

### Missä design rikkoutuu

- **Agentin vuoron kesto** on kovakoodattu: *2 个工具 · 4 min 00 s*
  (`AgentTurn.tsx:204`). Sama koskee muutamaa `=== "fi"`-haaraa ja asetusten
  nimiä, jotka valitsevat suomen tai englannin.
- **Lauseen palaset**: komponentti lisää välin selitteen ja arvon väliin,
  ja kiinan leveä kaksoispiste tuo oman välinsä (*最后更新： 2026/11/27*,
  *服务器版本： 未收到*).
- **Erotin `·`** on kiinan yhteydessä rivinvaihtokohta: vedoksen omat
  valitsinnimet rivittyivät, kunnes ne merkittiin suomeksi. Tuotannossa
  samaa erotinta on lyhyissä yhdistelmissä.
- **Harvennus ja kursiivi** (A): katso yllä. B ja C korjaavat ne.
- Pituus ei ole ongelma: kiina on lyhyempää kuin suomi ja englanti, ja
  pitkä otsikko katkeaa sivupalkissa siististi kolmeen pisteeseen.
- Väliä (adjacency) ei syntynyt kiinasta yhtään uutta; tuotannon omat
  läheisyydet näkyvät myös suomeksi ja englanniksi (`check.mjs` raportoi
  ne).

### Mitä vedos olettaa

Ei host-tietoja: henkilö, repot, keskustelut ja aika (Shanghai) ovat
synteettisiä, `/api` vastaa 404. zh-TW-valinta vaihtaa kielen ja pinon,
mutta tekstit ovat zh-CN:n. Käännökset ovat agentin luonnoksia vain näiden
näkymien noin 240 avaimelle (koko tuotteessa 8 206 viestiä).

### Päätettäväksi myöhemmin

- Fontti: B (nimetty pino), C vasta jos testaajat näkevät rikkinäisiä
  lihavointeja.
- Kielirivi: kielet omilla nimillään, Beta-merkintä käyttöliittymän kielellä.
- Suunnitelman vaiheet 0 ja 1 (korjaukset ja luetteloiden avaus) ennen
  kiinaa, koska ne tarvitaan mihin tahansa lisäkieleen.

### Kysymykset Jarille

1. Riittääkö B (järjestelmän fontti), vai haluatko saman ilmeen kaikkialla
   ja 1–2 Mt latauksen kiinankieliselle sivulle (C)?
2. Agentti kiinaksi: 智能体 (Manner-Kiinan tekoälykielessä vakiintunut) vai
   代理 (yleisempi sana, myös Taiwanissa)? Vedos käyttää 智能体:tä zh-CN:ssä.
3. Saako vaihe 1 lisätä kehitykseen pseudokielen (`en-XA`, 40 % pidempi,
   aksentoitu), joka paljastaa kovakoodatut tekstit ennen kuin yksikään
   oikea kieli tulee?

## Vaiheet 0 ja 1 (29.11.2026)

Toteutettu suunnitelman ([design.md](design.md)) vaiheet 0 ja 1; kiinan
luetteloita ei vielä ole. Suomen ja englannin käytös ja ulkoasu ovat ennallaan
yhtä tarkoituksellista poikkeusta lukuun ottamatta (alla, päätös 5).

### Mitä tuli

**Vaihe 0, korjaukset mitä tahansa lisäkieltä varten**

- IME: `isImeKey()` (`web/src/components/ime.ts`) kattaa `isComposing`in ja
  Safarin `keyCode 229`:n. Kenttä käyttää sitä, ja kuusi suojaamatonta
  Enter-käsittelijää sekä kaikki suojaamattomat Escape-käsittelijät jättävät
  koostettavan näppäimen syöttömenetelmälle.
- `=== "fi"`-haarat ja yksiköt luetteloihin: aiemman päivän kuukausimuoto,
  Gt/GB, klo/at, minuuttierotin ja vaiheen kesto (`min`, `s`, `h`).
  `RestartNotice`n "klo|at"-regex korvattiin `clockTime()`:lla.
- `settingsIndex`: nimet kielikohtaisesta rekisteristä
  (`settingsIndexNames`, `settingsIndexLocale()`), ei enää "englanti, jos ei
  suomi". Haun polkusanat ovat hakuluettelossa.
- Lauseen palaset kokonaisiksi lauseiksi: Git-identiteetin selite ja lähde,
  palvelimen versio, "Viimeksi päivitetty", asetushaun "ei osumia" ja
  "osui:".
- `--ah-tracking-caps`: jokainen positiivinen harvennus kertoo tällä
  tokenilla, joka on 0 `:lang(zh|ja|ko)`-kielissä.
- ` · `-erotin tulee luettelosta (`factSeparator()`), noin 70 paikkaa.
- Asetushaku löytää välilyönnittömän kirjoituksen (han, kana, thai…) lyhyen
  termin mistä kohtaa tahansa.

**Vaihe 1, luetteloiden avaus**

- Sopimus: `common.schema.json#/$defs/languageChoice` on ainoa lista;
  `contractgen` tuottaa sen Go:lle (`contracts.V1LanguageChoices`) ja
  selaimelle (`v1LanguageChoices`), ja daemon, gateway ja site-tiedosto
  validoivat sitä vasten. Go-testi pitää `site/schema.json`:n samana.
- `web/src/i18n/languages.ts`: kielen tunniste, oma nimi, Intl-locale,
  lähde (`bundled`/`catalogs`/`pseudo`) ja tila (`reviewed`/`beta`).
  `browserLanguage`, `localeOf`, `languageChoices` ja kielirivi lukevat sitä;
  kielirivi näyttää Beta-merkinnän käyttöliittymän kielellä.
- `locale(tag, catalog, {...})` tyypitetty luettelon mukaan; kieli ladataan
  omana palanaan ja tulee nykyiseksi vasta latauksen jälkeen.
- `plural()` hyväksyy kaikki `Intl.PluralRules`-luokat, `other` pakollinen.
- Build kaatuu, jos lisäkieleltä puuttuu luettelo tai viesti
  (`web/scripts/catalog-locales.mjs`); testi todistaa sen. `catalogs.test.ts`
  vertaa jokaista ladattua kieltä suomeen.
- Kääntäjän työkalut: `web/scripts/catalog-translate.mjs --extract|--stale|--record`.
- Pseudokieli `en-XA` ja `web/src/text/TRANSLATING.md`.

Tarkistukset: `scripts/test-web-fast.sh` (2321 testiä), `npm run build`,
`test-focused.sh --area contracts`, Go: host, gateway, daemon; selaintestit
`ui-language` (uusi pseudokielitesti mukaan lukien), `settings-search`,
`server-version-reload`, `composer-english`, `settings-selectors`,
`github-first-onboarding`. Riippumaton katselmointi (`/llm-review`,
gpt-6-astra + claude-fable-5-2) ja `/assess-findings`: neljä korjattua
löydöstä, yksi päätös (5).

### Päätökset myöhempää tarkastelua varten

1. **`en-XA` vain kehitykseen ja testeihin.** Ei sopimuksessa, ei kielirivillä,
   ei palvelimelle eikä `nah:language`-muistiin; päälle
   `localStorage["nah:language-override"] = "en-XA"`. Vaihtoehto: valittava
   kieli kaikille. Syy: se ei ole kieli kenellekään, ja palvelinpuolen
   hyväksyntä toisi sopimukseen arvon, jota kukaan ei tarvitse. Pala on mukana
   tuotantobuildissa (1 kt, ladataan vain pyydettäessä), jotta selaintestit
   voivat käyttää sitä.
2. **Kielipala ilman generoitua indeksiä.** `locales/<tag>/index.ts` on kiinteä
   `import.meta.glob`-rivi, jonka build-tarkistus vaatii sanatarkasti.
   Vaihtoehto: build-pluginin generoima tiedosto. Syy: ei generoitua koodia
   puussa, sama takuu.
3. **Erotin luettelossa, ei `nowrap`.** ` · `-yhdistelmät käyttävät
   `factSeparator()`-viestiä. Omina tyyliteltyinä `<span>`eina piirretyt
   erottimet jäivät ennalleen (niiden välissä on elementtiraja muutenkin).
4. **Tracking-token kertoimena.** `calc(0.06em * var(--ah-tracking-caps))`
   pitää jokaisen nykyisen arvon ennallaan; vaihtoehto yhdestä
   yhteisestä arvosta olisi muuttanut ulkoasua.
5. **Englannin Git-identiteetin selitteeseen tuli välilyönti.** Ennen
   näkyi "…global ~/.gitconfigfile." (JSX-rivinvaihto söi välin), nyt
   "…global ~/.gitconfig file.". Ainoa näkyvä suomen/englannin muutos; korjaa
   vanhan kirjoitusvirheen. Palautettavissa yhdellä merkillä, jos tavu
   tavulta -sääntö halutaan pitää.
6. **Kirjautumissivun alkukieli.** Muistettu kieli, jota ei ole paketoitu,
   maalautuu englanniksi kunnes pala latautuu (`later`-lista, testi pitää sen
   `languages.ts`:n kanssa samana); muu tuntematon arvo seuraa selainta kuten
   ennenkin.
7. **Asetushaun sanaraja** on nyt `[^\p{L}\p{N}]` eikä `[^a-z0-9]`, jotta
   kyrillinen tai kreikkalainen kirjain ei ole sanaraja. Suomen ja englannin
   taitetussa tekstissä ero ei näy.

### Mitä vaihe 2 tarvitsee

- Jarin lupa (preparation on taas `pending`).
- `zh-CN` `languages.ts`:ään (`source: "catalogs"`, `status: "beta"`,
  selainmalli `^zh(?!-(TW|HK|MO)|-Hant)`), sopimuksen enumiin, `site/schema.json`:iin
  ja landingin `later`-listaan; muistiinpano `languageSettings.ts`:ään.
- Noin 8 200 viestiä 203 luettelosta ja `settingsIndexLocale`, agentin
  luonnoksena, `locales/zh-CN/GLOSSARY.md` (智能体, 工作区, 对话…).
- `:lang(zh)`-typografia (nimetty järjestelmäpino B, rivikorkeudet, 12 px
  minimikoko, ei kursiivia), vastauskieli 中文, palvelinviestien koodit, IME:n
  Playwright-testi (CDP `Input.imeSetComposition`), yksiköiden literaaliskanneri
  ja `Composer.tsx`:n `.toLowerCase()` luettelon tekstille.
- Han-merkkien ja yksinkertaistettu/perinteinen -merkkien tarkistukset
  `catalogs.test.ts`:ään (paikka on valmiina).

## Vaihe 2: yksinkertaistettu kiina

**Asetukset › Ulkoasu › Kieli** tarjoaa **简体中文**-valinnan, jossa lukee
Beta. Valinta seuraa käyttäjää laitteelta toiselle. Kiinaa voi käyttää myös
palvelimen oletuksena, jolloin se näkyy jo kirjautumisessa. Kun valintana on
Järjestelmä, yksinkertaistettua kiinaa käyttävä selain saa zh-CN:n; Taiwanin,
Hongkongin, Macaon ja zh-Hant-selaimet eivät vaihdu yksinkertaistettuun kiinaan.

Kahdeksan Claude Opus -tekijää käänsi luettelot amerikanenglannista, suomi
rinnalla. Kävin läpi kaikkien ryhmien termit ja vertasin otoksia lähteeseen.
Claude Fable tarkisti erikseen kirjautumisen, aloituksen, sivupalkin,
keskustelun, viestikentän ja asetusten nimet sekä poisto- ja lupatekstit.
Korjauksissa täsmennettiin muun muassa, ettei omistajalta kysytä uudelleen,
kun vieraalle on annettu täydet käyttöoikeudet. Sovitimme myös näkymien nimet
ja niihin viittaavat ohjeet yhteen. Tämä ei ole äidinkielisen tekemä tarkastus.

`.source.json` kattaa 10 403 viestiä 238 luettelomoduulista, myös työn aikana
mainiin tulleen Jatkumon mallivalinnan, palvelimen säännöt ja API-avainten
päivärajojen tekstit. Puuttuvia tai vanhentuneita viestejä ei ole.
Suomen ja englannin kielen käytös säilyy. Niihin lisättiin uuden kielen
valinnan kuvaus, ja palvelimen asetuksista poistettiin vanhentunut kuvaus,
jonka mukaan muu kuin suomenkielinen selain saisi aina englannin.

### Tarkistukset

- Synteettinen tuotantokäyttöliittymä: 1440 ja 390 CSS-pikseliä, vaalea ja tumma,
  kirjautuminen, keskustelu, ulkoasu, kielivalikko, repojen aloitus ja
  uloskirjautumisdialogi. 24 kuvaa skaalalla 2 hakemistossa
  `/var/tmp/agent-keep/chinese-interface/`. Tarkistin kaikki neljä yhdistelmää:
  teksti ja napit mahtuivat, kiinan otsikot eivät harventuneet eikä sivu
  vierinyt vaakasuunnassa. Testikoneen kiinan fontti oli WenQuanYi Zen Hei,
  ei Noto CJK; fontteja ei asennettu. Kuvissa näkyvät nimet ja aineisto ovat
  testifixturen tietoja.
- Playwright: `ui-language` ja `composer-ime` (15 testiä läpi viimeisen
  rebasen jälkeen). Kuva-ajossa samoista testeistä ja kahdeksasta
  näkymätarkistuksesta 23/23 läpi. CDP-testissä koostavan Enterin painallus
  ei lähetä viestiä. Ehdokkaan hyväksymisen jälkeinen Enter lähettää sen kerran.
- `scripts/test-web-fast.sh`: 2 760 testiä läpi. Tuotantobuild, sopimukset
  ja kielivalinnan valitut Go-kilpatarkistukset daemonissa, hostissa ja
  gatewayssa läpi. Koko daemon-paketin lisäajo epäonnistui Taskfleetin
  ympäristömuuttujan takia; puhtaassa ympäristössä kyseinen testi läpäisi
  kohdistetun ajon, mutta koko paketin uusinta ylitti ajoajan. Koko gatewayn
  lisäajo ylitti ajoajan, mutta kielitesti läpäisi kohdistetun ajon.
- Kiinankielinen vastauskieliehdotus toimii aloitusmuistiossa. Selain lähettää
  kiinan ja englannin tunnistusvihjeet puheentunnistukseen kiinankielisessä
  käyttöliittymässä. Simuloitu kiinankielinen vastaus testattiin, ei oikeaa
  mikrofonia tai palvelun tunnistuslaatua.

### Palvelimen tekstien rajaus

Ajoitusten mallikieltäytymiset rakennetaan käyttöliittymässä koodista ja
mallitunnisteesta myös keskeytettyjen suunnitelmien ja aiempien ajojen
näkymissä. Palvelin säilyttää vanhan tekstin natiiviasiakkaita varten.
Tavallisten lähetys-, liite-, kapasiteetti- ja työtilakieltäytymisten koodit
olivat jo käytössä; niiden selitteet ovat nyt myös kiinaksi.

Avoimeksi jäivät erillisen näkymäosoitteen virhesivut ja editori-istunnon
vanhenemissivu, gatewayn varavastaukset, `Koko Google Drive` -oletusrivin
palvelimelta tuleva nimi sekä Pi:n kaatumisen yksityiskohtaiset diagnoosit.
Käännös ei muuta natiivin Git-historian aiheita, Pi:n laajennusten viestejä,
tarjoajien tekstiä eikä käyttäjän omia nimiä, tiedostoja tai keskusteluja.

### Decisions for later review

- **Beta, ei kokeilukytkintä.** Oikea kielivalinta on löydettävissä ilman
  asetustiedoston muokkausta. Vaihtoehto oli piilottaa kieli tarkastukseen
  asti; Beta kertoo, mikä tarkastus vielä puuttuu.
- **Laitefontit, ei uutta fonttilatausta.** Valittiin suunnan B nimetty
  pino ja suurempi rivikorkeus, vähintään 12 px:n tekstikoko, nollaharvennus
  ja paino kursiivin tilalle. Valmiiden järjestelmäfonttien hiominen on
  halvempi ratkaisu kuin kaikkien kiinankielisten kirjainten jakelu; oman
  fontin tarve selviää, jos laitteilla näkyy oikeita puutteita.
- **Kattavuus koneellisesti, sanavalinnat ihmisen silmin.** Rakennus ei anna
  puuttuvan viestin läpi. Han- ja merkkitarkistus etsii teknisiä jäämiä,
  mutta ei väitä tunnistavansa kaikkia vieraskielisiä katkelmia tai oikeaa
  merkitystä. Tuotenimet, pikanäppäimet ja tekniset yksiköt säilyvät.
- **Säilytä johtopäätös suorana hallintateksteissä.** Älä pehmennä, kenen
  käyttäjänä agentti toimii, mitä selaimesta poistetaan, mitä
  palvelimelle jää tai milloin osoite lakkaa toimimasta. Nämä tarkistettiin
  ennen yleistä kielen sujuvuutta.

## Vaihe 3: perinteinen kiina (Taiwan)

**Asetukset › Ulkoasu › Kieli** tarjoaa nyt myös **繁體中文**-valinnan (Beta).
Se kelpaa omaksi valinnaksi ja palvelimen oletukseksi. Järjestelmä-valinta
antaa sen selaimelle, jonka kieli on zh-TW, zh-HK, zh-MO tai zh-Hant;
Hongkongille ja Macaolle ei ole omaa sanastoa. Suomi ja englanti ovat
ennallaan, ja zh-CN sai vain uuden kielen kuvauksen.

`locales/zh-TW/GLOSSARY.md` kirjoitettiin ensin. Luonnos syntyi zh-CN:stä
merkkimuunnoksella, ja kuusi Claude Opus -tekijää kirjoitti sen uudelleen
viesti kerrallaan englannista, suomi rinnalla. Sen jälkeen yhtenäistin samat
painikkeet ryhmien välillä. Claude Fable luki erikseen noin 85 moduulia:
kirjautumisen, aloituksen, sivupalkin, keskustelun, viestikentän, lupakysymykset
ja poistot. Se korjasi 25 viestiä, muun muassa kohdat, joissa ”palaa tähän”
luki kuin tavallinen Takaisin-painike ja ”viestiä ei lähetetty” kuin viesti
lähtisi vielä itsestään. Tämäkään ei ole äidinkielisen tarkastus.

`.source.json` kattaa 10 541 viestiä molemmissa kiinoissa; puuttuvia tai
vanhentuneita ei ole. Mukana ovat myös työn aikana mainiin tulleet jaettujen tuotosten ja
sivuston API-avainten käytön tekstit.

### Tarkistukset

- Oikeat näkymät synteettisellä palvelimella: 1440 ja 390 CSS-pikseliä, vaalea
  ja tumma, 58 kuvaa skaalalla 2 hakemistossa
  `/var/tmp/agent-keep/chinese-interface-tw/`: kirjautuminen, aloituksen kolme
  vaihetta, työtila, keskustelu, viestikenttä, ulkoasu ja kielivalikko,
  tallennustila, palvelin, kokeilut, agenttien tiedot ja uloskirjautuminen.
  Yksikään ei vieri vaakasuunnassa. Testikoneen kiinan fontti on WenQuanYi
  Zen Hei, joten PingFang TC:n ja Microsoft JhengHein piirto jäi näkemättä.
- Playwright `ui-language` ja `composer-ime` läpi (19 testiä).
- `scripts/test-web-fast.sh`, tuotantobuild ja sopimukset läpi.
- Go: `internal/host` ja `internal/gateway` kokonaan läpi. `internal/daemon`
  kaatui ennen viimeistä rebasea kahteen testiin, joista mainissa oli jo
  ilmoitus (mallin korvaamisen fixture ja workerin ympäristömuuttuja) ja
  jotka eivät koske kieltä; kielivalinnan testi läpäisi. Molemmat on sen
  jälkeen korjattu mainissa; koko pakettia ei ajettu uudelleen.

### Decisions for later review

- **Agentti on 代理.** Googlen Taiwanin tekoälytuotteet kirjoittavat AI 代理,
  ja OpenAI:n perinteisen kiinan ohjeissa ovat sekä 代理 että 智慧體.
  Vaihtoehdot: 代理程式 (Microsoft, Oracle; pitkä ja tarkoittaa myös
  taustaohjelmaa) ja 智慧體 (seuraa mantereen sanaa). Välityspalvelin on aina
  代理伺服器.
- **Merkkimuunnos vain luonnoksena.** Testi hylkää zh-TW:stä yksinkertaistetut
  merkit ja lyhyen listan mantereen sanoja (默認, 服務器, 用戶…). Se ei arvioi
  tyyliä. Vaihtoehto olisi ollut kirjoittaa kaikki tyhjästä.
- **Hongkong ja Macao saavat zh-TW:n.** Vaihtoehto oli englanti; sama
  kirjoitusjärjestelmä on lukijalle lähempänä.
- **Vastauskielen ehdotus** on zh-TW-käyttöliittymässä 繁體中文（台灣用語）,
  jotta agentti ei vastaa yksinkertaistetulla. Muistion kielilista ei kasvanut:
  englanninkielisessä käyttöliittymässä ehdotus on edelleen ”Chinese”.
- **`pull request`, `token` ja `QR Code` jäävät englanniksi**, koska
  taiwanilaiset kehittäjät käyttävät niitä niin.
- **Zhuyin-testi** lisättiin `composer-ime`-testiin: koostettava teksti on
  foneettisia merkkejä ja poikkeaa hyväksytystä, ja nuoli alas avaa ehdokkaat.

### Avoimet havainnot

- Englannin ja suomen `pendingConversation.worktreeDirty` puhuu
  tallentamattomista muutoksista; kiinat sanovat ”ei kommitoitu”, mikä on se,
  mitä uudesta työpuusta jää pois.

### Seuraavaksi: natiivitarkastus

Issue on `testing`-tilassa. Jäljellä on vain äidinkielisen tarkastus
kummallekin muunnelmalle; Beta poistuu kieleltä vasta sen jälkeen. Lue tässä
järjestyksessä:

1. **Sanasto**: `locales/<kieli>/GLOSSARY.md`, etenkin agentin nimi (智能体 /
   代理), 闲置 / 閒置, 产出 / 產出 ja 轮到你 / 輪到你.
2. **Kirjautuminen ja aloitus**: `signIn`, `githubOnboarding`,
   `githubRepoChooser`, `aiSignIn`, `agentNote`.
3. **Sivupalkki, keskustelu ja viestikenttä**: `navigation`, `status`,
   `conversation`, `composer` (引导 / 引導, 后续 / 後續訊息), `rewind`.
4. **Luvat, jakaminen ja poistot**: `permissionQuestion`, `multiplayer`,
   `serverAccess`, `viewLinks`, `trash`, `workspaceDeletion`, `worktrees`.
5. **Asetusten nimet** (`settingsIndex`) ja selitystila (`explainMode`), joka
   on pisin yksittäinen teksti.
6. zh-TW:ssä lisäksi muiden toimittajien valikkojen nimet: macOS:n
   järjestelmäasetukset (`ownMachines`), Signal ja WhatsApp
   (`messagingSettings`), Windowsin asetukset; niitä ei verrattu oikeisiin
   näyttöihin.

Tarkastaja saa kielestään yhden HTML-sivun, jota voi lukea puhelimella ilman
verkkoa: `node web/scripts/native-review.mjs --out HAKEMISTO zh-CN zh-TW`
(ohje `TRANSLATING.md`:ssä). Sivu noudattaa yllä olevaa järjestystä, ja
tarkastaja kopioi korjauksensa viestiin yhdellä painikkeella.

Kokeile samalla lihavointia ja rivitystä kiinankielisillä käyttöjärjestelmillä
sekä Pinyin- ja Zhuyin-syöttöä ja sanelua oikealla laitteella.

## Sanamuotojen korjaus ja tarkastussivu

Vaiheen 3 aikana löytyneet zh-CN:n merkitysvirheet on korjattu, samoin niiden
sisarukset:

- **Palaa tähän** on kaikkialla 回到此处, myös virheilmoituksissa. Pelkkä 返回
  on vain Takaisin. Painikkeet kertovat, että tiedostot palautetaan
  (回到此处并恢复文件, 停止并恢复文件); sama täydennys tehtiin zh-TW:hen.
- **Pi:n uudelleenlataus**: 停止后台任务并重新加载 kertoo, että taustatyöt
  pysähtyvät.
- **Nimi, joka luki kuin käsky tai lause**: 智能体提供的文件 (sääntö
  tiedostotarjouksille), 随新版本更新的共享 / 跟隨新版本的分享 (kokeilun nimi
  molemmissa kiinoissa), 新增的行 ja 删除的行 (diffin rivit), 新文件.
- **有效** tarkoittaa vain pätevää: kellossa on nyt 当前3条 / 当前没有, ja
  GitHub-tiimin jäsen on 已加入.

Säännöt ovat molemmissa sanastoissa. `web/scripts/native-review.mjs` tekee
tarkastussivun kummallekin kielelle: paikka, englanti, kiina ja tyhjä kenttä
joka viestille, funktioviestit keksityillä arvoilla.

### Tarkistukset

- Sivut avattiin Chromiumissa puhelimen koossa, vaaleana ja tummana: ei
  verkkopyyntöjä, ei vaakavieritystä, korjaus säilyi sivun uudelleenlatauksessa.
  Kopiointi toimii, ja jos leikepöytää ei ole, teksti tulee valittuna
  kenttään. Oikealla puhelimella ei kokeiltu.
- `native-review.test.mjs` todistaa, että jokainen zh-CN:n viesti päätyy sivulle.
- Uusia sanamuotoja ei katsottu käyttöliittymän kuvista; paikat luettiin
  komponenteista. Äidinkielinen ei ole vielä lukenut niitä.

### Decisions for later review

- **Kaikki viestit samalla sivulla**, suljetuissa osissa (noin 5 Mt).
  Vaihtoehto oli vain tärkeimmät ryhmät; nyt tarkastaja voi lopettaa mihin
  tahansa, ja sivun haku voi löytää ruudulla nähdyn tekstin.
- **Paikat käsin kirjoitettuna luettelona**, moduulin tarkkuudella. Rivin
  tarkempi paikka tulee viestin avaimesta, joka on englantia ja joskus
  kankeaa. Uusi moduuli ilman nimeä ei kaada mitään, vaan jää viimeiseksi.
- **`‹reason›`** ja vastaavat merkit jäävät, kun arvo on toinen lause, jota
  luettelo ei tunne. Vaihtoehto oli keksiä lauseita, jotka eivät ehkä esiinny.

## Pyyntö äidinkielisille lukijoille

Tarkastukseen voi osallistua kuka tahansa ilman Habitat-tiliä:

- **Sivut** tulevat osoitteisiin `https://open-habitat.ai/translate/zh-CN.html`
  ja `…/translate/zh-TW.html`. Ne ovat noin 5 Mt, pakattuna noin 0,6 Mt, joten
  ne mahtuvat verkkosivustolle. Julkaisuajo (`pages.yml`) tekee ne uusimman
  julkaisutagin luetteloista; sivu kertoo julkaisun numeron.
- **Sivun teksti** kertoo nyt, mikä Open Habitat on, että käännös on tekoälyn
  luonnos ja Beta ja että kymmenen minuuttia auttaa. Kopiointinapin vieressä
  on linkki lomakkeeseen.
- **Lomake** *Review a translation* ottaa kopioidun tekstin sekä lukijan kielen
  ja alueen.
- **Pyyntö** on README:ssä, CONTRIBUTING.md:ssä ja TRANSLATING.md:ssä
  englanniksi ja molemmilla kiinoilla. Kiinnitettävän issuen teksti on
  [call.md](call.md).

### Julkaisujärjestys

1. Julkaise versio, jossa kiinat ovat mukana. v0.1.24:ssä niitä ei ole, ja
   siitä sivuja ei synny.
2. Vie main GitHubiin ja julkaise verkkosivusto commitista, joka sisältää
   uuden tagin.
3. Avaa molemmat sivut ja lomake kerran, ja lähetä vasta sitten `call.md`:n
   issue ja kiinnitä se.

README:n linkit eivät toimi ennen kohtaa 2. Jatkossa verkkosivusto julkaistaan
jokaisen käännöksiä muuttaneen julkaisun jälkeen (`OSS-RELEASE.md`).

### Missä muualla pyytää

Säännöt luettu 24.12.2026. Varmin paikka on **V2EX** (分享创造-osio): sen
[about-sivu](https://www.v2ex.com/about) pyytää olemaan lähettämättä tekoälyn
tekemää sisältöä, ja [ohjeen](https://www.v2ex.com/help/anti-flood) mukaan se
koskee aloituksia ja vastauksia ja tuo tilille lukituksen. **LINUX DO** kieltää
[säännöissään](https://linux.do/guidelines) sekä tekoälyn kirjoittaman että sen
hiomaan tekstin muuten kuin kuvakaappauksena, rangaistuksena enimmillään
pysyvä esto; sivu ei auennut suoraan, joten sääntö on hakutuloksesta, ja
avoin rekisteröinti näyttää olevan suljettu. **Hacker News** on
englanninkielinen ja tavoittaa vain osan lukijoista; sen
[ohje](https://news.ycombinator.com/newsguidelines.html) kieltää generoidun
tekstin julkaisuissa ja myös tekoälyn muokkaaman tekstin kommenteissa.
Taiwanissa luontevin on vapaiden ohjelmien kääntäjien yhteisö
[l10n-tw](https://l10n.tw/translate/) (Telegram ja postituslista), jolta ei
löytynyt tekoälysääntöä: kysy ensin, sopiiko pyyntö. **PTT:n Soft_Job**-palstan
nykyistä sääntöä ei saatu luettua; vanha versio vaatii ylläpitäjän luvan
ilmoituksille, ja sisarpalsta Tech_Job vaatii tekoälytekstin oheen vähintään
60 merkkiä omaa johtopäätöstä. Ruby Chinan sääntöjä ei saatu auki. Kaikkialla
turvallisin on Jarin itse kirjoittama lyhyt viesti, joka kertoo käännöksen
olevan tekoälyn luonnos ja linkittää sivulle. `call.md` on tekoälyn
kirjoittama, joten sitä ei kopioida näille palstoille.

### Tarkistukset

- `native-review.test.mjs` läpi: jokaisen kielen jokainen viesti päätyy
  sivulle, joten portti huomaa rikkoutuneen sivun ennen julkaisua.
- `translation-pages.mjs` ajettiin v0.1.24:ää vasten (varoitus, ei sivuja) ja
  väliaikaisessa kloonissa keksityllä uudemmalla tagilla (molemmat sivut).
- Chromium, 390 px, molemmat kielet vaaleana ja tummana: vain sivun oma pyyntö,
  ei evästeitä, konsolivirheitä eikä vaakavieritystä; korjaus säilyi
  uudelleenlatauksessa ja kopioitui.
- Avoinna: `pages.yml`:n uusi vaihe GitHubissa, lomakkeen ulkoasu GitHubissa ja
  oikea puhelin. Mitään ei julkaistu eikä lähetetty. Uudet kiinankieliset
  pyynnötkin ovat tekoälyn luonnoksia.

### Decisions for later review

- **Verkkosivusto, ei julkaisun liitteitä.** GitHub tarjoaa liitteen
  ladattavaksi, joten se ei aukea puhelimessa suoraan.
- **Sivut tehdään julkaisuajossa tagista**, eikä niitä tallenneta gitiin tai
  tehdä `prepare-release.sh`:ssa. Tallennus toisi noin 10 Mt lisää jokaisessa
  julkaisussa, ja julkaisupaketin sisältö olisi muuttunut kesken julkaisun.
  Hinta: sivut vanhenevat, jos sivusto jää julkaisematta.
- **Julkaisun sanat, mainin sivupohja.** Lukija korjaa sitä, mitä ihmisillä on
  käytössä, ja sivun ohjeet voi korjata ilman uutta julkaisua.
- **Korjaus unohtuu, kun käännös muuttuu.** Muuten palaava lukija lähettäisi jo
  tehdyt korjaukset uudelleen. Vaihtoehto oli näyttää ne vanhentuneina.
- **`noindex`** sivuilla: irralliset käyttöliittymälauseet eivät auta
  hakutuloksissa.
- **GitHub-tili tarvitaan lomakkeeseen.** Ilman tiliä teksti lähetetään sille,
  jolta sivun sai. Julkista sähköpostiosoitetta ei lisätty.
- **TRANSLATING.md:n sääntö** kieltää yhä mainostamasta Beta-kieltä, mutta
  lukijoiden pyyntö saa nimetä sen.

## Kuvien katselmointi

Molemmat kiinat käytiin läpi kuvina keksityllä kiinankielisellä sisällöllä.
Skripti ajoi 185 selaintestitiedoston tilat ja jokaisen Asetusten ja palvelimen
ylläpidon osion, vaihtoi kielen elävällä sivulla ja otti samasta tilasta
zh-CN-, zh-TW- ja suomenkielisen kuvan leveyksillä 1440 ja 390. Tiloja kertyi
noin 3 000. Avasin niistä **361 kuvaa yksi kerrallaan**; jokaisella on rivi
taulukossa. Loput tarkisti koneellinen asettelutarkistus, joka lukee sivun
tekstin rivit: yksin jäävä merkki, välimerkki rivin alussa, väli leveän
välimerkin jälkeen, alle 12 px:n teksti, harvennus, kursiivi, lainausmerkit ja
leikkautuminen. Useimpia tiloja ei siis ole katsottu silmin, ja taulukossa on
vain avatut kuvat. Avattu kuva on yleensä toinen kieli toisella leveydellä, ei
kaikki neljä yhdistelmää. Yö- ja kontrastiteemasta avattiin 13 kuvaa.

Kuvat, taulukko, kymmenen tärkeintä (`top/`) ja skriptit:
`/var/tmp/agent-keep/chinese-visual-review/`. Fontit olivat Noto Sans CJK SC ja
TC (tagi Sans2.004), tarkistettu tagin git-tiivisteisiin ja vain kuvausselaimen
omassa fontconfigissa.

### Korjattu

- **Yksi merkki viimeisellä rivillä.** Kappaleissa `text-wrap: pretty`,
  otsikoissa ja painikkeissa `balance`, vain `:lang(zh)`.
- **Sivupalkin kapeat laatat** katkesivat sanan sisältä (你的浏/览器); nyt
  sanojen välistä.
- **Reikä leveän välimerkin jälkeen.** Komponentit panivat välilyönnin kahden
  virkkeen, selitteen ja arvon väliin. `sentences()`, `gapAfter()` ja
  kielikohtaiset merkit (`listComma`, `clauseComma`, `fullStop`, `colon`,
  `quoted`) ovat `i18n/facts.ts`:ssä; niitä käyttävät komponentit ovat haaran muutoksissa.
  Luetteloissa on 、 ja lauseen osien välissä ，.
- **Isot kirjaimet osion otsikossa** muuttivat vain tuotenimiä ja polkuja
  (GITHUB, ~/.SSH/CONFIG). `--ah-caps` on pois päältä kielissä, joissa ei ole
  kirjainkokoa. Otsikoiden tiivistys on samoin pois kiinasta.
- **Vanhaan kieleen jäävät tekstit** kielen vaihdon jälkeen: workerin
  keskustelun puhujat ja vastauksen sisäiset kuvatekstit.
- **Sanat, jotka eivät sopineet paikkaansa:** 智能体可用数据 on sama nimi
  kaikkialla, tuleva vaihe on 待完成 / 尚未開始 eikä 下一步, ilmoitusten lista
  suljetaan sanalla 收起 / 收合, asetuspolut osoittavat olemassa olevaan osioon,
  viikonpäivä on päivän jälkeen, 50次/天.
- **Pienet:** pystyteksti ei kosketa itseään, selaimen oma `small` on
  luettavan kokoinen, selitystilan kortin kaksi painiketta pysyvät yhdessä
  puhelimessa (tämä näkyy kaikilla kielillä).

Suomi ja englanti: 728 kuvaa samoista testeistä mainin ja tämän haaran
versiosta. 590 on samanlaisia, 52 eroaa kellonajan verran ja 86 enemmän.
Avasin viimeisistä seitsemän paria: niissä oli eri hetki testistä tai eri
kellonaika, ja yhdessä korjattu workerin puhujan nimi. Loput 79 eivät ole
silmin tarkistettuja. Tarkoitettu ero kaikilla kielillä on selitystilan kortin
painikkeet puhelimessa.

### Tarkistukset

- Web-yksikkötestit: 2 827 läpi. Tyypit, Biome ja tuotantobuild läpi.
- Kohdennetut selaintestit: ensin 91 + 53 läpi, rebasen jälkeen 87 + 13 läpi.
  `lab-explain-mode`n puhelintesti kaatui kahdessa ajossa. Rinnakkain toistettuna
  se kaatui mainin versiolla 4/9 ja tällä haaralla 1/9 kertaa.

### Jäljellä

- `schedule-model-refusal-one-character-wide`: ajoituksen mallikieltäytyminen
  on merkin levyinen kaikilla kielillä. Kirjattu, ei korjattu.
- `explain-report-closes-on-phone`: selitystilan raportti sulkeutuu
  puhelimessa itsestään. Toistuu ilman tätä muutosta (4/9 ajosta).
- Ajoituksen aloitusrivillä voi yhä jäädä yksi merkki viimeiselle riville, koska
  rivi koostuu useasta elementistä.
- Kuvien viestisisällössä on paikoin testipalvelimen suomea.
- Palvelimen suomeksi lähettämät tekstit (esimerkiksi osa keskeytysten
  selitteistä) näkyvät kiinan seassa, kuten vaiheen 2 rajaus kertoo.
- Mallin ruutu työtilan sivulla alkaa pisteellä (· 个人默认), kun mallia ei
  ole. Sama suomeksi.
- Osa kaapatuista testeistä kaatui, koska kuvaus vaihtoi leveyttä kesken
  testin; niiden loppupään tilat jäivät kuvaamatta.

### Mitä PingFangin tai YaHein käyttäjä näkee toisin

- **Windows (YaHei, JhengHei):** painot ovat Regular ja Bold. 500 piirtyy
  tavallisena ja 600 lihavana, joten keskivahvat nimet näyttävät kevyemmiltä
  ja otsikot raskaammilta kuin kuvissa. YaHein rivi on korkeampi.
- **macOS ja iOS (PingFang):** 500 ja 600 ovat oikeita painoja; Noton 600 on
  kuvissa Bold, joten otsikot ovat laitteella hiukan kevyempiä.
- Taiwanin välimerkit ovat keskellä ruutua vain TC-fontilla. Han-merkkien ja
  latinan väli (`text-autospace`) puuttuu vanhemmista selaimista, ja `pretty`
  puuttuu Firefoxista, jolloin yksi merkki voi jäädä riville.

### Decisions for later review

- **Merkit luettelossa, väli funktiossa.** Vaihtoehto oli kirjoittaa jokainen
  yhdistelmä omaksi viestikseen kaikille kielille. Funktio korjasi
  paikat muuttamatta suomen tai englannin merkkejä.
- **Nollan levyinen väli nimessä** kertoo laatalle, mistä sana saa katketa.
  Vaihtoehto, lyhyempi nimi, olisi muuttanut paikan nimeä.
- **Isot kirjaimet tokeniksi** eikä kielikohtaisiksi poikkeuksiksi 39
  säännössä.
- **Kuvausskripti ei ole repossa.** Se tarvitsee paikatun version tuotteesta,
  jotta kieli vaihtuu kesken testin; se on kuvien vieressä.
