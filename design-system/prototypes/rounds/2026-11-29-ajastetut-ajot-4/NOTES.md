# Ajastetut ajot, kierros 4 · 29.11.2026

Issue `scheduled-agent-runs`. Konsepti on issuen `design.md`:ssä, ja
päätökset ja kysymykset ovat sen `result.md`:n kohdassa "Kierros 4".

Jarin palaute kierroksesta 3: kaikki kolme suuntaa ovat heikkoja. Ajastuksen
näkymän keskiössä pitää olla ohje (mitä agentille sanotaan) ja se, milloin
ajo tehdään. Muut tiedot katsotaan tarvittaessa tai näytetään tiiviisti.
Oikean yläkulman painikkeen pitää olla tuotteen vakiokomponentti.

Kaikissa suunnissa sama: kierroksen 2 A-asettelu (lista vasemmalla, valittu
ajastus oikealla), otsikon toiminnot (*Aja nyt*, *Keskeytä* / *Jatka*, ⋯)
ja iso osa: toistuvuus isolla, seuraava ajo ja työtila sen alla, ohje
kokonaan suurella tekstillä ja sen alla *Muuta ohjetta tai aikaa
keskustelussa*. Toissijaiset tiedot ovat kaikissa samat: ajot, alkuperä
(kuka loi, henkilön pyyntö, viimeisin muutos) ja asetukset ja rajat (malli,
ilmoitus, työtila, aikavyöhyke, rajat, tunniste).

Valitsimen akseli: miten toissijaiset tiedot tavoitetaan.
**1 · Kuvakkeet** (hiljaiset kuvakepainikkeet ohjeen alla, vihje ja
ponnahdus), **2 · Avattavat** (kolme suljettua tuotannon
`Disclosure`-osiota yhteenvetoineen) ja **3 · Sivupaneeli** (otsikon
*Tiedot* avaa sivupaneelin listan paikalle, puhelimessa alapaneelin;
tuotannon `Tabs`: Ajot ja Tiedot).

⋯-painike on tuotannon `Menu` samoin kuin keskustelun otsikossa ja oman
viestin valikossa: `triggerPresentation="icon"`, laukaisimena
`<Icon name="more" />` ja luokka, joka piilottaa yleisen valikkonuolen
(`ah-rewind-more`), sekä pelkät tekstikohdat. Kierros 3 jätti luokan pois,
joten nuoli piirtyi kulmaksi pisteiden viereen.

Tuotannosta, muuttamatta: `AppShell`, `WorkspaceRail`, `NowSections`,
`QuietSection`, `WorkspaceNavRow`, `AgentHeader`, `ConversationFrame`,
`ConversationTimeline`, `UserMessage`, `AssistantMessage`, `Composer`,
`Badge`, `Menu`, `Disclosure`, `Tabs`, `ControlButton` (vihjeineen), `Icon`
ja herätysrivin tyyli. Kierroksen omat: paikan kuvake
(`PLACE_ICONS.schedules` vain tässä kierroksessa), ajastuksen iso osa,
kuvakerivi ponnahduksineen ja sivupaneeli. Sivun "nyt" on ma 30.11.2026
klo 7.36; riippuvuusajo on käynnissä. Kaikki on synteettistä.

URL: `?v=1|2|3` suunta, `?s=` tilanne (`ajastus`, `ajot`, `muutettu`,
`virhe`, `kiinni`, `uusi`, `keskustelu`), `?theme=light|dark`. Polun
`/schedules/<id>/runs|origin|settings` avaa sen tiedon suunnan omalla
tavalla.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta (tai
linkitetty päächeckoutin hakemistoon). Linuxissa scratch-hakemistossa omalla
TMPDIR:llä.

```sh
round=design-system/prototypes/rounds/2026-11-29-ajastetut-ajot-4
node "$round/build.mjs"   # dist/2026-11-29-ajastetut-ajot-4/offline.html ja index.html
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node "$round/check.mjs" design-system/prototypes/dist/2026-11-29-ajastetut-ajot-4/offline.html <kuvahakemisto> [--quick]
```

`check.mjs`:n alku kertoo, mitä se käy läpi.
