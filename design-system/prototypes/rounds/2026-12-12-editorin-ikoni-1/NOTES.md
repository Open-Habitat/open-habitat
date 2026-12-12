# Editorin kuvake, kierros 1 · 12.12.2026

Issue `proto-editor-icon`. Neljä suuntaa työtilan editorin kuvakkeeksi, kukin
tuotannon komponenteissa (otsakkeen painike kiinni ja auki, Avaa editorissa
-painike, asetushaku), ehdokkaina paikoissa, joissa kuvaketta ei vielä ole
(rail, editorin paneelin välilehti), ja kokoina 16, 20 ja 24 pikseliä päivänä
ja yönä naapureiden (pääte, tiedosto, kansio, mallin Kehys-merkki) vieressä
sekä suurennettuna 24 yksikön ruudukolla.

Akseli: **mitä kuvake kertoo editorista**.

- **1 Kursori**: tekstirivit ja kirjoituskursori, ei kehystä.
- **2 Rivit**: nykyinen ruutu, sisällä rivinumeromarginaali.
- **3 Rinnakkain**: jaettu ikkuna, auki-tilassa oikea puoli täyttyy.
- **4 Kynänkärki**: mustekynän kärki.

Vertailussa ovat lisäksi nykyinen ja Sulut (ei valitsimessa). Piirrokset ovat
omia, eivät minkään editorin logo. Vain editorin kuvake on kierroksen oma;
loput on tuotannon `Icon`, `ControlButton`, `RailPlaces` ja `ModelGlyph`.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-12-editorin-ikoni-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-12-editorin-ikoni-1 --out <kuvahakemisto>
```
