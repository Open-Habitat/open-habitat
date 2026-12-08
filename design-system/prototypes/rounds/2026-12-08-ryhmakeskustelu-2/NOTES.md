# Ryhmäkeskustelu 2 · 8.12.2026

Issue `proto-multiplayer-views`, kierros 2. Suunnat, host-tiedot,
myöhemmin tarkistettavat päätökset ja kysymykset ovat sen `result.md`:n
osiossa ”Kierros 2”.

Ensimmäisen kahden ihmisen kokeilun löydökset
(`multiplayer-live-test-findings`) yhdellä sivulla yhtenätoista ruutuna:
nimi, kutsut sivupalkissa, sivupalkki yhtenä vierityksenä, kutsuhetki,
viestit monen kesken, osoittaminen, läsnäolo ja tila, osallistujan
tilalaatikko, oikeudet keskustelulle, tiivis otsake ja omistajan ilmoitus.
Ruudun sarakkeet ovat rinnakkain: ensin tuotanto tänään (**Nyt**, main),
sitten suunnat. Ruuduissa 2, 5, 7, 8 ja 10 on lisäksi puhelinrivi.
Tilannevalinta (ruudut 1, 2 ja 8) koskee kaikkia sarakkeita.

Valitsimen kaksi suuntaa ovat kierroksen 1 suunnat, ja valittu sarake on
jokaisessa ruudussa korostettu:

- **1 · Paikat**: jokainen löydös korjataan siinä, missä se näkyy tänään.
- **2 · Ihmiset yhdessä**: Ihmiset-paneeli kantaa läsnäolon,
  kirjoittamisen, agentin työn, oikeudet ja kutsun, ja agentti päättää
  itse, onko viesti sille.

Nimiruudussa on yksi ehdotus (”1 ja 2”), koska nimi ei riipu suunnasta.

## Rajaus

Tuotannosta muuttamattomina tulevat `AgentHeader`, `AgentNavItem`,
`UserMessage`, `AssistantMessage`, `Composer`, `Markdown`, `PersonAvatar`,
`ParticipantMessage`, `ConversationLine`, `SharedCard`, `SharedViewer`,
`Button`, `Checkbox`, `Icon`, `multiplayerText` ja tuotannon CSS.
Sovelluskerroksen osat (ihmisrivi, kutsuikkuna, hyväksyntäkortti, Jaettu
kanssasi, osallistujan nauha) on kirjoitettu `parts.tsx`:ään tuotannon
luokilla ja tekstiluettelolla kuten kierroksessa 1. Työtilarivit ja
nykyisen sivupalkin erilliset vieritysalueet ovat yksinkertaistettuja
jäljitelmiä. Ihmiset, työtilat ja tekstit ovat keksittyjä (`text.ts`), ja
sivu on vain suomeksi.

URL: `?v=1|2&s=<ruutu>&theme=light|dark`. Ruudut: `nimi`, `kutsut`,
`sivupalkki`, `kutsu`, `viestit`, `osoittaminen`, `tila`,
`osallistujan-tila`, `oikeudet`, `otsake`, `ilmoitus`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-08-ryhmakeskustelu-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-08-ryhmakeskustelu-2 --out <kuvahakemisto>
```
