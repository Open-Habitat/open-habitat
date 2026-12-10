# Moninpeli: läsnäolo ja ilmoitukset · kierros 1 · 10.12.2026

Issue `proto-multiplayer-views`, sovitun järjestyksen vaihe 8 (vaihe 6,
@-maininnat, ohitettiin 10.12.). Suunnat, kysymykset ja myöhemmin
tarkistettavat päätökset ovat issuen `result.md`:n ensimmäisessä osiossa.

Kaksi kysymystä: kuka on keskustelussa nyt (vihreän pisteen lisäksi: kuka
on paikalla tai kävi äsken, kirjoittaako joku), ja miten ihminen saa
tietää, mitä tapahtui, kun hän oli muualla: kutsu moninpeliin, toisen
ihmisen viesti, omistajan päätös osallistujan pyynnöstä ja agentin
kysymys omistajalle.

Yhteistä kaikille suunnille, sovittuna ennallaan:

- Vasemman palkin merkit (palkin kierros 2, A): moninpelikuvake ja
  lukemattomien luku; avaamaton kutsu on lihavoitu Sinun vuorosi -rivi.
  Omistajan päätös tuo osallistujan rivin Sinun vuorosi -osioon, ja
  agentin kysymys tuo omistajan rivin sinne. Toisen ihmisen tavallinen
  viesti näkyy vain lukuna.
- Ääni soi kerran, kun keskustelu siirtyy Sinun vuorosi -osioon, kuten
  tuotannossa nyt; tavallisesta viestistä ei soi. Puhelimen valikkopainikkeen
  luku ja välilehden otsikon luku seuraavat samaa.
- Ihmisten siru Merkki ja sen valikko, nyt läsnäolon kanssa: Paikalla,
  Kirjoittaa…, Kävi viimeksi klo …, Kutsuttu, ei ole vielä avannut.
- Odottava pyyntö telakassa (Kentässä). Osallistujan telakka kertoo, jos
  omistaja ei ole paikalla.

Akseli: **mihin uutiset ja läsnäolo tulevat**.

- **1 Palkissa**: ei mihinkään muualle. Läsnäolo on valikossa ja
  kirjoittajan nimi sirurivillä ihmisten sirun vieressä.
- **2 Keskustelussa**: siihen keskusteluun, jota katsot. Lanka näyttää
  lukukohdat pieninä kasvoina ja kirjoittajan kuplana langan lopussa;
  muun keskustelun uutinen on siru sen keskustelun sirurivillä, jota
  katsot; palatessa lanka avautuu kohtaan ”Uutta, kun olit poissa”.
- **3 Ilmoituksena**: Habitatin ilmoitus (tuotannon `ToastRegion`) missä
  tahansa näkymässä ja järjestelmän ilmoitus, kun Habitat on taustalla
  (piirretty arviointisivulle kehysten alle). Läsnäolo on keskustelun
  yläpalkissa.

Yläpalkin *Vaihe*: 1 Aino kutsuu, 2 paikalla ja Eero kirjoittaa, 3 agentti
kysyy Ainolta (Aino toisessa keskustelussa), 4 Aino päätti ja Eero kirjoitti
(oletus; Ville omassa keskustelussaan), 5 Ville palaa. Kehyksissä toimivat
palkin rivit, suunnan 2 siru, suunnan 3 ilmoituksen Avaa ja sulkeminen,
ihmisten valikko, omistajan Salli kaikki, Hyväksy yksitellen ja Älä salli
sekä Lähetä. Villen kutsun tai paluun avaaminen vie tarinan vaiheeseen 2
tai 5. Kehysten otsikkorivi kertoo, soiko ääni ja mitä välilehti näyttää.
URL: `?v=1|2|3&theme=light|dark`.

## Rakenne

Osallistujan näkymän kierroksen 2 rakenne: tuotannon asettelut oikeassa
leveydessä `<iframe srcdoc>`-kehyksissä, tarinan tila arviointisivulla ja
kehyksille `postMessage`lla. Tuotannon osat: `AppShell` (myös
`navigationBadge` ja `toast`), `WorkspaceRail`, `NowSections`,
`AgentHeader`, `ConversationTimeline`, viestit, `ParticipantMessage`,
`ConversationLine`, `PersonAvatar`, `Composer`, `ToastRegion`,
`BackgroundStrip`-luokat ja tekstit `web/src/text/multiplayer.ts`:stä.
Palkin merkit viedään tuotannon riveihin palkin kierroksen 2 tavalla
(`Decor`). Kierroksen omia ovat läsnäolon sanat valikossa, kirjoittajan rivi,
lukukohdan kasvot, kirjoittajan kupla, ”Uutta, kun olit poissa”, uutissiru,
ilmoituksen sisältö, yläpalkin läsnäolorivi ja järjestelmän ilmoituksen
kuva. Ihmiset, työtilat ja viestit ovat keksittyjä (`text.ts`). Vain
suomeksi.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-moninpeli-lasnaolo-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-moninpeli-lasnaolo-1 --out <kuvahakemisto>
```

`check-round` klikkaa vain yläpalkin vaiheita. Kehysten sisäiset toiminnot
kokeiltiin erikseen Playwrightin `frameLocator`illa; kuvat ovat issuen
`result.md`:n nimeämässä evidenssihakemistossa.
