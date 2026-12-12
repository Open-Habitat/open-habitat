# Editori oikealle · kierros 2 · 12.12.2026

Issue `proto-editor-right-panel`; suunnat, suositus, päätökset ja kysymykset
ovat sen `result.md`:ssä. Kierros 1 valitsi suunnan Yksi paikka (editori on
oikean puolen yksi asukas kuten näkymä); tämä kierros kysyy, miten editorin
tiedostoselain näytetään, kun sen ei tarvitse olla koko ajan esillä.
Akseli: **miten pääsee tiedostosta toiseen, kun puu ei ole aina näkyvillä.**

1. **Sivupuu**: Tiedostot-painike avaa puun editorin viereen ja se pysyy auki.
2. **Pikahaku**: hakukenttä palkissa, lista viimeisimmistä ja nimellä, Selaa kansioita.
3. **Polku**: polku osina, osa avaa kansion tiedostot ja luo uuden tiedoston.
4. **Arkki**: puu väliaikaisena arkkina editorin päällä, sulkeutuu valintaan.

Sama kaikissa: tiedostolinkki keskustelussa avaa tiedoston suoraan (yleisin
tapa), avatut tiedostot välilehtinä, puhelimella paneeli peittää keskustelun.
Sivulla ”Alusta: vain keskustelu ja näkymä” aloittaa tilanteesta, jossa
editoria ei ole vielä avattu. URL: `?v=1|2|3|4&theme=light|dark`.

Tuotannosta tulevat kuori, keskustelu, tiedostolinkit (`FileLinkContext`),
paneelin otsikko ja ohjaimet; kierroksen omaa ovat asettelu, tiedostonvalitsimet
(`EditorBody`, `Tree`, `QuickOpen`, `Crumb`) ja vastineet VS Codelle ja
näkymän sisällölle. Sisältö on `text.ts`:ssä, kaikki keksittyä.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-12-editori-oikealle-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-12-editori-oikealle-2 --out <kuvahakemisto>
```
