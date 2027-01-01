# Kierros 3: miten jätän allekirjoituksen pois?

**Suosittelen Kytkintä.** Näen Asetusten Teams-sivulta, onko allekirjoitus käytössä. Kun otan sen takaisin käyttöön, saan omat sanani takaisin. **Kenttä** on pienin, mutta tyhjentäminen hävittää tekstin. **Esimerkki** säilyttää sanat ja näyttää niiden paikan, mutta muokattava kohta pitää tunnistaa.

Vaihda sanat ja paina **Seuraava viesti**. Lupakortissa ei ole allekirjoituksen säätimiä. Hae asetusta sanalla *allekirjoitus* tai viestistä kopioidulla tekstillä. Kokeile myös **Aina mukana**. Valitaanko Kytkin ja oma Teams-sivu? Toteutus tarvitsee tilikohtaisen tekstin ja käyttövalinnan, tiedon poistettavuudesta ja luvan juuri näytetylle viestille. Kierros ei muuta tuotetta eikä lähetä viestejä.

[Rakennus, kokeilu ja videon ohjaus](../../design-system/prototypes/rounds/2027-01-01-teams-signature-3/NOTES.md)

### Tarkistus, kierros 3

`check-round.mjs` (88 kuvaa) ja `check-view.mjs` (222 kuvaa) läpäisivät tarkistukset. Jälkimmäinen vertasi kortin tekstiä lähetysehdotukseen Habitatin sisältöpolitiikalla eristetyssä kehyksessä ja kokeili myös hakua, näppäimistöä, monirivistä tekstiä, poistamista ja palautusta. Molemmat teemat, leveydet 390, 760, 900, 1280 ja 1920 px. Synteettiset kuvat: `/var/tmp/agent-keep/teams-signature-3-kvvek96gp1/`.

`scripts/test-web-fast.sh` (3 277 testiä) sekä tuotteen `permission-question.spec.ts` ja `settings-search.spec.ts` (17 tapausta) läpäisivät tarkistukset.

## Kierros 2: missä kirjoitan agentin allekirjoituksen?

[Suunnat, kokeiluohjeet, Teamsin muotoilu ja videon ohjaus](../../design-system/prototypes/rounds/2027-01-01-teams-signature-2/NOTES.md). Rakennus: `node design-system/prototypes/build-round.mjs rounds/2027-01-01-teams-signature-2`.

**Suosittelen suuntaa 1 ja nimeä Agentin allekirjoitus.** Ensimmäinen viesti on valmis lähetettäväksi tekstillä *Lähetetty tekoälyagentin avulla*. Se pitää paikkansa myös sanellessa. Vaihda sanat englanniksi, valitse käyttö vain tähän viestiin ja kokeile **Seuraava viesti**. Tee sitten sama pysyvästi. **Oma rivi · 1** näyttää vertailuksi alkuperäisen valinnan.

1. **Paikallaan** antaa kirjoittaa viestin loppuun ja päättää vasta sitten, käytetäänkö sanoja jatkossakin. Viesti pysyy näkyvissä, mutta puhelimessa muokataan vieritettävässä kentässä.
2. **Oma oletus** avaa tilin tekstin ja näyttää viestin lopun kirjoittaessa. Se sopii pysyvään vaihtoon, mutta kertamuutosta varten on huomattava vaihtaa kohdetta.
3. **Valikoima** antaa vaihtaa kieltä yhdellä valinnalla ja säilyttää useita omia tekstejä. Uuden kirjoittaminen vaatii yhden vaiheen enemmän.

**Kirjoitetaanko allekirjoitus viestin lopussa, erillisessä muokkaimessa vai omasta valikoimasta valiten?** Kaikissa voi jättää sen kerran pois ja kytkeä sen pois Microsoft-tilin asetuksista. Kokeile myös *Aina mukana*. Toteutus tarvitsee tilikohtaisen tekstin ja tiedon poistettavuudesta. Vapaa teksti ei yksin takaa mainintaa agentista. Nykyinen kortti näyttää viestin, mutta lähetykseen tarvitaan vielä samaan lopulliseen sisältöön sidottu kertalupa. Kierros ei muuta tuotetta.

### Tarkistus, kierros 2

`check-round.mjs` (108 kuvaa) ja `check-view.mjs` (180 kuvaa) läpäisivät tarkistukset. Jälkimmäinen vertasi esikatselun tekstiä lähetysehdotukseen, kokeili näppäimistöä, viestikohtaisia ja pysyviä valintoja sekä päätöksiä eristetyssä kehyksessä molemmissa teemoissa vähennetyllä liikkeellä. Leveydet 390, 760, 900, 1280 ja 1920 px. Synteettiset kuvat: `/var/tmp/agent-keep/teams-signature-2-nhe72dadgw/`. Ei Microsoft-lähetyksiä.

`scripts/test-web-fast.sh` läpäisi tarkistukset (3 274 testiä). Tuotteen `permission-question.spec.ts` läpäisi yhden kuormitetun ajon kokonaan. Tavallisessa ajossa ja toisessa kuormitetussa ajossa yksi kahdeksasta tapauksesta jäi viimeisen virkkeen tarkistukseen. Erillinen havainto `@teams-preview-keyboard-scroll-check`; tuotetestiä ei muutettu.

## Kierros 1: miten agentin osuus näkyy lupaa kysyttäessä?

[Kierros 1: sanamuodot, Microsoftin rajat, toteutustarpeet ja videon ohjaus](../../design-system/prototypes/rounds/2027-01-01-teams-line-1/NOTES.md). Valitse **Pitkä viesti**, vertaa **Nykytilaan** ja vaihda suuntaa näppäimillä 1–3. Kokeile sitten saneltua viestiä ja pakollista riviä. **Sanamuoto** näyttää suomen ja englannin rinnakkain, **Viesti: FI** vaihtaa viestin englanniksi suomenkielisessä Habitatissa.

1. **Viestissä** näyttää vastaanottajalle lähtevän tekstin kokonaisena. Rivin voi poistaa tilin asetuksista, ellei ylläpitäjä vaadi sitä.
2. **Oma rivi** erottaa rivin ja sen säännön. Valinta voi poiketa asetuksesta yhden viestin ajan.
3. **Työnjako** erottaa kirjoittamisen, viimeistelyn ja pelkän lähetyksen. Lähettäjä vastaa kuvauksen oikeellisuudesta.

**Valitaanko Viestissä ja ”Lähetetty tekoälyagentin avulla” myös omalle tekstille?** Suosittelen tätä, koska lähetysreitti tiedetään varmasti, tekstin tekijää ei. Oletuksena rivi on mukana, ja Habitatin ylläpitäjä voi vaatia sen Microsoft-organisaatioittain. Oikeus lähettää ja erillinen lupa joka lähetykseen säilyvät.

Kierros ei muuta tuotetta. Toteutus tarvitsee tilin ja organisaation säännön, koko viestin ja hyväksynnän sitomisen juuri siihen lähetykseen. Nykyinen tekstitiivistelmä ei riitä. Korjaus koskee luonnosta: lähetetyn viestin muokkausta ei ole nykyisissä työkaluissa. Valinta ja toteutus ovat avoinna.

## Tarkistus

`node design-system/prototypes/build-round.mjs rounds/2027-01-01-teams-line-1` rakentaa yhden HTML-tiedoston. `check-round.mjs` (108 kuvaa) sekä kierroksen `check-view.mjs` läpäisivät tarkistukset. Jälkimmäinen kokeilee Habitatin sisältöpolitiikalla eristetyssä kehyksessä molemmat teemat, vähennetyn liikkeen, näppäimistön, valinnat ja päätökset sekä leveydet 390, 760, 900, 1280 ja 1920 px. Synteettiset kuvat: `/var/tmp/agent-keep/teams-line-1-tfp9eybed9/`. Ei Microsoft-lähetyksiä.
