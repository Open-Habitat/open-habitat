# Workspace default model: result

**Worker follow-up delivered:** 93e2f900a added the managed Taskfleet
fallback that was missing at the checkpoint below. An explicit profile wins,
then the workspace choice, then the person's default. A temporary choice in
the spawning conversation does not change those defaults.

## Kierros 1: missä oletus asetetaan, mihin se tallentuu ja minkä mallin työntekijä saa

**Lyhyesti:** sivu näyttää ensin nykytilan ja sitten kolme suuntaa. Suunnat
eroavat siinä, missä työtilan oletusmalli on ja kenen se on, ja jokaisella
on oma sääntö työntekijän mallille. Suositus on **1 · Ruutu**: oma asetus
työtilan yläriville Äänen viereen, ja työntekijän malli tulee järjestyksessä
profiilista, työtilan oletuksesta ja omasta oletuksesta. Kysymyksiä on neljä.

Round: `design-system/prototypes/rounds/2026-12-08-tyotilan-oletusmalli-1/`
(`NOTES.md` lists the production parts it reuses). Build and check from the
repository root:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-08-tyotilan-oletusmalli-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-08-tyotilan-oletusmalli-1 --out <dir>
```

The build is `design-system/prototypes/dist/2026-12-08-tyotilan-oletusmalli-1/offline.html`
(self-contained, no network); the picker reads `Nyt`, `1 · Ruutu`, `2 · Lista`,
`3 · Repo`. The check passed for all four in light and dark at 1440 and 390 px
(152 captures, clean console, no horizontal overflow). Screenshots are kept
outside git in `/var/tmp/agent-keep/workspace-default-models/check-1/`.

### Mitä sivulla näkyy

Jokaisessa suunnassa on samat neljä kohtaa, ja yläreunan Työtila-valinnalla
vaihdetaan työtilan `aurinkokello` (oma oletus Opus 5.5) ja työtilan
`kirjasto-api` (ei omaa oletusta) välillä. Oma oletus on Sonnet 5.5.

1. **Missä oletus asetetaan.**
2. **Uusi keskustelu tässä työtilassa.** Yksi lista -mallivalitsin on auki, ja
   sen ensimmäinen rivi kertoo, mistä oletus tulee ("Työtilan oletus: Opus 5.5.
   Oma oletuksesi on Sonnet 5.5."). Mallisirun vieressä lukee lähde (Työtilan
   oletus / Repositorion oletus / Oma oletus / Keskustelun oma malli).
   Valinnan alla on valintaruutu, joka tekee mallista myös työtilan
   oletuksen; nykytilassa sama valintaruutu tekee siitä uusien keskustelujen
   oletuksen, kuten tuotannossa nyt.
3. **Työntekijät.** Sääntö järjestyksessä, ja korostettuna se vaihe, joka nyt
   ratkaisee. Profiilivalinta (`capable` ei nimeä mallia, `sonnet` ja
   `capable-openai` nimeävät) ja Käynnistä työntekijä. Listassa ovat spinoff,
   apuri ja ajastus, ja jokaisen rivin alla lukee, mistä malli tuli. Mallisiru
   on tuotannon `WorkerModel`.
4. **Mihin oletus tallentuu ja mitä näkymä siitä sanoo:** missä, kuka sen
   näkee, mitä terminaalissa itse käynnistetty `pi` tekee, miten työntekijä
   sen saa, sekä tallennettu muoto.

### Suunnat

| Suunta | Missä asetetaan | Tallennus | Työntekijän sääntö | Milloin oikea | Hinta |
| --- | --- | --- | --- | --- | --- |
| Nyt | Asetukset › Tekoäly | `~/.pi/agent/settings.json` | profiili → oma oletus | — | Työtiloilla ei ole omaa oletusta, eikä rivi kerro mallin syytä. |
| **1 · Ruutu** (suositus) | Työtilan ylärivin Malli-ruutu Äänen vieressä, "oma oletus", kun valintaa ei ole | Habitatin henkilökohtainen asetus, kuten työtilan ääni | profiili → työtilan oletus → oma oletus | Oletus kuuluu työtilaan, ja sitä katsotaan työtilan sivulla. Sama sääntö keskustelulle ja kaikille työntekijöille. | Terminaalissa itse käynnistetty `pi` ei tunne asetusta. Kaikista työtiloista ei saa yhtä yhteenvetoa. |
| 2 · Lista | Asetukset › Tekoäly › Työtilojen oletukset | sama kuin 1 | profiili → käynnistäneen keskustelun malli → työtilan oletus → oma oletus | Kaikki oletukset halutaan nähdä ja muuttaa yhdessä paikassa. | Työtilan sivulla ei näy mitään. Työntekijän malli riippuu siitä, mitä keskustelussa sattui olemaan valittuna, eli juuri siitä, mitä issue ei halua. Ajastuksella ei ole keskustelua, joten se noudattaa eri sääntöä. |
| 3 · Repo | Sama Malli-ruutu, mutta muutos kirjoittaa repositorion `.pi/settings.json`:n ja odottaa committia | repositorion `.pi/settings.json` | profiili → commitoitu `.pi/settings.json` → oma oletus | Repositoriolla on yhteinen, kaikkia koskeva mallilinja (esimerkiksi tiimin repositorio). Toimii myös SSH:lla ja ilman Habitatia. | Valinta koskee muita ihmisiä. Commitoimaton muutos näkyy keskustelulle mutta ei worktreen työntekijälle. Oman oletuksen voi ohittaa vain keskustelukohtaisesti. |

### Host-faktat: mitä on nyt

- **Yksi oletus.** Asetukset › Tekoäly › Oletusmalli (`DefaultModelRow`) ja
  Yksi lista -valitsimen "Muuta oletusmallia" kirjoittavat Pi:n oman
  oletuksen `~/.pi/agent/settings.json` (`defaultProvider`, `defaultModel`,
  `defaultThinkingLevel`). `open-habitat agent model` käyttää samaa.
- **Pi lukee jo projektin asetukset.** Pi:n `SettingsManager` yhdistää
  `<cwd>/.pi/settings.json`:n globaalien asetusten päälle (deep merge), joten
  repositorion `defaultModel` voittaa oman oletuksen jo nyt. Habitatin
  keskustelut lataavat työtilan `.pi/settings.json`:n Pi:n projektiluottamuksen
  kautta (`docs/operations.md`, project resources), ja sama koskee Taskfleetin
  Pi-työntekijöitä `~/src`:n alla. Suunta 3 toimii siis natiivisti ilman
  uutta tallennuspaikkaa. Habitatin valitsin ja Asetukset näyttävät nyt
  silti vain globaalin oletuksen, joten repositorion tiedosto vaikuttaa
  mallin valintaan näkymättä.
- **Pi:n oma mallinvalinta kirjoittaa aina globaaliin** (`setDefaultModel`
  muuttaa `globalSettings`-tiedostoa). Repositoriossa, jossa on oma oletus,
  globaalin oletuksen muuttaminen ei vaihda siinä työtilassa mitään.
- **Työtilakohtainen henkilökohtainen asetus on jo olemassa:** työtilan ääni
  (`chooseWorkspaceSound`, `/api/v1/account/preferences`). Ylärivin Ääni-ruutu
  näyttää "· oletus", kun omaa valintaa ei ole. Malli-ruutu toistaa tämän
  mallin.
- **Taskfleet-profiilit:** `~/.taskfleet/config.toml` nimeää profiilit.
  Oletusprofiili (`capable` tässä kokoonpanossa) käyttää Pi:n "ambient"
  mallia eli Pi:n oletusta siinä hakemistossa; muut profiilit antavat
  `pi --model <provider>/<id>` tai `claude --model …`. Worktree tehdään
  commitoidusta tilasta, joten commitoimaton `.pi/settings.json` ei ole
  työntekijällä.
- **Työntekijän näkymä:** `WorkerModel`-siru näyttää mallin nimen, kun
  työntekijän istunto on nimennyt sen. Syytä ei näytetä missään.
- **Ajastettu ajo** käyttää nyt oletusmallia; `scheduled-run-model` lisää
  ajastukselle oman mallin. Tämän kierroksen sääntö sijoittaa sen
  profiilin paikalle: ajastuksen oma malli → työtilan oletus → oma oletus.

### Mitä tuotanto tarvitsisi (suunta 1)

- Henkilökohtainen työtilakohtainen malliasetus samaan preferences-tietoon
  kuin työtilan ääni (mallin tunniste, reitti ja ajattelutaso työtilan
  tunnisteen alla). Uusi kenttä alkaa `contracts/v1/`:stä.
- Keskustelun aloitus työtilassa antaa Pi:lle `--model`/ajattelutason, kun
  työtilalla on oletus. Daemon tekee tämän, koska se jo käynnistää Pi:n
  henkilön nimissä; selain ei päättele mallia.
- Taskfleet-käynnistys (Habitatin taskfleet-laajennus ja ajastukset) antaa
  saman mallin, kun profiili ei nimeä omaa. Tämä on ainoa uusi kohta
  Taskfleetin ja Habitatin välillä: joko Habitat antaa `--model`-argumentin
  ajolle tai Taskfleet saa "workspace default" -syötteen. Ratkaistaan
  toteutusissuessa; arkkitehtuuria (kuka omistaa minkä) se ei muuta.
- Valitsimen lähderivi ja "Tee siitä myös työtilan oletus" Yksi lista
  -valitsimeen, Malli-ruutu `WorkspaceStrip`iin, ja työntekijärivin "Malli:
  …"-lause `BackgroundStrip`iin ja työntekijän otsikkoon. Yksi lista
  -valitsimen "Muuta oletusmallia" -linkki osoittaa työtilassa ruutuun eikä
  Asetuksiin.
- Kun repositoriossa on `.pi/settings.json` jossa on malli, ruutu näyttää sen
  lähteenä (Pi lukee sen joka tapauksessa) eikä tarjoa henkilökohtaista
  asetusta, joka hävisi sille hiljaa.

### Decisions for later review

- **Today's state is the first picker entry (`Nyt`), not a separate page.**
  Alternative: a separate "before" screenshot. Chosen so Jari compares each
  direction against the same simulated data and sees what is missing today
  (the reason for a worker's model).
- **Direction 2 carries the "inherit the spawning conversation's model"
  rule; directions 1 and 3 carry the conductor's ladder.** The brief asked
  for both rules; pairing each with a placement keeps every direction's
  difference visible in its default view. The rule is still a separate
  question below, because placement and rule are independent.
- **A scheduled run has no spawning conversation**, so in direction 2 it falls
  back to the workspace default. Alternative: personal default. Chosen
  because the workspace is the run's only context.
- **The thinking level travels with the workspace default.** Alternative:
  model only, level from the personal default. Chosen because the picker
  already sets model and level together and Pi stores
  `defaultThinkingLevel` beside the model.
- **In direction 3 the person's own default cannot override the
  repository's**, because that is Pi's merge order; the UI says so in
  Settings. Alternative: Habitat passes `--model` from the personal default
  and so overrides the repository. Rejected, because it would make the
  browser behave differently from `pi` in a terminal.
- **The "also make it the default" checkbox stays in the picker** (as it is
  today for the personal default) and targets the workspace default in
  directions 1–3. Alternative: a separate menu entry. Chosen for continuity.
- **Model names are invented** (GPT-6 Astra/Luna, Claude
  5.5 family, DeepSeek Chat) and match the production story fixtures.

### Kysymykset Jarille

1. **Missä oletus asetetaan:** työtilan ylärivin Malli-ruudussa (1), Asetusten
   listassa (2) vai molemmissa niin, että lista on vain yhteenveto?
2. **Henkilökohtainen vai repositorion:** onko työtilan oletus sinun oma
   asetuksesi (1, 2) vai repositorioon commitoitu `.pi/settings.json`, joka
   koskee kaikkia (3)? Suositus: oma asetus, ja repositorion tiedosto
   näytetään lähteenä, kun se on olemassa.
3. **Työntekijän sääntö:** profiili → työtilan oletus → oma oletus (1, 3) vai
   profiili → käynnistäneen keskustelun malli → … (2)?
4. **Terminaali:** saako terminaalissa itse käynnistetty `pi` jäädä omaan
   oletukseesi (suunnat 1 ja 2), vai pitääkö työtilan oletuksen näkyä myös
   siellä? Jos pitää, se puoltaa suuntaa 3 tai ignoroitua paikallista
   `.pi/settings.json`:ää, jota worktreen työntekijä ei kuitenkaan näe.

## Implementation: Decisions for later review

- **Launch-only model flags.** Habitat uses the source workspace ID before creating a worktree and passes the workspace model and thinking as explicit startup flags when no per-conversation or schedule model was supplied. With no override Pi keeps its native project and personal settings order. This avoids mutating either store or changing terminal launches. The Model tile shows the personal model as a personal setting, not a readback of any repository setting.
- **Taskfleet integration belongs at candidate selection.** The pinned v0.21.0 `run create` selects a profile, whose ordered harness candidates include their executable and arguments. Habitat agents start runs and resident helpers via the native CLI, not a central Habitat spawn handler. A CLI shim, invented profile or global Pi setting would alter profile selection, miss launch routes or affect terminal Pi. The upstream fallback input was filed unlaned as Taskfleet `unreasonably-kind-jump`; no Taskfleet model propagation is claimed here. Habitat schedules launch a daemon conversation directly and need no upstream change.
- **Resolve schedules at launch.** An explicit schedule model wins; otherwise the current workspace value is read. The run record captures the selected model from the create response. An unavailable saved model fails visibly rather than silently switching providers.
