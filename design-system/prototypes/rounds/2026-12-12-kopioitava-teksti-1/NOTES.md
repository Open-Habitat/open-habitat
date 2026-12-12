# Kopioitava teksti agentilta · kierros 1 · 12.12.2026

Issue `proto-copy-to-clipboard`. Suunnat, suositus, kysymykset ja myöhemmin
tarkistettavat päätökset ovat sen `result.md`:n ensimmäisessä osiossa.

Ongelma: kun agentti antaa tekstin, joka pitää liittää muualle (manifesti,
komento, asetuspätkä), henkilö valitsee sen viestistä käsin; kopiointi on vain
vastauksen koodilohkolla. Akseli: **missä teksti asuu, kun se odottaa
kopiointia** (keskustelussa, vastauksessa, tiedostona vai vain muistissa).

- **1 · Kortti**: `agent copy offer` luo kortin (otsikko, esikatselu, Kopioi);
  teksti tallentuu keskusteluun kuten ilmoitus.
- **2 · Lohkot**: ei uutta komentoa; vastauksen jokaisessa lohkossa on
  Kopioi ja koodinpätkän napautus kopioi sen.
- **3 · Tarjous**: teksti on tiedosto, jonka `agent file offer` tarjoaa;
  tarjouskortti ja paneeli saavat Kopioi sisältö -kuvakkeen.
- **4 · Ohimenevä**: kortti, jonka teksti on vain hostin muistissa;
  salaisuus täytetään `{{nimi}}`-paikkamerkin tilalle painalluksella.

Sivun säätimet: Tapaus (lyhyt komento, pitkä JSON-manifesti, salaisuus),
Tila (Heti / Avattu uudelleen: näyttää, mitä kortti on historiasta
luettuna) ja Teema. Kehykset (työpöytä 760, puhelin 390) ovat saman
dokumentin `srcdoc`-kehyksiä; viesti, tulostelaatikko ja tarjouskortti ovat
tuotannon komponentteja, uudet kortit (1, 4) tuotannon ilmoitusluokilla ja
kierroksen omalla CSS:llä. Leikepöytä ei ole käytettävissä hiekkalaatikossa:
painallus näyttää tuloksen (Kopioitu) mutta ei kirjoita mitään. Kaikki sisältö
on keksittyä.
