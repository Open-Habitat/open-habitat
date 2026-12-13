# Tilannekatsaus viestivirrassa · kierros 1 · 13.12.2026

Issue `proto-recap-in-stream`. Suunnat, suositus, päätökset myöhempää
tarkistusta varten ja kysymys ovat sen `result.md`:ssä.

Akseli: **missä kohtaa viestivirtaa tilannekatsauksen kortti elää.** Kortti
ei ole enää kiinni kentän yllä: se on virran rivi viestien tasolla, vierii
niiden mukana, ja siinä on päivitys, asetukset ja sulkeminen.

- **1 · Perässä**: kortti viimeisimmän viestin perässä, kun katsaus
  tehdään; keskustelu avautuu loppuun. Uusi viesti vie vanhentuneen kortin
  pois (nykyinen sääntö), uudempi katsaus tulee taas loppuun. Suljettuna ei
  jää mitään.
- **2 · Lukukohdassa**: kortti Uutta, kun olit poissa -erottimen alla,
  ennen poissa ollessa tulleita viestejä; keskustelu avautuu erottimeen.
  Kortti pysyy siellä, kun keskustelu jatkuu; uudempi katsaus siirtyy uuden
  erottimen kohdalle. Suljettuna erotin jää ja kantaa Näytä katsaus
  -painikkeen.
- **3 · Rivi**: yhden rivin merkintä ("Tilannekatsaus · aika · ensimmäinen
  virke") siinä, missä katsaus tehtiin; painallus avaa tuotannon kortin
  (pienennä-painike otsakkeen alussa). Vanha katsaus jää historiaan
  katkoviivaiseksi riviksi "aiempi · 10.19". Sulkeminen poistaa nykyisen
  rivin; vanhat rivit jäävät.

Sivun kytkimet: **Vaihe** (Palaat / Keskustelu jatkui / Uudempi katsaus),
**Katsaus** (Valmis / Päivitetään / Epäonnistui), **Suljettu**, **Vieritys**
(Avautuu = suunnan oma avautumiskohta / Lopussa / Ylempänä) ja **Teema**.
Ikkunoissa toimivat kortin omat painikkeet: päivitys (valmistuu hetken
päästä), asetukset (näyttää, mihin Asetukset › Tilannekatsaus avautuisi) ja
sulkeminen; suunnassa 3 myös rivin avaus ja pienennys.

Ikkunat ovat saman dokumentin `srcdoc`-kehyksiä oikealla leveydellään:
**Työpöytä · leveä sarake 920** ja **Puhelin 390**. Tuotannosta:
`RecapCard` sellaisenaan, `ConversationFrame`/`Stream`,
`ConversationTimeline` (myös sen Uutta-erotin), `AgentTurn`, `ThinkingRow`,
`ToolRow`, `BashToolCard`, `UserMessage`, `AssistantMessage`, `Markdown`,
`Composer`, `ControlButton`, `Icon`. Kierroksen omia: rivi (3), erottimen
painike (2), asetusten kuvaus ja sijoittelu. Sisältö keksittyä (`text.ts`).
Valitsin on ylhäällä (`data-position="top"`), koska jokaisen ikkunan
alakeskellä on kenttä. Ikkunoissa kenttä ei ota fokusta itsestään, jotta
kaksi vilkkuvaa kursoria ei häiritse arviota.
URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-13-tilannekatsaus-virrassa-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1800 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-13-tilannekatsaus-virrassa-1 --out <kuvahakemisto>
```
