# Miten agentin osuus näkyy lupaa kysyttäessä?

[Kierros 1: sanamuodot, Microsoftin rajat, toteutustarpeet ja videon ohjaus](../../design-system/prototypes/rounds/2027-01-01-teams-line-1/NOTES.md). Valitse **Pitkä viesti**, vertaa **Nykytilaan** ja vaihda suuntaa näppäimillä 1–3. Kokeile sitten saneltua viestiä ja pakollista riviä. **Sanamuoto** näyttää suomen ja englannin rinnakkain, **Viesti: FI** vaihtaa viestin englanniksi suomenkielisessä Habitatissa.

1. **Viestissä** näyttää vastaanottajalle lähtevän tekstin kokonaisena. Rivin voi poistaa tilin asetuksista, ellei ylläpitäjä vaadi sitä.
2. **Oma rivi** erottaa rivin ja sen säännön. Valinta voi poiketa asetuksesta yhden viestin ajan.
3. **Työnjako** erottaa kirjoittamisen, viimeistelyn ja pelkän lähetyksen. Lähettäjä vastaa kuvauksen oikeellisuudesta.

**Valitaanko Viestissä ja ”Lähetetty tekoälyagentin avulla” myös omalle tekstille?** Suosittelen tätä, koska lähetysreitti tiedetään varmasti, tekstin tekijää ei. Oletuksena rivi on mukana, ja Habitatin ylläpitäjä voi vaatia sen Microsoft-organisaatioittain. Oikeus lähettää ja erillinen lupa joka lähetykseen säilyvät.

Kierros ei muuta tuotetta. Toteutus tarvitsee tilin ja organisaation säännön, koko viestin ja hyväksynnän sitomisen juuri siihen lähetykseen. Nykyinen tekstitiivistelmä ei riitä. Korjaus koskee luonnosta: lähetetyn viestin muokkausta ei ole nykyisissä työkaluissa. Valinta ja toteutus ovat avoinna.

## Tarkistus

`node design-system/prototypes/build-round.mjs rounds/2027-01-01-teams-line-1` rakentaa yhden HTML-tiedoston. `check-round.mjs` (108 kuvaa) sekä kierroksen `check-view.mjs` läpäisivät tarkistukset. Jälkimmäinen kokeilee Habitatin sisältöpolitiikalla eristetyssä kehyksessä molemmat teemat, vähennetyn liikkeen, näppäimistön, valinnat ja päätökset sekä leveydet 390, 760, 900, 1280 ja 1920 px. Synteettiset kuvat: `/var/tmp/agent-keep/teams-line-1-tfp9eybed9/`. Ei Microsoft-lähetyksiä.
