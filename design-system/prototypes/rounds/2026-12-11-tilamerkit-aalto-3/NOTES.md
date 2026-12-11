# Tilamerkit, aalto 3: Harjat ja korkeus kohtaavat Kehrän · 11.12.2026

Issue `proto-status-marks`, aalto 3. Kaksi valintaa yhteen merkkiin:
aaltokierroksen 2 suunta 2 *Harjat ja korkeus* (8:sta workerista yksi
merkkiä kiertävä aalto, harjat ja korkeus kasvavat joka askeleella 32:een,
toinen aalto 16:sta ja kolmas asukkaan ympärillä 32:lla) ja kierroksen E
suunta 2 *Kehrä* (asukkaan ympärillä kehrä, yksi kaari kutakin prosessia
kohti). Aaltotaulukko on aalto 2:n suunnan 2 taulukko sellaisenaan, Kehrän
geometria kierroksen E.

Akseli: **miten Kehrä ja aalto jakavat asukkaan ympäristön.**

- **Ei sovitusta** (vertailu): molemmat sellaisenaan, kehrä 3,2 yksikön
  säteellä ja aallon kolmas rata 3,35:ssä 32:lla.
- **1 Aallossa** (Kehrä aallossa): 8 workerista alkaen prosessit ovat ensimmäiseen
  aaltoon leikattuja kaaria; alle kahdeksalla kehrärengas kuten E:ssä.
- **2 Sisärata** (Kehrä sisäratana): kehrä pitää sisimmän radan; kun prosesseja on,
  kolmas aalto (24 ja 32) väistyy.
- **3 Himmeänä** (Kehrä himmeänä): kehrä himmeänä (45 %), kun aalto kiertää; kaikki
  radat piirretään.

Sivu liikuttaa vain yhtä näytettä (aalto 2:n korjaus): kaikki nauhojen,
vertailun ja palkkien merkit ovat pysäytettyinä tuotannon vähennetyn
liikkeen muodossa, ja yläpalkin elävä näyte (120 px ja sen 20 px rivikopio)
liikkuu valitulla suunnalla, tilalla ja kuormalla. Nauhoissa 0, 1, 3, 8,
16 ja 32 workeria ja 0, 1, 2 ja 4 prosessia viidessä tilassa; valitse
näyte klikkaamalla nauhan merkkiä tai nuolinäppäimillä nauhan sisällä.
Näyte pysähtyy, kun se ei ole näkyvissä. Liike pois -painike pysäyttää
näytteenkin. URL: `?v=1|2|3&theme=light|dark`.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-11-tilamerkit-aalto-3
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-11-tilamerkit-aalto-3 --out <kuvahakemisto>
```
