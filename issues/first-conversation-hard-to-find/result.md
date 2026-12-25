# Ensisilmäys, kierros 1

Kierros odottaa valintaa. Havainnot, suuntien hinnat, suositus ja ylläpitäjän
päätökset ovat kierroksen muistiinpanoissa:
`design-system/prototypes/rounds/2026-12-25-ensisilmays-1/NOTES.md`.

Akseli on, mitä ruutu sanoo ensimmäisenä:

1. **Plus** (suositus): iso plus aina samassa paikassa ja Oma selain sen vieressä.
2. **Kenttä**: etusivulla on viestikenttä, ja lähetetty viesti on jo keskustelu.
3. **Järjestys**: nykyinen rakenne, jossa jokaisella työtilalla on nimetty
   Uusi keskustelu -painike ja uuden työtilan lisääminen on siirretty sivuun.

Neljäntenä valitsimessa on *Nyt* vertailuksi. Sama kierros vastaa issueihin
@server-browser-hard-to-find ja @explain-mode-unnoticed.

Rakennettu sivu: `~/.local/state/oh-conductor/proto/first-look-1/offline.html`.

## Tarkistus

- `check-round.mjs`: kaikki suunnat vaaleana ja tummana, 1440 ja 390 px.
- Eristetty kehys (`sandbox="allow-scripts"`) ja Habitatin sisältökäytäntö,
  `#ah-theme=light|dark`, 1280 ja 390 px: painikkeet ja linkit painettiin yksi
  kerrallaan ilman virheitä. Tummana painettiin suunta 1 kokonaan ja muista
  ensimmäinen hetki, koska merkintä on sama kuin vaaleana.
- Puhelimen valikon luettelot alkavat kaikissa suunnissa 284 px:n kohdalta
  kuten nyt.

Kukaan tuotetta ennen näkemätön ei ole vielä kokeillut suuntia, joten
hyväksymisehto uudesta ihmisestä on auki.

Kierroksella löytyivät erilliset virheet @rail-browser-tile-looks-disabled ja
@icon-wish-looks-like-message-field.
