# Sivuston teksti: ylläpitäjän sanat kaikille ihmisille ja agenteille

Kierros issuelle `site-rules-text`. Ylläpitäjä kirjoittaa Säännöt-sivulla
(Toimijoittain, kierroksesta Säännöt 2) yhden lyhyen tekstin, joka koskee
jokaista palvelimen ihmistä ja agenttia. Henkilö näkee ja kuittaa sen
ensimmäisellä kirjautumisella ja aina, kun teksti muuttuu, ja löytää sen
myöhemmin. Jokainen näkymä sanoo saman rajan: "Teksti ohjaa ihmisiä ja
agentteja. Se ei tunnista eikä estä aineistoa."

Akseli: **mikä teksti on ja kuinka painavasti se pysäyttää ihmisen.**

| Suunta | Ylläpitäjä (Säännöt) | Henkilö kuittaa | Myöhemmin |
| --- | --- | --- | --- |
| 1 Ilmoitus | Kortti sivun alussa: teksti, Kaikilla · 7 ihmistä · muuttaja · 7/7 kuitannut, Muokkaa. Muokatessa kenttä ja välilehdet Ihminen näkee / Agentti saa; Tallenna vahvistaa, että kaikki kuittaavat uudelleen. | Ikkuna Habitatin päällä; muutoksessa uusi kohta merkitty Uusi. Yksi painike, Olen lukenut. | Tilivalikon Apua-ryhmässä "Palvelimen Tammi säännöt" avaa saman ikkunan luettavaksi (kuittausaika, Sulje). |
| 2 Portti | Versioitu asiakirja: luonnos vasemmalla, oikealla elävä esikatselu siitä sivusta, jonka ihminen näkee; Mitä muuttui -kenttä ihmisille; Kuittaus: Kaikki kuittaavat uudelleen / Kielikorjaus, ei kuittausta; Julkaise versio N; versiolista kuittausmäärineen. | Oma vaihe ennen Habitatia: ensimmäisellä kerralla käyttöönoton reitin ensimmäinen askel, muutoksessa yksinään Mitä muuttui -laatikon kanssa. Rasti "Olen lukenut säännöt" ja Jatka. | Oma osio Asetukset › Palvelimen säännöt (myös tilivalikosta): voimassa oleva versio, oma kuittaus, aiemmat versiot. |
| 3 Ohjeissa | Teksti on yksi kerros agentin ohjeissa: Habitatin ympäristö → Palvelimen säännöt (muokattava) → Omat ohjeet → työtilan AGENTS.md. "Näin agentti saa sen" näyttää tarkan lohkon. | Ilmoitus keskustelun alalaidassa kentän yläpuolella; ei pysäytä, kirjoittaa voi jo. Olen lukenut poistaa sen. | Asetukset › Tili › Ohjeet agentille: "Ennen omia ohjeitasi" näyttää palvelimen tekstin muistilapun yläpuolella (myös tilivalikosta). |

## Suositus

**Portti**, lainaten Ohjeissa-suunnalta agentin näkymän.

- Issue pyytää kuittauksen, joka kirjataan audit-tietoihin. Portissa kuittaus
  on teko, jonka ihminen tekee ennen kuin pääsee jatkamaan, ja se on luontevasti
  käyttöönoton ensimmäinen askel. Ohjeissa-suunnan ilmoitus ei pysäytä, joten
  kuittausmerkintä ei kerro paljon; Ilmoituksen ikkuna pysäyttää, mutta näyttää
  saman kuin mikä tahansa ponnahdusikkuna.
- Versio ja "Mitä muuttui" kertovat seitsemälle ihmiselle yhdellä lauseella,
  miksi heidät pysäytettiin. Kielikorjaus ilman uutta kuittausta estää sen, että
  pilkkuvirheen korjaus pysäyttää koko palvelimen; ilman sitä ylläpitäjä alkaa
  välttää korjauksia.
- Ohjeissa-suunnan kerrosjärjestys ja "Näin agentti saa sen" kannattaa ottaa
  Portin editorin esikatseluun toiseksi välilehdeksi: ylläpitäjän pitää nähdä,
  että sama teksti menee agentille ennen projektin ohjeita.

Hinta: oma asetusosio yhdelle tekstille ja yksi uusi vaihe käyttöönottoon
(`OnboardingStepId` saa arvon säännöille; kierros piirtää reitin tuotannon
`OnboardingFrame`-tyyleillä, koska tyyppi ei vielä tunne vaihetta).

## Kysymykset Jarille

1. Saako kuittaus pysäyttää ihmisen (Portti, Ilmoitus) vai riittääkö
   ei-pysäyttävä ilmoitus (Ohjeissa)?
2. Sallitaanko kielikorjaus ilman uutta kuittausta? Jos sallitaan, audit-tieto
   kirjaa myös sen, että versio vaihtui ilman kuittausta.
3. Kun teksti on julistettu `site.json`issa, selaimen editori lukittuu kuten
   Säännöt-kytkimet. Tarvitaanko tätä heti?

## Mitä näkymä olettaa hostilta

- Broker-tietue (ADR 0050) pitää tekstin, version, muuttajan, ajan, Mitä
  muuttui -lauseen ja tiedon, vaatiiko versio kuittauksen. Henkilö tai agentti
  ei voi muuttaa sitä.
- Kuittaus (henkilö, versio, aika) kirjataan audit-tietoihin; ylläpitäjä näkee
  vain määrän (7/7), ei nimiä, kuten Säännöt näyttää käyttäjämäärät.
- Agentin ohjeisiin teksti menee Habitatin ympäristöohjeen jälkeen, ennen
  henkilön omia ohjeita ja työtilan AGENTS.md:tä. Ulottuvuus "keskustelut
  selaimessa, taustatyöt ja päätteessä käynnistetty pi" on näkymän väite, joka
  toteutuksen pitää vielä selvittää (issue: Taskfleet-workerit ja pääte).

## Mikä on oikeaa ja mikä simuloitua

Oikeaa tuotantoa: `AccountSettings` (Säännöt ylläpitäjälle, Tili ja Portin
osio henkilölle), `AgentInstructionsSettings`, `AppShell`, `WorkspaceRail`,
`ConversationFrame`, `Composer` (`beforeField`), tilivalikon `Menu`,
`TextArea`, `TextField`, `Checkbox`, `Segmented`, `Tabs`, `Callout`,
`Surface`, react-arian `ModalOverlay` tuotannon `ah-overlay`/`ah-modal`/
`ah-dialog`-luokilla ja `OnboardingFrame.module.css`.

Simuloitua: Säännöt- ja Palvelimen säännöt -merkinnät lisätään ajon aikana
asetusluetteloon ja `slot.tsx` portaalittaa sisällön otsikon alle (kuten
Säännöt 2). `host.ts` vastaa `fetch`iin esimerkeistä. `rules.ts` ja
`rules.css` ovat Säännöt 2 -kierroksen kopioita, jotta sivu on valittu
Toimijoittain-sivu; sääntörivien muutokset eivät tässä kysy vahvistusta.

Tilan painikkeet: Ylläpitäjä · Säännöt, Henkilö · Ensimmäinen kirjautuminen,
Henkilö · Teksti muuttui (julkaisee version 3, jos ylläpitäjä ei ole vielä
julkaissut), Henkilö · Myöhemmin, Kirjoita muutos (lisää luonnokseen
esimerkkikohdan), Avaa valikko (puhelin), Alusta ja Teema (Päivä, Yö,
Kontrasti). Palvelin Tammi, ylläpitäjä Aino Virtanen ja henkilö Leena Koski
ovat keksittyjä.

## Rakentaminen

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-17-sivuston-teksti-ds41mz
node design-system/prototypes/check-round.mjs rounds/2026-12-17-sivuston-teksti-ds41mz --out <oma-hakemisto>
```
