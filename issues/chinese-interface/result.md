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
