# Palkin tila, kun keskustelu kysyy sinulta lupaa · kierros 1 · 10.12.2026

Issue `proto-multiplayer-views`, vaiheen 8 kierros 2 (kierroksen 1 suunta
1 Palkissa valittiin). Suunnat, kysymykset ja myöhemmin tarkistettavat
päätökset ovat issuen `result.md`:n ensimmäisessä osiossa.

Tuotannossa työkalun lupa, osallistujan odottava pyyntö ja agentin kysymys
näyttävät palkissa samalta kuin uusi vastaus: merkin `waiting`-tila Sinun
vuorosi -osiossa. Kierros vertaa kolmea tapaa erottaa ne, kaikissa
keskusteluissa eikä vain moninpelissä.

Akseli: **miten kysyminen erottuu uudesta vastauksesta ja työstä**.

- **1 Merkki**: avain- tai kysymysmerkkikuvake rivin merkin kulmassa,
  kapean palkin renkaassa, työtilarivillä ja puhelimen valikon luvussa.
- **2 Sana**: Lupa, Pyyntö tai Kysyy ajan paikalla vuoron värisenä
  pillinä; kapeassa palkissa sana kuvakkeen alla, työtilarivillä ”1 lupa”,
  puhelimen yläpalkissa ”3 lupaa”.
- **3 Kärjessä**: kysyvät rivit Sinun vuorosi -osion kärkeen omaan
  ryhmäänsä vuoron sävypohjalla; kapeassa palkissa ensimmäisinä
  sävypohjalla, valikon ja työtilarivin luku vuoron värinen.

Joka suunnassa näkyvät rinnakkain leveä palkki, kapea palkki, avattu
keskustelu ja puhelimen yläpalkki valikko auki (390 px leveänä samalla
sivulla, ei kehyksiä). Kysyvän rivin avaaminen tuo päätöksen avattuun
keskusteluun; Salli, Älä salli tai vastaus siirtää rivin heti Käynnissä
-osioon, jossa se näyttää muutaman sekunnin ”Sallittu”, ”Ei sallittu” tai
”Vastattu”. Yläpalkin *Uusi lupapyyntö saapuu* tuo uuden kysyvän rivin.
390 px leveällä sivulla näkyvät vain puhelin ja avattu keskustelu.
URL: `?v=1|2|3&theme=light|dark`.

## Rakenne

Tuotannon osat: `NowSections` (myös kapeana, `NowDot`), `AgentNavItem`,
`QuietSection`, `WorkspaceNavRow`, `ControlButton`, `Icon` ja puhelimen
valikkomerkin `.ah-navigation-badge`. Kierroksen merkit viedään tuotannon
riveihin (`Decor`, MutationObserver), joten rivit pysyvät tuotannon
riveinä. Kierroksen omia ovat kuvakemerkki, sanapilli, ryhmäotsikot ja
sävypohja, avatun keskustelun päätösosa (pelkistetty telakka) ja
puhelimen yläpalkki. Keskustelut, työtilat ja komennot ovat keksittyjä
(`text.ts`). Sivu ei tee verkkopyyntöjä. Vain suomeksi.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-lupa-palkissa-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-lupa-palkissa-1 --out <kuvahakemisto>
```

Tarkistus avaa joka suunnassa kysyvän rivin puhelimen palkista ja päättää
sen (1 Salli, 2 Älä salli ja uusi pyyntö, 3 vastaus).
