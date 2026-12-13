# Vain keskusteluihin – kierros 3: workerin merkki ja agentin viesti

Issue `interactive-only-model-routes`, osa 3. Päätökset, oletukset, suositus
ja kysymys Jarille ovat issuen `result.md`:ssä.

ADR 0046:n neljäs ja viides kysymys: missä kieltäytyminen näkyy, kun yksikään
worker ei käynnistynyt; erottuuko avustajan (residentin) estetty seuraava
kierros kadonneesta tai lopetetusta avustajasta; ja sanooko agentti ilman
raakaa JSONia, mikä malli esti minkä, mikä jatkaa ja mihin se tarvitsee
henkilön luvan. Kierros 1 valitsi Seuraukset ja kierros 2 Keskustelussa;
tämä jatkaa niiden sanoista ("Vain keskusteluihin") ja kierroksen 2
Habitatin rivistä, jonka vastaukset lähtevät agentille.

Tarina: keskustelun malli ja työtilan `kotisivu` oletusmalli vaihdettiin
Kimi K3.1 Codeen (Kimi Code, vain keskusteluihin). Profiililla `nopea` ja
avustajalla `katselmoija` ei ole omaa mallia, joten ne perivät oletuksen.
Worker Raportin PDF-vienti käyttää profiilia `syva` (GPT-6.1 Sol) ja jatkaa.

**Akseli: missä kieltäytyminen pysyy näkyvissä, kun työtä ei syntynyt.**

1. *Viestissä*: kerran keskustelussa, agentin viesti ja Habitatin rivi
   vastauksineen. Workerit-merkki näyttää vain olemassa olevat ajot.
   Avustajan estetty kierros näkyy sen omalla rivillä (avustaja on
   olemassa), ja rivin painike vie keskustelun riville.
2. *Merkissä*: sama viesti ja rivi, ja lisäksi kieltäytynyt pyyntö jää
   Workerit-merkkiin "Ei käynnistynyt" -riviksi samoine vastauksineen,
   kunnes malli valitaan tai pyyntö ohitetaan. Avustajan rivillä on
   vastaukset suoraan.

Kummassakin sama agentin viesti, sama Habitatin rivi, sama estetyn kierroksen
merkki (rengas ja viiva, varoitussävy) ja samat vertailurivit: kadonnut
avustaja (katkoviivarengas, "tila ei tiedossa") ja lopetettu ("lopetettu ·
haara poistettu").

Tilanteet: `worker` (pyyntö kieltäytyi ennen käynnistystä), `avustaja`
(kierros 4 estetty, kierroksen 3 raportti ja haara tallessa), `kooste`
(agentti kertoo kaiken kerralla, ja ajastuksen Päiväraportti rivi linkittää
kierroksen 2 riviin). Kaikki nimet ja mallit ovat synteettisiä.

URL: `?v=` suunta (1–2), `?s=` tilanne, `?theme=light|dark` (muuten
`initialTheme()`).

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-13-vain-keskusteluun-3
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-13-vain-keskusteluun-3 --out <kuvahakemisto>
```

`check.clicks`: Viestissä avaa ja sulkee Workerit-merkin (ei kieltäytynyttä
riviä), vastaa Habitatin rivillä GPT-6.1 Solilla ja näkee workerin
merkissä; avustajatilanteessa avaa Avustajat, painaa Valitse malli
keskustelussa, vastaa DeepSeekillä ja näkee kierroksen 4 käynnissä;
koosteessa avaa ajastuksen. Merkissä käynnistää workerin merkin
"Ei käynnistynyt" -riviltä, jatkaa avustajaa sen riviltä ja ohittaa
koosteen kieltäytyneen pyynnön.
