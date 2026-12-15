# Missä kohtaa Tiedot agenteille -sivua kansiot hallitaan?

Kierros 2 issuelle `m365-pin-folders`. Edellisestä kierroksesta
(`2026-12-15-kansion-kiinnitys-3mv2f3`) valittiin Asetukset; tämä kierros
kysyy, missä kohtaa oikeaa Asetukset › Tiedot agenteille -sivua ja millä
otteella palvelimella pidettävät kansiot hallitaan. Tiedostoselainta ja
keskustelua ei avata uudelleen, eikä uutta ylätason pintaa ole.

Akseli: **kansioiden paikka Microsoft-tilin kortissa ja hallinnan ote**.

| Suunta | Missä ja miten | Hinta |
| --- | --- | --- |
| 1 Palvelurivillä | Kansiot ovat Microsoft-kortin SharePoint-rivin alla. Lisäys ja lopetus avautuvat samaan kohtaan ilman ikkunaa. | Kortti pitenee, ja valinta hintoineen työntää alemmat palvelurivit ja muut tilit alas. Tilamittari näkyy vasta valinnan yhteydessä. |
| 2 Oma kortti | Kansioilla on oma korttinsa Microsoft-tilin kortin alla; tilamittari on aina näkyvissä. Lisäys ja lopetus tehdään ikkunassa. | Yksi kortti lisää sivulle myös silloin, kun kansioita ei ole. Kansio ei näy sen palvelun rivillä, johon se kuuluu. |
| 3 Hallintaikkuna | Sivulla on vain tilin Kansiot palvelimella -painike ja yhden rivin yhteenveto SharePoint-rivin alla. Kaikki hoidetaan yhdessä ikkunassa, jossa jokaisella kansiolla on kytkin. | Kansioiden tila näkyy sivulla vain yhteenvetona. Tilin otsakkeessa on neljäs painike, ja puhelimessa se vie otsakkeeseen oman rivinsä. |

Sisältö on sama kaikissa ja sama kuin kierroksessa 1: Esimerkkistudio ›
Projektit › Asiakirjat, kansiot Syksy (1,2 Gt, 480 tiedostoa), Kevät
(640 Mt) ja Arkisto 2024 (4,0 Gt, alikansiot 2,3 Gt ja 1,7 Gt),
kotihakemistossa vapaana 3,0 Gt / 10 Gt. Syksystä on haettu kolme tiedostoa,
joista `Tarjous Kaupunginkirjasto.docx` on muokattu haun jälkeen. Hinta näkyy
ennen vahvistusta, liian suuri kansio ei ole vahvistettavissa ja mahtuvat
alikansiot tarjotaan, synkronointi näkyy kopiointina ja sitten tilana Ajan
tasalla molempiin suuntiin, ja lopetus vie viemättömät muutokset ensin eikä
poista pilvestä mitään. Kokeilu-painike yläpalkissa luo kaksi viemätöntä
muutosta. Suostumus- ja synkronointisäännöt ovat kierroksen 1 mukaiset;
uusia ei ole.

## Mikä on tuotantoa ja mikä simuloitua

Sivu on tuotannon oma reitti muuttamattomana:
`AccountSettings` (Asetukset-kuori, osioluettelo, haku, puhelimen
lista/osio-vaihto) → `IntegrationsSettings` → `IntegrationsOverview` →
`AccountCard`, ympärillään `AppShell`, `WorkspaceRail`, `AccountShelf` ja
`NowSections`. Tyylit ovat tuotannon `app.css`, `components.css`,
`Settings.css` ja `Integrations.css` sekä design-systemin tokenit.
Microsoft-tilin kortti painikkeineen (taso, Tarkista, Poista…), Google-tili,
Lisää tili -laatat ja hakuavaimen laatta ovat tuotannon piirtämiä. Osiosta
toiseen voi siirtyä; kansioiden tila säilyy.

Kierroksen omat osat käyttävät tuotannon `ControlButton`-, `Surface`- ja
`Icon`-komponentteja, `ig-*`-luokkia ja react-arian ikkunaa samoilla
`ah-overlay`/`ah-modal`/`ah-dialog`-luokilla kuin tuotannon ikkunat.

Simuloitua:

- **Host.** `window.fetch` vastaa sivun `/api/v1/…`-pyyntöihin keksityllä
  tiedolla (`/server`, `/integrations`, `/integrations/login`,
  `/web-search/key`, `/pi/models`); muut polut saavat 404:n. Verkkoon ei
  lähde mitään. Reitti pidetään sivun omassa tilassa, ei osoiterivillä.
- **Sauma.** Tuotannon korttiin ei ole paikkaa kansioille, joten `useSlot`
  lisää tuotannon piirtämään DOM:iin yhden oman elementin (SharePoint-rivin
  jälkeen, tilin kortin jälkeen tai Tarkista-painikkeen eteen) ja piirtää
  suunnan osan siihen React-portaalilla. Tuotantokoodia ei ole muutettu.
  Toteutuksessa paikka olisi `AccountCard`in oma osa.
- **Kansiot ja synkronointi.** `model.ts` on kierroksen 1 malli
  sellaisenaan: koot, kopiointi, muutosten vienti ja lopetus ovat ajastettuja
  tilasiirtymiä.
- **Avaus.** Sivu vieritetään suunnan omaan kohtaan Microsoft-kortissa.
  Tuotannon rivilinkki keskittäisi koko Microsoft-osion, jolloin kohta jää
  puhelimessa näkymän ulkopuolelle.
- **Kehys.** Yläpalkin suuntarivit ja Kokeilu-painike sekä alapalkin
  valitsin ovat kierroksen kehystä. `.ah-settings-layer` saa alareunaan
  tilaa valitsimelle.

Rajoitukset: kansiot ovat vain yhdessä SharePoint-kirjastossa, joten
OneDrive-rivillä ei ole omia kansioita eikä kirjaston valintaa näytetä.
Tarkista päivittää tuotannon kortin synteettisestä vastauksesta; Poista… ja
Yhdistä… avaavat tuotannon ikkunat, mutta niiden kirjoitukset saavat 404:n.
Vain suomeksi; teemat Päivä ja Yö.

Suunta vaihtuu alapalkista tai näppäimillä 1–3. `?bare` jättää suunnan osan
pois, jolloin sivu on tuotannon piirtämä sellaisenaan (asettelun vertailuun).

## Rakentaminen ja tarkistus

Hakemistossa `design-system/prototypes`, kun `web/node_modules` on asennettu
lukkotiedostosta:

```sh
node build-round.mjs rounds/2026-12-15-kiinnitys-asetuksissa-wjfaay
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node check-round.mjs rounds/2026-12-15-kiinnitys-asetuksissa-wjfaay --out "$TMPDIR/kiinnitys"
```
