# Työntekijöiden siirto · kierros 1 · 29.11.2026

Issue `conversation-worker-takeover`. Suunnat, suositus, oletukset hostilta
ja kysymykset Jarille ovat issuen `result.md`:n kohdassa *Kierros 1*.

Tarina: keskustelu *Yöjohtaja 28.11.* käynnisti illalla kolme workeria ja
avustajan *katselmoija* ja arkistoitiin aamulla. Uusi keskustelu
*Yöjohtaja 29.11.* jatkaa työtä. Siirrettäviä on neljä: työssä oleva
worker, worker, jolla on avoin kysymys pääagentille, odottava avustaja ja
yhdistämättä päättynyt worker, jonka haara on tallessa.

Akseli: **missä siirto tarjotaan ja siirtyykö joukko kerralla vai
työntekijä kerrallaan**.

- **1 Arkistosta**: arkistoidun keskustelun alaosa (tuotannon
  `ArchivedFoot`) luettelee sen työntekijät ja tarjoaa *Siirrä
  työntekijät…*. Ikkunassa (puhelimessa alaosan levy) valitaan
  kohdekeskustelu ja siirrettävät, ja siirron jälkeen näkymä siirtyy
  kohdekeskusteluun.
- **2 Riveittäin**: uuden keskustelun nauhassa on katkoviivainen merkki
  *Yöjohtaja 28.11. · 4*. Paneelissa edellisen keskustelun työntekijät ovat
  omana ryhmänään, jokaisella rivillä *Ota tähän*, ja vahvistus avautuu
  rivin alle; ryhmän otsikossa *Ota kaikki tähän*.
- **3 Tarjous**: uusi keskustelu tarjoaa kentän yllä olevassa kortissa
  arkistoidun keskustelun elävät työntekijät valintaruutuineen;
  *Jatka…* näyttää vahvistuksen samassa kortissa, *Ei nyt* piilottaa sen.

Lopputulos on kaikissa sama. Uudessa keskustelussa työntekijät ovat sen
omia (nauhan merkit, paneeli, rivi sivupalkissa kysymysmerkkeineen),
avoin kysymys näkyy paneelissa, ja aikajanalla on hostin merkintä, jonka
agentti lukee samana tekstinä; agentti tarttuu kysymykseen. Vanha
keskustelu kertoo alaosassaan ja aikajanallaan, minne työntekijät
siirtyivät ja ettei se enää vastaa niiden puolesta, ja tarjoaa *Avaa
Yöjohtaja 29.11.*.

## Rajaus

Kierros kokoaa tuotannon kehyksen (`AppShell`, `WorkspaceRail`,
`AgentNavItem`), keskustelun (`ConversationFrame`, `ConversationTimeline`),
kentän (`Composer`), arkistoidun keskustelun alaosan (`ArchivedFoot`) ja
työntekijämerkin (`WorkerMark`) muuttamattomina. Nauhan merkit ja paneeli
ovat kierroksen omia mutta käyttävät tuotannon `ah-bg-*`-luokkia, koska
tuotannon `BackgroundStrip` tarvitsee elävän prosessinäkymän. Sivupalkin
*Arkistoitu*-osio on kierroksen oma, jotta vanhaan keskusteluun pääsee
yhdellä painalluksella. Ihmiset, työtila ja ajot ovat synteettisiä.

Yläpalkki: *Tilanne* (Siirrettävät (oletus), Vahvistus, Jälkeen: uusi
keskustelu, Jälkeen: vanha keskustelu), *Leveys* (Työpöytä; Puhelin näyttää
keskustelun 390 px sarakkeessa, oikea puhelinasettelu näkyy 390 px
ikkunassa), Teema, Alusta. URL:
`?v=1|2|3&state=list|confirm|new|old&width=desk|phone&theme=light|dark`
(muuten teema tulee `initialTheme()`ista).

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
round=design-system/prototypes/rounds/2026-11-29-tyontekijoiden-siirto-1
node "$round/build.mjs"   # dist/2026-11-29-tyontekijoiden-siirto-1/offline.html
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node "$round/check.mjs" design-system/prototypes/dist/2026-11-29-tyontekijoiden-siirto-1/offline.html <out> [--quick]
```

`check.mjs`:n alku kertoo, mitä se tarkistaa.
