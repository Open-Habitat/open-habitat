# Keskustelun yläpalkki ahtaassa tilassa · kierros 1 · 12.12.2026

Issue `proto-header-crowding`. Suunnat, mittaukset, suositus, kysymykset ja
myöhemmin tarkistettavat päätökset ovat sen `result.md`:n ensimmäisessä
osiossa.

Ongelma: keskustelun yläpalkissa on enimmillään kymmenen kontrollia, joten
otsikko katoaa, kun rail on auki 1000 px:ssä tai tarjouspaneeli on auki
(keskustelusarake jää 360 px:ään), ja puhelimen kohteet ovat alle 24 px.
Akseli: **missä yläpalkin toissijaiset toiminnot asuvat**.

- **1 · Toinen rivi**: aina kaksi riviä. Ylärivillä otsikko, Tiedot ja ⋯;
  alarivillä työtila, Git, konteksti, malli ja oikealla Opas, Rinnakkain,
  Paneeli, Selitä.
- **2 · Valikko**: yksi rivi: otsikko, tila ja kolme paneelipainiketta;
  kaikki muu ⋯-valikossa kiinteän säännön mukaan. Kontekstivaroitus näkyy
  ⋯-painikkeen pisteenä.
- **3 · Kentän luona**: Opas, Rinnakkain, Paneeli ja kontekstirengas
  kirjoituskentän yläpuolelle; yläpalkissa otsikko, Git, Selitä, Tiedot ja ⋯.
- **4 · Lukemarivi**: puhelimen yläpalkki kaikilla leveyksillä: otsikko ja
  sen alla lukemarivi (työtila, Git, konteksti, malli); paneelipainikkeet
  otsikon vieressä leveässä sarakkeessa.

Suunta 0 (Vertailu › Nykyinen) on tuotannon `AgentHeader` täydellä
kuormalla. Kuoret ovat tuotannon (`AppShell`, `WorkspaceRail`,
`ViewSplit`, `ViewHeader`, `Composer`, `ContextRing`, `GitStatusChip`,
`ModelChip`, `PhoneHeaderFacts`, `Menu`); suuntien 1–4 yläpalkki on koottu
niistä, ja kiinteät kynnykset (460 / 520 px sarakkeen leveydelle) ovat
kierroksen omia.

Kukin ikkuna (1600 ja 1280 tarjouspaneeli auki, 1000 rail auki, 390 puhelin
pitkällä otsikolla) on saman dokumentin `srcdoc`-kehys oikealla leveydellään,
koska tuotannon mediakyselyt ja `HeaderShortening` vastaavat ikkunan
leveyteen. Ei ulkoista osoitetta, ei navigointia, ei verkkoa. Sisältö on
keksittyä. `Avaa`-painikkeet näyttävät ⋯-valikon ja puhelimen lukeman
kaikissa ikkunoissa.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-12-otsakkeen-ahtaus-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-12-otsakkeen-ahtaus-1 --out <kuvahakemisto>
```
