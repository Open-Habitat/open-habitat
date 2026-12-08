# Työtilan oletusmalli 1 · 8.12.2026

Issue `workspace-default-models`. Suunnat, host-faktat, myöhemmin
tarkistettavat päätökset ja kysymykset ovat sen `result.md`:ssä.

Akseli: **missä työtilan oletusmalli asuu ja kenen se on**, ja siitä
seuraava sääntö työntekijän mallille.

- **Nyt**: nykytila. Yksi oma oletus (Asetukset › Tekoäly, Pi:n
  `~/.pi/agent/settings.json`). Työntekijä saa profiilinsa mallin tai oman
  oletuksen, eikä rivi kerro kumman.
- **1 · Ruutu** (suositus): Malli-ruutu työtilan yläriville Äänen viereen,
  henkilökohtainen asetus. Työntekijä: profiili → työtilan oletus → oma
  oletus.
- **2 · Lista**: Asetukset › Tekoäly › Työtilojen oletukset, henkilökohtainen.
  Työntekijä: profiili → käynnistäneen keskustelun malli → työtilan oletus →
  oma oletus.
- **3 · Repo**: repositorion `.pi/settings.json`, yhteinen kaikille
  repositorion käyttäjille. Työntekijä: profiili → commitoitu
  repositorion oletus → oma oletus. Commitoimaton muutos näkyy
  keskustelulle mutta ei worktreen työntekijälle.

Jokaisessa suunnassa samat neljä kohtaa: (1) missä oletus asetetaan, (2) uusi
keskustelu ja mallivalitsimen lähderivi, (3) työntekijät, sääntö ja
käynnistys profiililla, (4) mihin oletus tallentuu ja mitä näkymä siitä
sanoo. Yläreunan Työtila-valinta vaihtaa työtilan, jolla on oma oletus
(`aurinkokello`), ja työtilan, jolla ei ole (`kirjasto-api`).

Tuotannosta: `WorkspaceStrip` (työtilan ylärivi), `DefaultModelRow`,
`ModelField`, `ModelListPicker` (Yksi lista), `ModelChip`, `WorkerModel`,
`Segmented`, `ControlButton`, `Surface`, `Icon` sekä react-arian
`DialogTrigger`/`Popover`/`Dialog` tuotannon `ws-popover`-luokilla. Kierroksen
omat: Malli-ruutu (`ws-item ws-square` kuten Ääni), keskustelun alakerran
laatikko, työntekijälista ja tallennuskortti. Valitsimen avautuessaan tekemä
`scrollIntoView` perutaan, koska arviointisivu on pitkä. Kaikki nimet ja
mallit ovat keksittyjä (`text.ts`). Vain suomeksi.

URL: `?v=1|2|3|4&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-08-tyotilan-oletusmalli-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-08-tyotilan-oletusmalli-1 --out <kuvahakemisto>
```
