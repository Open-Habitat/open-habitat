# Microsoft-kansiot palvelimella: missä ja miten Tiedot agenteille -näkymässä?

Jatkokierros Asetukset-suunnalle (`2026-12-15-kansion-kiinnitys-3mv2f3`).
Akseli: missä kohtaa oikeaa Asetukset › Tiedot agenteille -näkymää
palvelimella pidettävät kansiot ovat ja miten lisäys ja lopetus avautuvat.
Sivu avautuu Microsoft 365 -tilin kohdalle; yläreunan kolme riviä kertovat
suuntien erot, ja nykyinen suunta on korostettu.

| Suunta | Missä | Miten | Hinta |
| --- | --- | --- | --- |
| 1 Kortissa | Microsoft-tilin kortissa SharePoint-rivin alla, omana rivinään | Lisää kansio… ja Lopeta… avaavat ikkunan (sama modaali kuin sivun Poista…) | Kortti pitenee; kansiot näkyvät vain tilinsä alla. |
| 2 Osiona | Oma osio yhdistettyjen tilien jälkeen, ennen Lisää tili -otsikkoa | Lisäys ja lopetus avautuvat paikalleen sivulle, ei ikkunaa; rivi nimeää tilin | Erillään tilistä, jota se koskee; sivu venyy avattaessa. |
| 3 Paneelissa | SharePoint-rivillä yhteenveto ja Kansiot palvelimella… -painike | Sivupaneeli (puhelimessa alalehti): kirjaston kansiot riveinä, tilamittari aina näkyvissä, kansio otetaan tai lopetetaan omalta riviltään | Yksi askel lisää ennen kuin näkee kansiot. |

Kaikissa suunnissa sama sisältö ja virta kuin edellisellä kierroksella:
Esimerkkistudio › Projektit › Asiakirjat, Syksy 1,2 Gt / 480 tiedostoa,
Kevät, Arkisto 2024 4,0 Gt (ei mahdu 3,0 Gt:n vapaaseen tilaan; alikansiot
mahtuvat erikseen). Syksystä haetut tiedostot siirtyvät, muokatulle
kopiolle valitaan pidä erillään tai vie pilveen. Hinta ja tilamittari ennen
vahvistusta, kopiointi ja Ajan tasalla molempiin suuntiin, Kokeilu luo kaksi
viemätöntä muutosta, lopetus vie ne ensin eikä poista pilvestä mitään.
Uutta suostumus- tai synkronointisääntöä ei ole.

## Mikä on oikeaa ja mikä simuloitua

Oikeaa tuotantoa, muuttamattomana: `AccountSettings` (asetusten luettelo,
haku, navigointi osioiden välillä, sulkeminen) osiolla `tiedot`, sen
`IntegrationsSettings` → `IntegrationsOverview` → `AccountCard`, verkkohaku-
ja Viestisovellukset-osiot, kaikki tuotannon CSS (`styles.css`, `app.css`
komponenttien tuonteineen) ja sovelluksen kääreet `.ah-settings-layer >
.ah-state` (`App.tsx`). Suuntien omat palat käyttävät tuotannon
`ControlButton`-, `IconButton`-, `RadioGroup`-, `Surface`- ja `Icon`-
komponentteja, react-arian modaalia sivun omilla `ah-overlay`/`ah-modal`/
`ah-dialog`-luokilla sekä `ig-svc`/`ig-h3`/`ig-card`/`ig-bar`-tyylejä.

Simuloitua:

- `host.ts` korvaa `fetch`in: integraatiolista, verkkohaun avain,
  viestisovellukset, asetukset ja mallit tulevat `contracts/v1/examples`-
  esimerkeistä ja yhdestä synteettisestä henkilöstä
  (`aino@esimerkkistudio.example`, Microsoft täydellä tasolla, palvelut
  OneDrive, SharePoint, posti, kalenteri, yhteystiedot, Teams niin kuin
  daemon ne listaa). Kirjoituksiin ja muihin reitteihin vastataan 404 ilman
  verkkoa.
- `slot.tsx` on prototyypin sauma: tuotannossa ei ole paikkaa kansioille,
  joten kukin suunta etsii ankkurinsa piirretystä DOMista ja portaalittaa
  oman React-puunsa sen viereen tai sisään. Tuotannon solmut pysyvät
  Reactin omistuksessa; sauma palaa paikalleen, jos lista piirretään
  uudelleen (Tarkista, navigointi pois ja takaisin).
- `model.ts` on edellisen kierroksen kansiomalli ja ajastimet.
- Kierroksen CSS tekee kolme kehyspoikkeamaa: asetuskerros virtaa
  dokumentissa eikä ole oma vierityslaatikkonsa (jotta tarkastelurivi pysyy
  ylhäällä), `.ah-state` saa 1100 px:n leveyden, jonka tuotanto antaa
  sovelluskuoren sisällä (kuorta ja sivupalkkia ei piirretä), ja asetusten
  tahmeat luettelo ja sulkupainike alkavat tarkastelurivin alta.

## Tarkistettu

- `check-round.mjs`: kaikki suunnat vaaleana ja tummana, 1440 ja 390 px,
  olennaiset klikkaukset, puhdas konsoli, ei ulkoisia pyyntöjä.
- Näppäimistö: ikkuna (1) ja paneeli (3) saavat fokuksen, Tab vie
  radionappeihin, nuolet vaihtavat kansiota ja hintaa, Esc sulkee ja
  palauttaa fokuksen avaajaan; paikallaan avautuva lomake (2) siirtää
  fokuksen otsikkoonsa ja Esc palauttaa sen.
- Asettelu: sauman piilottaminen ei muuta yhdenkään tuotantoelementin
  vaakasijaintia tai leveyttä; sen alla olevat siirtyvät vain sauman
  korkeuden verran.

Aja hakemistossa `design-system/prototypes`:

```sh
node build-round.mjs rounds/2026-12-15-kiinnitys-asetuksissa-ap9tpt
node check-round.mjs rounds/2026-12-15-kiinnitys-asetuksissa-ap9tpt --out "$TMPDIR/kiinnitys"
```
