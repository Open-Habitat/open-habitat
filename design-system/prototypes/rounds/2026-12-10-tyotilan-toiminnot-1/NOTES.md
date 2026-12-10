# Työtilan toiminnot 1 · 10.12.2026

Issue `proto-workspace-header-actions`. Suunnat, suositus, myöhemmin
tarkistettavat päätökset ja kysymykset ovat sen `result.md`:ssä.

Akseli: **miten C2a-otsakkeen toiminta-alue järjestyy, kun Moninpeli on
matala painike pinossa**: Moninpelin paikka pinossa, sen korostus vihreään
Uusi keskustelu -painikkeeseen nähden ja pienten painikkeiden paikka.
Ruudut (Kuvake, Nimi, Ääni, Malli) ovat ennallaan.

- **Nyt**: tuotanto. Moninpeli on toimintosarakkeen sisarena otsakkeessa, ja
  otsake venyttää sen 120 px korkeaksi.
- **1 · Sarake** (suositus): Uusi keskustelu, Moninpeli, Uusi worktree
  pinona; GitHub, Piilota ja Poista pystysarakkeena oikealla.
- **2 · Pari**: sama, mutta Moninpeli vaaleanvihreänä parina.
- **3 · Git-rivillä**: Uusi keskustelu, Uusi worktree, Moninpeli; pienet
  painikkeet Git-rivin oikeassa päässä.

Jokainen suunta näyttää samalla sivulla neljä oikean levyistä ikkunaa: 1600,
1280, kapea 1000 (työtilan sivu alle 760 px, otsake rivittyy) ja puhelin 390.
Puhelinikkuna asettaa alle 800 px:n rivikoon tokenit itse, koska ikkuna on
kehys eikä oma näkymä. Teema vaihtuu yläpalkista.

Tuotannosta: `WorkspaceStrip`, `WorkspaceActions` (Nyt), `WorkspacePathCopy`,
`WorkspaceGitLayer`, `WorkspaceIcon`, `ControlButton`, `Icon` ja tuotannon
`WorkspaceHeader.css`. Kierroksen omat: suuntien 1–3 toiminta-alue, Malli-
ruudun pinta (`WorkspaceModelTile` hakisi asetukset hostilta) ja sivupalkin
tynkä. Nimet ovat keksittyjä (`text.ts`). Vain suomeksi.

URL: `?v=1|2|3|4&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tyotilan-toiminnot-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-tyotilan-toiminnot-1 --out <kuvahakemisto>
```
