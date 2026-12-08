# Moninpeli kokonaisuutena 1 · 8.12.2026

Issue `proto-multiplayer-views`. Suunnat, host-tiedot, myöhemmin
tarkistettavat päätökset ja kysymykset ovat sen `result.md`:ssä.

Koko moninpelin polku yhdellä sivulla yhdeksänä ruutuna (vasen lista):
kutsu, liittyminen, keskustelu monen kesken, omistajan hyväksyntä, täydet
oikeudet ja takaisinotto, sivupalkki ja Sinun vuorosi, aloitus ja malli,
osallistujan kuvakaappaus sekä poisto. Ruudun sarakkeet ovat rinnakkain:
ensin tuotanto tänään (**Nyt**), sitten suunnat. Ruuduissa 2, 3 ja 6 on
lisäksi puhelinrivi. Suurenna-painike näyttää yhden sarakkeen leveänä,
jolloin kehykseen tulee myös sivupalkki. Ruuduissa 6 ja 9 tilannevalinta
koskee kaikkia sarakkeita.

Valitsimen kaksi suuntaa ovat kaksi koko polun suuntaa, ja valittu sarake
on jokaisessa ruudussa korostettu:

- **1 · Paikat**: nykyiset osat jäävät paikalleen, ja kunkin
  suunnitelman aukko korjataan siinä, missä se on.
- **2 · Ihmiset yhdessä**: ihmiset, kutsu, oikeudet ja muistetut
  hyväksynnät ovat yhdessä Ihmiset-paneelissa, ja pyyntö ja vastaus
  näkyvät parina.

Jos ruudussa on vain yksi suunnitelma, se näytetään kerran merkinnällä
”1 ja 2”. Jos suunta 1 on ennallaan, merkintä on ”Nyt = 1”.

## Rajaus

Tuotannosta muuttamattomina tulevat `AgentHeader`, `AgentNavItem`,
`UserMessage`, `AssistantMessage`, `Composer`, `ModelChip`, `Markdown`,
`PersonAvatar`, `ParticipantMessage`, `ConversationLine`, `SharedCard`
ja `SharedViewer`, lisäksi `Button`, `Checkbox`, `ControlButton`, `Icon`,
`multiplayerText` ja tuotannon CSS (`Multiplayer.css` luokkineen).
`OwnerPeopleBand`, `InviteDialog`, `WaitingCard`, `ApprovalCard`,
`TakeBackCard`, `SharedWithYouRail` sekä jaetun sivun nauha, kutsu ja
”ei saatavilla” ovat hostin storeen sidottuja sovelluskomponentteja.
Siksi niiden merkintä on kirjoitettu `parts.tsx`:ään tuotannon luokilla,
osilla ja tekstiluettelolla. Ikkunat piirretään kehyksen sisään
tuotannon `ah-modal`/`ah-dialog`-luokilla, koska react-arian modaali
peittäisi koko arviointisivun.

Kierroksen omia osia ovat Ihmiset-paneeli ja kolmiportainen valinta,
vastausrivi ja pari, Muista hyväksyntä -ikkuna, moninpelin merkki ja
sivupalkin `users`-merkki, yksinkertaistettu työtilaotsake (päätetty
ulkoasu on kierroksen `2026-12-01-moninpeli-5` suunta 1), mallivalinta,
kuvakaappauksen esikatselu sekä syykohtainen ”ei saatavilla”. Ihmiset,
työtila, tiedostot ja tekstit ovat keksittyjä (`text.ts`), ja sivu on
vain suomeksi.

URL: `?v=1|2&s=<ruutu>&theme=light|dark`. Ruudun tunnisteet ovat
`kutsu`, `liittyminen`, `monen-kesken`, `hyvaksynta`, `taydet-oikeudet`,
`sivupalkki`, `aloitus`, `kuvakaappaus` ja `poisto`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-08-moninpeli-kokonaisuus-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-08-moninpeli-kokonaisuus-1 --out <kuvahakemisto>
```
