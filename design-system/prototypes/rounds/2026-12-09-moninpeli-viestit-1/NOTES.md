# Moninpeli: viestit usean ihmisen kesken · 9.12.2026

Issue `proto-multiplayer-views`, sovitun järjestyksen vaihe 5, kierros 1.
Suunnat, kysymykset ja myöhemmin tarkistettavat päätökset ovat issuen
`result.md`:n ensimmäisessä osiossa.

Tarina: Aino (omistaja) pyysi ilmoittautumislomaketta, ja agentti teki pitkän
työn (ajatus, viisi työkalua, välivastaus, pitkä loppuvastaus). Sitten Ville
ja Eero (osallistujia) kirjoittivat 20 sekunnin välein. Maija liittyy
myöhemmin. Kaikki ovat keksittyjä (`text.ts`).

Kolme kysymystä samassa langassa, kaksi suuntaa:

- **1 Vuorotellen**: agentti vastaa viesti kerrallaan tulojärjestyksessä;
  toinen viesti odottaa merkinnällä "Jonossa · seuraavana" (vaiheen 4
  merkintä). Vastauksen yllä on "Pyytäjä: Ville" ja yhden rivin lainaus
  viestistä, johon se vastaa; lainaus vie viestiin. Pitkästä vastauksesta
  näkyy viisi riviä ja Näytä koko vastaus, työvaiheet tuotannon riveinä.
  Liittyjä näkee yhteenvedon langan alussa, ja aiempi historia on sen alla
  kiinni (Näytä aiempi historia).
- **2 Yhdessä**: agentti lukee samaan aikaan tulleet viestit yhdessä ja
  vastaa kerran nimi kerrallaan; yllä "Pyytäjät: Ville, Eero". Agentin vuoro
  on yksi tiivis lohko: vastauksen ensimmäinen kappale, Näytä koko vastaus ja
  työ ja työn yhteenvetorivi. Liittyjän yhteenveto on tuotannon
  tilannekatsauksen paikalla näkymän yläreunassa (sticky), pienennettävissä
  yhdeksi riviksi, ja koko historia on paikallaan sen alla (Siirry alkuun).
- **Rinnakkain**: molemmat suunnat puhelimessa, osallistuja ja liittyjä.

Yläpalkin *Vaihe*: 1 Ville ja Eero kirjoittavat (agentti vastaa), 2 agentti
vastasi (oletus), 3 Maija liittyi. Liittyjän kehykset näyttävät aina Maijan
näkymän liittymisen hetkellä. Kehyksissä toimivat Näytä koko vastaus,
lainauksen hyppy, yhteenvedon painikkeet ja Lähetä (viesti näkyy kaikissa
kehyksissä). URL: `?v=1|2|3&theme=light|dark`.

## Rakenne

Vaiheen 4 rakenne: tuotannon asettelut oikeassa leveydessä
`<iframe srcdoc>`-kehyksissä, tarinan tila arviointisivulla ja kehyksille
`postMessage`lla. Tuotannon osat: `AppShell`, `WorkspaceRail`,
`AgentHeader`, `ConversationTimeline`, `AgentTurn` (vaiheet, välivastaus,
`PiToolUse`, `FileToolCard`, `BashToolCard`), viestit, `ParticipantMessage`,
`ConversationLine`, `Surface` tilannekatsauksen `.ah-recap`-luokilla,
`Composer`, `BackgroundStrip`-luokat. Kierroksen omia: Pyytäjä-rivi
lainauksineen, viiden rivin leikkaus, tiivis vuoro, liittyjän yhteenveto
mallin merkinnällä. Vain suomeksi.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-09-moninpeli-viestit-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-09-moninpeli-viestit-1 --out <kuvahakemisto>
```

`check-round` klikkaa vain yläpalkin vaiheita. Kehysten sisäiset toiminnot
kokeiltiin erikseen Playwrightin `frameLocator`illa; kuvat ovat issuen
`result.md`:n nimeämässä evidenssihakemistossa.
