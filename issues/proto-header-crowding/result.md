# Keskustelun yläpalkki ahtaassa tilassa, kierros 1 · 12.12.2026

Kierros: `design-system/prototypes/rounds/2026-12-12-otsakkeen-ahtaus-1/`.
Rakennus repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-12-otsakkeen-ahtaus-1
```

Tulos on `design-system/prototypes/dist/2026-12-12-otsakkeen-ahtaus-1/offline.html`:
yksi itsenäinen tiedosto, ei navigointia eikä verkkoa. Ikkunat ovat saman
dokumentin `srcdoc`-kehyksiä (ei ulkoista osoitetta), koska tuotannon
mediakyselyt ja yläpalkin lyhennys vastaavat ikkunan leveyteen; ilman kehyksiä
sivu näyttäisi vain katsojan oman leveyden. `check-round.mjs` meni läpi
(kaikki suunnat vaaleana ja tummana, 1440 ja 390 px, 48 kuvaa, ei
konsolivirheitä eikä vaakavieritystä).

Valitsimessa ovat **1 Rivi**, **2 Valikko**, **3 Kenttä** ja **4 Lukema**.
Jokaisen sivun yläreunassa on yksi rivi siitä, mitä suunta päättää, rivi siitä
mitä jää yhden napautuksen päähän, ja suositus. Sivulla on neljä ikkunaa
samasta keskustelusta: **1600** ja **1280** tarjouspaneeli auki, **1000** rail
auki ja **390** puhelin pitkällä otsikolla. Tuotannon kuori, rail, jakaja,
paneelin otsake, kirjoituskenttä (Komennot, Tiedosto, mikrofoni) ja
yläpalkin osat (Git, kontekstirengas, malli, paneelipainikkeet) ovat
tuotannon komponentteja. Ylhäällä:

- **Näytä: Ehdotus / Nykyinen**: Nykyinen on tuotannon `AgentHeader` täydellä
  kuormalla (Opas, Rinnakkain, Paneeli, Selitä, tilannekatsaus, uusi otsikko,
  arkistointi, Tiedot, Git, rengas, malli), samoissa neljässä ikkunassa.
- **Kenttä: Lepää / Agentti työskentelee**: kirjoituskenttä Pysäytä-painikkeineen.
- **Avaa: ⋯-valikko / Puhelimen lukema**: avaa valikon tai puhelimen
  lukeman kaikissa ikkunoissa kerralla.
- **Teema**: Päivä / Yö.

## Mikä on nyt rikki (toistettu)

Täydellä kuormalla nykyinen yläpalkki jättää otsikolle **0 px** kaikissa
kolmessa työpöytäikkunassa: 1000 px rail auki (pääalue 704 px), 1280 px
paneeli auki (keskustelusarake 359 px, koska tuotanto antaa keskustelulle
vähintään 360 px) ja 1600 px paneeli auki (sarake 443 px). Puhelimessa
otsikon painike on 178 × 19 px, lukema 178 × 20 px ja tilapiste 16 × 26 px
(löydös D6). Tuotannon seitsemän lyhennysaskelta (`HeaderShortening`)
loppuvat kesken: jäljelle jäävät pistemerkki, Git-kuvake, rengas, Opas,
Rinnakkain, Paneeli, Selitä ja ⋯, ja ne yksin vievät sarakkeen.

## Akseli ja suunnat

Akseli: **missä yläpalkin toissijaiset toiminnot asuvat.** Sisältö on kaikissa
sama.

- **1 · Toinen rivi**: yläpalkki on aina kaksi riviä. Ylärivillä otsikko,
  Tiedot ja ⋯ (nimeä, uusi otsikko, tilannekatsaus, arkistoi); alarivillä
  työtila, Git, rengas, malli ja oikealla Opas, Rinnakkain, Paneeli, Selitä.
  Kapeassa sarakkeessa (< 460 px) alarivi pudottaa työtilan, mallin nimen ja
  prosentin. Puhelimessa alarivillä on lukema ja neljä painiketta.
- **2 · Valikko**: yksi rivi: otsikko, tila, Opas, Rinnakkain, Paneeli ja
  ⋯. Työtila, Git, konteksti, malli, Selitä, Tiedot ja muut ovat ⋯-valikossa
  kiinteän säännön mukaan. Kapeassa sarakkeessa (< 520 px) ja puhelimessa
  myös paneelipainikkeet menevät valikkoon. Kontekstin varoitus (≥ 70 %) näkyy
  oranssina pisteenä ⋯-painikkeessa.
- **3 · Kentän luona**: Opas, Rinnakkain, Paneeli ja kontekstirengas
  siirtyvät kirjoituskentän yläpuoliselle riville, työpintojen viereen.
  Yläpalkissa otsikko, Git, Selitä, Tiedot ja ⋯; kapeassa sarakkeessa
  Selitä ja Tiedot menevät valikkoon. Malli ei siirry, koska kenttä näyttää
  sen jo. Puhelimessa paneelit ovat kentän yllä eivätkä valikossa.
- **4 · Lukema**: puhelimen hyväksytty yläpalkki kaikilla leveyksillä:
  otsikko ja sen alla lukemarivi (työtila, Git, rengas, malli, kukin omana
  painikkeenaan). Leveässä sarakkeessa Opas, Rinnakkain ja Paneeli ovat
  otsikon vieressä; kapeassa (< 520 px) ja puhelimessa ne ovat ⋯-valikossa
  kuten puhelimessa nytkin.

## Mitä jää yhden napautuksen päähän

| Suunta | Yksi napautus | Kaksi napautusta (⋯) |
|---|---|---|
| 1 Rivi | kaikki: Opas, Rinnakkain, Paneeli, Selitä, Git, konteksti, malli, työtila, Tiedot | nimeä, uusi otsikko, tilannekatsaus, arkistoi |
| 2 Valikko | Opas, Rinnakkain, Paneeli (ei kapeassa sarakkeessa eikä puhelimessa); kontekstivaroitus pisteenä | työtila, Git, konteksti, malli, Selitä, Tiedot, nimeä, tilannekatsaus, arkistoi (puhelimessa myös paneelit) |
| 3 Kenttä | Git, Selitä, Tiedot (kapeassa ⋯), Opas, Rinnakkain, Paneeli ja rengas kentän yllä, myös puhelimessa | työtila, nimeä, uusi otsikko, tilannekatsaus, arkistoi |
| 4 Lukema | työtila, Git, konteksti, malli (lukemarivi); leveässä Opas, Rinnakkain, Paneeli | Selitä, Tiedot, nimeä, tilannekatsaus, arkistoi; kapeassa ja puhelimessa myös paneelit |

## Mittaukset (tuotannon komponentit, Päivä, täysi kuorma)

Mitattu valmiista sivusta (`measure`-ajo evidenssihakemistossa). Otsikko =
otsikkopainikkeen leveys pikseleinä, yläpalkki = korkeus. Sarake on
keskustelun leveys.

| | 1600 (sarake 443) | 1280 (sarake 359) | 1000 (sarake 704) | 390 puhelin |
|---|---|---|---|---|
| Nykyinen | 0 px · 59 | 0 px · 59 | 0 px · 59 | 178 px · 56 |
| 1 Rivi | 284 px · 95 | 200 px · 95 | 481 px · 95 | 206 px · 97 |
| 2 Valikko | 325 px · 59 | 241 px · 59 | 463 px · 59 | 206 px · 53 |
| 3 Kenttä | 258 px · 59 | 174 px · 59 | 437 px · 59 | 206 px · 85 |
| 4 Lukema | 325 px · 83 | 241 px · 83 | 463 px · 83 | 206 px · 85 |

- Puhelimessa kaikissa neljässä suunnassa jokainen yläpalkin kohde on
  vähintään 24 px (tilapiste 32 × 32, otsikko ≥ 32 px korkea, lukema ≥ 32 px)
  ja otsikko saa kaksi riviä. Puhelimessa otsikon alku on tuotannon tapaan
  shellin kelluvien valikko- ja kotipainikkeiden jälkeen, joten leveys on
  206 px; koko otsikko on ⋯-valikon otsakkeessa.
- Ei päällekkäisiä eikä leikkautuneita kohteita yhdessäkään suunnassa ja
  ikkunassa. Kirjoituskentän painikkeet eivät mene päällekkäin (myöskään
  agentin työskennellessä), 359 px:n sarakkeessakaan.
- Työpöydällä otsikkopainikkeen korkeus on 22 px ja tilapisteen 20 × 24 px
  (tuotannon nykyiset); kierros ei muuta niitä.

## Suositus

**4 · Lukema.** Se on ainoa suunta, joka antaa otsikolle tilaa kapeassakin
sarakkeessa (241 px 359 px:n sarakkeessa, 325 px 443 px:n) **ja** pitää työtilan,
Gitin, kontekstin ja mallin yhdellä silmäyksellä ja napautuksella. Se on myös
puhelimen jo hyväksytty yläpalkki (`design.md`, Puhelimen yläpalkki) kaikilla
leveyksillä, joten selitykset (Selitä-kortit), testit ja ohjeet ovat yhdet ja
työpöydän ja puhelimen yläpalkit lakkaavat erkanemasta.

Hinta: yläpalkki on aina 24 px korkeampi (59 → 83 px), myös 1600 px:ssä
jossa vanha rivi mahtuisi; kapeassa sarakkeessa ja puhelimessa Opas,
Rinnakkain ja Paneeli ovat kahden napautuksen takana (puhelimessa ne ovat jo
nyt); lukemarivin työtilan nimi lyhenee kapeassa sarakkeessa ("asiaksk…").

Muut:

- **2 Valikko** on halvin: ei lisäkorkeutta ja otsikko leveä. Hinta: Git, konteksti
  ja malli ovat aina kahden napautuksen takana (varoitus näkyy vain pisteenä).
  Valitse tämä, jos 24 px ei kelpaa.
- **1 Rivi** pitää kaiken yhden napautuksen päässä, mutta maksaa 36 px
  korkeutta joka leveydellä, ja kapeassa sarakkeessa alarivi on ahdas
  (työtila, mallin nimi ja prosentti pudotettu).
- **3 Kenttä** antaa otsikolle vähiten tilaa kapeassa sarakkeessa (174 px;
  Git-siru ja ⋯ jäävät otsikon viereen) ja lisää rivin kirjoituskentän
  yläpuolelle, joka on jo ahtain osa. Sen vahvuus on, että paneelipainikkeet
  ovat puhelimessakin yhden napautuksen päässä. Sen hinta on kentän rivi, ei
  yläpalkki, ja jakaa tilan Merkit-palkin kanssa.

## Mitä näkymä olettaa hostilta

Ei mitään. Kaikki on keksittyä: keskustelu, työtila, Git-tila (2 julkaisematonta
commitia, 3 muutosta), konteksti 71 %, malli ja paneelin sisältö. Painikkeet
muuttavat vain omaa tilaansa (painettu/ei), eivät avaa paneeleita.

## Päätökset myöhempää tarkistusta varten

1. **Ikkunat kehyksissä.** Mikä: saman dokumentin `srcdoc`-kehykset. Vaihtoehto:
   ei kehyksiä, jolloin vain katsojan oma leveys näkyy. Miksi: tuotannon
   yläpalkki ja kuori reagoivat mediakyselyihin ja mittaavat rivinsä
   (`HeaderShortening`), joten sama sivu ei voi näyttää 1000 ja 390 px:ää
   ilman omaa dokumenttia; kutsuva konduktori hyväksyi kehykset kysyttäessä.
2. **Löydös D7 (Malli-ruutu "GPT-…" 390 px:ssä) ei ole tässä kierroksessa.**
   Mikä: se on työtilan etusivun ruuturivissä (`WorkspaceStrip`), ei
   keskustelun yläpalkissa. Vaihtoehto: sama kierros kattaa molemmat. Miksi:
   eri pinta ja eri komponentti; keskustelun yläpalkin lukema näyttää mallin
   puhelimessa kokonaan ("Opus 5.5"). Ehdotus: oma pieni kierros tai suora
   toteutus, jossa kolme ruutua pinotaan puhelimessa kukin koko rivin
   levyiseksi.
3. **Kiinteät kynnykset 460 ja 520 px sarakkeen leveydelle.** Mikä: kapea
   sarake pudottaa suunnissa 1–4 tietyt kohteet kiinteän säännön mukaan, ei
   sisällön mittauksen. Vaihtoehto: tuotannon mittaava lyhennys. Miksi: sama
   leveys antaa aina saman yläpalkin, ja mittaus oli juuri se, joka jätti
   otsikon nollaan. Lukemat ovat arvioita 359 ja 443 px:n sarakkeille.
4. **Malli ei siirry kenttään suunnassa 3.** Kirjoituskenttä näyttää mallin jo
   (tuotannossa on molemmat), joten suunta 3 jättää mallisirun pois yläpalkista
   (puhelimen lukema: työtila · Git). Vaihtoehto: pitää sirun yläpalkissa.
5. **Puhelimen otsikko saa kaksi riviä, alku shellin painikkeiden jälkeen.**
   Vaihtoehto: otsikko omalle koko leveyden riville shellin painikerivin alle
   (noin +40 px). Miksi: tuotannon asettelu (100 px kelluville painikkeille)
   säilyi; otsikon leveys 206 px riittää kahteen riviin, ja koko otsikko on
   ⋯-valikon otsakkeessa.
6. **Löydös D3: kirjoituskentän päällekkäisyyttä ei toistunut.** Tuotannon
   kentän rivi mahtuu 359 px:n sarakkeeseen sekä lepotilassa että agentin
   työskennellessä (Pysäytä, tapa); päällekkäisyyttä 364 px² ei syntynyt
   keksityllä sisällöllä. Raportoitu havainto voi riippua oikeasta
   luonnoksesta, jonosta tai kapeammasta sarakkeesta; sitä ei väitetä
   korjatuksi.
7. **1000 px paneeli auki ei ole omaa ikkunaa.** Tuotanto antaa keskustelulle
   360 px sekä 1000 että 1280 px:ssä paneelin ollessa auki (jakajan rajat),
   joten 1280 px:n ikkuna on myös D3:n 1000 px:n tapaus.
8. **Työpöydän pienet kohteet.** Otsikkopainike (22 px) ja tilapiste
   (20 × 24 px) pysyvät tuotannon kokoisina; D6 koski puhelinta.
9. **Konteksti 71 % esimerkkinä.** Valittu, jotta Valikko-suunnan varoituspiste
   näkyy; toisessa arvossa piste puuttuu.

## Kysymykset

1. Mikä suunta: 1 Rivi, 2 Valikko, 3 Kenttä vai 4 Lukema (suositus)?
2. Kelpaako 4:n +24 px yläpalkin korkeuteen myös leveällä ikkunalla, vai
   pitääkö leveän ikkunan pysyä yhdellä rivillä (silloin 2 Valikko leveään ja
   4 kapeaan: kaksi yläpalkkia, jotka näyttävät eri tavalla)?
3. Saavatko Opas, Rinnakkain ja Paneeli olla kapeassa sarakkeessa ja
   puhelimessa kahden napautuksen takana (⋯), vai pitääkö ne tuoda
   yhdelle napautukselle (silloin 1 tai 3)?
4. Puhelimen otsikko: kaksi riviä shellin painikkeiden vieressä (nyt) vai
   oma rivinsä niiden alla?
5. D7 (Malli-ruutu puhelimessa) omaksi kierrokseksi vai suoraan
   toteutukseen?

## Evidenssi

Gitin ulkopuolella `/var/tmp/agent-keep/proto-header-crowding/`:
`check/` (check-roundin 48 kuvaa), `shots/` (ikkunat 1600 / 1280 / 1000 / 390
suunnittain, vaalea ja tumma, ⋯-valikko ja puhelimen lukema auki),
`measure.txt` ja `measure.json` (otsikon leveys, yläpalkin korkeus,
päällekkäisyydet ja pienet kohteet) sekä `round-1-offline.html`
(rakennettu sivu).

## Seuraava kierros

Jos valitaan 4 (tai 2), ehdotan toteutusta ilman uutta kierrosta:
`AgentHeader` piirtää otsikkorivin ja lukemarivin kaikilla leveyksillä,
`useHeaderShortening` ja sen seitsemän askelta poistuvat ja tilalle tulee
sarakkeen leveyden kynnys paneelipainikkeille; `usePhoneHeaderReadout` ja
`PhoneHeaderFacts` palvelevat kaikkia leveyksiä; puhelimen kohteet
vähintään 32 px. Labin vertailu tämän kierroksen ikkunoihin todisteeksi.
Jos haluat yhdistelmän (esim. 4 leveällä ja 2 kapealla) tai otsikon omalle
riville puhelimessa, toinen kierros vertaisi vain niitä.
