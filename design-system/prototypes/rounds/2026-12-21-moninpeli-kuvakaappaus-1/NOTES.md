# Moninpeli: osallistujan kuvakaappaus, kierros 1

1. **Kentän yllä**: kuva ja sen yleisö ovat viestikentässä tekstin yllä. Keskustelu pysyy näkyvissä, ja viesti lähtee tavallisesta Lähetä-painikkeesta.
2. **Tarkistusarkki**: kuva avautuu isona omaan arkkiinsa keskustelun päälle. Ihmiset luetellaan nimeltä, ja viesti lähtee arkin omasta painikkeesta.

**Suositus: 1 Kentän yllä.** Kysymykset Jarille ovat lopussa.

Issue `proto-multiplayer-views`, sovitun järjestyksen vaihe 9.

**Akseli: missä osallistuja tarkistaa kuvan ja sen yleisön ennen lähetystä.**

| Suunta | Milloin oikea | Hinta |
| --- | --- | --- |
| 1 Kentän yllä | Kuva on tavallinen viesti, johon liittyy kysymys; kysymys kirjoitetaan keskustelua lukien | Kuva on pieni (työpöydällä 260 px, puhelimessa noin 240 px), joten pikkutekstin lukeminen vaatii suurennuksen. Puhelimessa kenttä vie noin puolet näkymästä |
| 2 Tarkistusarkki | Tärkeintä on huomata, mitä kuvassa näkyy vahingossa | Jokainen kuva peittää keskustelun. Kirjoituspaikkoja ja Lähetä-painikkeita on kaksi. Puhelimessa kuva on vain noin puolitoistakertainen suuntaan 1 verrattuna |

Suositus 1, koska yleisö ja malli lukevat molemmissa yhtä selvästi ennen
Lähetä-painiketta, ja suurennus on painalluksen päässä. Arkin etu on
työpöydällä todellinen: esimerkkikuvan ilmoituksen ja toisen välilehden lukee
siitä heti. Jos vahingossa jaettu sisältö on suurin huoli, suunta 2 on oikea.

## Sivu

Kehyksissä ovat lähettäjä Ville ja omistaja Aino samalla hetkellä, työpöydällä
ja puhelimessa. Yhden teko näkyy toisella. *Tilanne* aloittaa hetken alusta ja
pysyy samana, kun suuntaa vaihtaa.

- **Ennen kuvaa**: *Kuvakaappaus* kentän työkalurivillä tai kuvan liittäminen kenttään. Painike tuo esimerkkikuvan tiedostovalitsimen sijaan. Oman PNG- tai JPEG-kuvan voi liittää, eikä se lähde sivulta.
- **Tarkistus**: kuva on vain Villen selaimessa. Kuvatekstin voi jättää tyhjäksi.
- **Tarkistus, agentti odottaa**: sama, kun Eeron pyyntö odottaa Ainoa. Puhelimen ahtain hetki.
- **Malli ei lue kuvia**: kuvaa ei oteta tarkistettavaksi, ja syy näkyy kentän yllä. Sama molemmissa.
- **Malli vaihtui**: kuva ei lähde, tekstin voi lähettää yksin.
- **Jonossa**: viestin alla on merkintä, ja lähettäjällä *Peru*. Ainon päätös vie viestin perille.
- **Peruttu**: suunnassa 1 kuva ja teksti palaavat kenttään. Suunnassa 2 arkki ei avaudu itsestään, vaan rivillä on *Avaa kuva uudelleen*.
- **Perillä**: lähettäjä ja omistaja näkevät saman viestin, ja agentti on vastannut.

Aiemmat valinnat ovat ennallaan: Merkki sirurivin viimeisenä, estävä pyyntö
Kentässä, tavalliset nimetyt viestit ja palkki. Poistaminen ja rajatapaukset
kuuluvat vaiheeseen 10, tilamerkit ja uusien viestien raja omiin kierroksiinsa.

Tuotannon osat: sovelluskehys ja palkki, AgentHeader, ConversationTimeline,
Composer (suunta 1 käyttää sen `fieldQuote`-paikkaa, jossa vastauksen lainaus
on), ParticipantMessage, ConversationLine, WarningBanner, ImageViewer,
ModelChip ja modaalin luokat. Kierroksen omia ovat kuvan rivi kentässä, arkin
sommittelu ja kuva osallistujan viestissä. Omistajan oma liitepainike puuttuu
kehyksestä; se on tuotannossa ennallaan. Ihmiset, sisältö ja malli Example
Text 2 ovat keksittyjä.

## Mitä näkymä olettaa hostilta

- Osallistujan tila kertoo, lukeeko keskustelun malli kuvia, ja mallin nimen. Tuntematon tarkoittaa, että ei lue. Tieto päivittyy myös kesken tarkistuksen.
- Mitään ei siirry ennen lähetystä. Yksi kuva viestiä kohti, ei tiedostoja eikä lisää työkaluoikeuksia.
- Jonossa oleva viesti näkyy ihmisille heti, ja lähettäjä voi perua sen, kunnes agentti lukee sen. Peruminen poistaa kuvan kaikkien näkymistä.
- Kuva luetaan keskustelun omasta historiasta jäsenyyden mukaan.

**Ristiriita ratkaistavaksi:** `multiplayer-participant-images` ehdottaa, että
jonossa oleva kuva näkyy vain lähettäjälle. Kierros noudattaa Jarin myöhempää
valintaa (9.12., Kentässä), jossa jonon viestit näkyvät kaikille heti. Siksi
yleisö sanotaan sanalla *Näkevät heti*, ja perumisen rivi kertoo, että muut
ovat voineet jo nähdä kuvan.

## Kysymykset Jarille

1. Kumpi suunta? (Suositus 1.)
2. Näkyykö jonossa oleva kuva muille heti, kuten tekstiviesti, vai vasta kun agentti lukee sen? (Suositus: heti, jotta kuvat ja tekstit toimivat samoin.)
3. Palautuuko peruttu kuva suoraan kenttään? (Suositus: kyllä, kuten peruttu teksti nyt.)

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-21-moninpeli-kuvakaappaus-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-21-moninpeli-kuvakaappaus-1 --out <kuvahakemisto>
```

URL: `?v=1|2`, `?s=` tilanne (`tyhja`, `tarkistus`, `odottaessa`, `ei-kuvia`,
`malli-vaihtui`, `jonossa`, `peruttu`, `perilla`), `?theme=light|dark`.
