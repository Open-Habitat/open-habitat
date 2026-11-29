# Muistilapun kysymykset agentin ohjeena, kierros 2 · 29.11.2026

Issue `admin-onboarding-note-questions`. Suunnat, suositus ja kysymykset
Jarille ovat issuen `result.md`:n kohdassa *Kierros 2*.

Akseli: **kuinka jäsennelty ylläpitäjän ohje on**. **1 Kysymyslista**
(kysymys riville ja valinnainen vapaa ohje), **2 Aiheet** (mitä selvitetään,
miksi, mitä lappuun), **3 Vapaa ohje** (yksi teksti). Kaikissa samat:
Habitatin neljä kysymystä Piilota-painikkeineen, Habitatin aina lisäämä
kehys, *Agentin saama ohje* -koottu teksti ja henkilön keskustelu.

## Rajaus

Tuotannon `OnboardingSettings` (Asetukset › Käyttöönotto) on muuttamaton;
kierros lisää reitin viimeisen rivin *Ohjeet agentille* ja sen paneelin
portaaleilla, kuten kierros 1. Henkilön puoli on tavallinen
agenttikeskustelu käyttöönoton viimeisessä vaiheessa tuotannon
`AssistantMessage`-, `UserMessage`- ja `ToolRow`-palasista. Keskustelu on
käsikirjoitettu mutta seuraa ylläpitäjän tekstiä saman istunnon aikana:
piilotettu tai poistettu aihe jää pois, suuntien 1 ja 2 uusi kysymys
kysytään, ja kentän tekstiä voi muuttaa ennen lähettämistä. Vain suomeksi;
nimet, tiimit ja repot ovat synteettisiä.

URL: `?v=1|2|3&view=admin|person&s=` (ylläpitäjä: `oletus`, `tyhja`,
`piilotettu`; henkilö: `kesken`, `alku`, `valmis`) `&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
round=design-system/prototypes/rounds/2026-11-29-agentin-ohje-kysymykset-2
node "$round/build.mjs"   # dist/2026-11-29-agentin-ohje-kysymykset-2/offline.html
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node "$round/check.mjs" design-system/prototypes/dist/2026-11-29-agentin-ohje-kysymykset-2/offline.html <out> [--quick]
```

`check.mjs`:n alku kertoo, mitä se tarkistaa.
