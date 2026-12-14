# Miten ensimmäinen tiedosto löytyy?

Avaa editori keskustelun otsikkorivin kuvakkeesta. Etsi `ohjelma/lauantai.txt`.
Kokeile myös sulkea valinta Escillä ja avata se Tiedostot-painikkeesta.
Kirjoita tiedostoon, sulje editori ja avaa se uudelleen. Yritä vaihtaa tiedostoa
ennen tallennusta. Tallennus muuttaa vain tämän sivun esimerkkiaineistoa.

Vaihda suuntaa alapalkista tai näppäimillä 1–3 tai ←/→ tekstikentän ulkopuolella.
R aloittaa kokeen alusta. Suunnan vaihto aloittaa myös uuden kokeen, joten
vertaa keskeneräisen tekstin säilymistä yhden suunnan sisällä. Lukuhäiriö
estää seuraavan avauksen ensimmäisen kansioluvun.

- **Polku:** oikea EditorPath saa tyhjän juuripolun avauspyyntönä. Sulje
  Tiedostot-painikkeesta tai Escillä. Keskustelun tekstin napsautus ei
  Chromium-kokeessa sulkenut tätä ei-modaalista valitsinta.
- **Kansiot:** avaa ja sulje kansioita listan sisällä. Sisarkansiot jäävät näkyviin.
- **Haku:** rajaa ensin kansion nimellä, paina Enter ja rajaa tiedoston nimellä.
  Ylös ja alas vaihtavat ehdotusta. Haku ei käy läpi alikansioita.

Keskustelu on rajattu otsikkoriviin ja esimerkkiviesteihin. Puhelinkoossa
otsikon editorikuvake pidetään näkyvissä kaikissa suunnissa vertailun vuoksi.
Tiedoston valinnan jälkeen käytössä ovat sama BrowserEditor, CodeMirror ja
Polku. Kansioiden ja tiedostojen sisältö tulee muistista. Kokeilu ei mallinna
palvelinta, linkeistä avaamista, VS Codea tai selaimen uudelleenlatausta.

Aja `design-system/prototypes/`-hakemistossa:

```sh
node build-round.mjs rounds/2026-12-14-tyhja-editori
node check-round.mjs rounds/2026-12-14-tyhja-editori --out "$TMPDIR/tyhja-editori"
```
