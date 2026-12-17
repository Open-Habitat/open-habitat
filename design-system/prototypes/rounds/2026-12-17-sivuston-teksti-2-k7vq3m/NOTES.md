# Sivuston teksti 2: oma lohko käyttöönotossa

Jatkokierros issuelle `site-rules-text` ja kierrokselle 1
(`2026-12-17-sivuston-teksti-ds41mz`). Jarin palaute kierroksesta 1 oli:
"Eikö tämä olisi parempi siellä käyttöönottolohkossa, että siellä on oma
tällainen lohkonsa?" Siksi teksti on tässä kierroksessa käyttöönoton oma
lohko, ei erillinen Säännöt-kortti eikä portti Habitatin edessä.
Ylläpitäjä muokkaa sitä tuotannon Asetukset › Käyttöönotto -sivulla
(`OnboardingSettings`: reittilista ja valitun vaiheen asetukset). Henkilö
näkee sen tuotannon Kartta-reitillä (`OnboardingFrame`).

Kaikissa suunnissa on sama editori, jonka hyödylliset osat tulevat kierroksen 1
Portti-suunnasta. Siinä on luonnos versiona N+1, Mitä muuttui -kenttä ja
Kuittaus-valinta (Kaikki kuittaavat uudelleen / Kielikorjaus, ei
kuittausta). Lisäksi editori näyttää esikatseluna sekä sen, minkä ihminen
näkee, että sen, minkä agentti saa, ja sillä on versiolista ja Julkaise
versio N+1 -painike. Tuotannon "Henkilö näkee:" -rivi kertoo, mitä uusi ja
jo liittynyt henkilö kohtaavat. Raja sanotaan jokaisessa näkymässä samoin:
"Teksti ohjaa ihmisiä ja agentteja. Se ei tunnista eikä estä aineistoa."

Akseli: **missä kohtaa reittiä lohko on ja mikä tuo sen takaisin, kun teksti
muuttuu.**

| Suunta | Ylläpitäjän reittilista | Ensimmäinen kirjautuminen | Teksti muuttui | Myöhemmin |
| --- | --- | --- | --- | --- |
| 1 Alussa | Numeroitu rivi 2, heti GitHubin (kirjautuminen) jälkeen. Paneelissa välilehdet Ihminen näkee / Agentti saa. | Reitin vaihe 2. Henkilö merkitsee "Olen lukenut säännöt" ja jatkaa repoihin. | Käyttöönotto palaa yhden lohkon reittinä ("Muuttunut lohko") ennen Habitatia: Mitä muuttui, uusi kohta merkitty, rasti ja Jatka. | Tilivalikon "Palvelimen Tammi säännöt" avaa saman lohkon valmiin reitin keskellä lukutilassa (kuittausaika, Sulje). |
| 2 Lopussa | Numeroitu rivi juuri ennen Ohjeet agentille -vaihetta. Paneelissa agentin ohjeiden järjestys (Habitat → säännöt → omat ohjeet → AGENTS.md), "Näin agentti saa sen" ja ihmisen esikatselu. | Repojen ja AI-tilin jälkeen. Kuittauksen jälkeen avautuu tuotannon muistilappukeskustelu (`NoteConversationStep`), jonka ohje kertoo agentille, että säännöt ovat jo sen ohjeissa. | Ilmoitus keskustelun alalaidassa kentän yläpuolella. Se ei pysäytä: kirjoittaa voi heti, ja Olen lukenut poistaa ilmoituksen. | Asetukset › Tili › Ohjeet agentille: "Ennen omia ohjeitasi" näyttää tekstin muistilapun yläpuolella. |
| 3 Kaikille | Ei numeroitu rivi vaan kortti reitin yläpuolella: "Kaikille, myös jo liittyneille. Muut lohkot koskevat vain uusia ihmisiä." Kortissa näkyvät jo liittyneiden kuittaukset (7/7 tai "N odottaa"), ja versiolistassa jokaisen version kuittausmäärä. | Kartassa oma "Kaikille"-ryhmä numeroidun reitin yläpuolella; henkilö kuittaa lohkon ennen ensimmäistä vaihetta. | Sama lohko ikkunana Habitatin päällä, kun henkilö seuraavan kerran avaa sen. Habitat näkyy taustalla. | Asetukset › Tili › Palvelimen säännöt: voimassa oleva teksti, oma kuittaus ja aiemmat versiot. |

## Suositus

**Kaikille**, jossa Lopussa-suunnan "Agentti saa" -näkymä on mukana
agentin ohjeiden järjestyksenä.

- Tuotannon Käyttöönotto-sivu lupaa nyt, että muutos koskee vain seuraavaa
  uutta käyttöönottoa ja että jo liittyneet eivät muutu. Säännöt rikkovat
  lupauksen, koska ne koskevat kaikkia. Alussa ja Lopussa kätkevät poikkeuksen
  numeroidulle riville, jonka sisaret toimivat toisin. Kaikille sanoo sen
  paikassa, jossa ylläpitäjä sen näkee, ja kortti näyttää jo liittyneiden
  kuittaukset suoraan.
- Henkilö kuittaa säännöt ennen kuin tuo mitään palvelimelle. Tyypillinen
  sääntö koskee aineistoa ("älä tuo asiakkaiden henkilötietoja"), ja Repot-
  vaihe hakee aineistoa. Lopussa näyttää säännöt vasta repojen jälkeen, eli
  liian myöhään.
- Muutos on käyttöönoton lohko eikä uusi näkymä: sama kortti, sama rasti,
  Mitä muuttui -laatikko ja uusi kohta merkittynä. Habitatin päällä avautuva
  ikkuna pysäyttää kevyemmin kuin Alussa-suunnan koko sivun reitti, mutta
  kuittaus on silti teko. Lopussa-suunnan ilmoitus ei pysäytä, joten
  kuittausmerkintä ei kerro paljon.
- Kielikorjaus ilman uutta kuittausta pysyy. Ilman sitä pilkkuvirheen korjaus
  pysäyttää koko palvelimen, ja ylläpitäjä alkaa välttää korjauksia.

Hinta: Käyttöönotto-sivulle tulee kortti, joka toimii eri tavalla kuin muut
lohkot. Se julkaistaan erikseen versiona, kun muut tallentuvat heti
kirjoitettaessa. Lisäksi Kartta saa ryhmän numeroidun reitin yläpuolelle, ja
Tili-sivulle tulee yksi osio.

## Kysymykset Jarille

1. Riittääkö Kaikille-ikkuna Habitatin päällä muutoksen kuittaukseen, vai
   pitääkö käyttöönoton palata koko sivuna kuten Alussa-suunnassa?
2. Käyttöönoton Ohjeet agentille -vaiheessa on jo "Sivuston ohje agentille".
   Se koskee vain muistilappukeskustelua, mutta sääntöteksti menee jokaiselle
   agentille. Kaksi ylläpitäjän tekstiä samalla sivulla voi sekoittua.
   Nimetäänkö ensimmäinen uudelleen (esimerkiksi "Ohje muistilappua varten"),
   vai yhdistetäänkö ne?
3. Kierroksen 1 kysymys on yhä auki: kun teksti on julistettu `site.json`issa,
   pitääkö editorin lukittua heti kuten Säännöt-kytkimet?

## Mitä näkymä olettaa hostilta

- Teksti, versio, muuttaja, aika, Mitä muuttui -lause ja tieto siitä, vaatiiko
  versio kuittauksen, ovat ADR 0050:n broker-tietueessa eivätkä
  käyttöönottodokumentissa (`OnboardingDocument`). Dokumentti tallentuu
  jokaisesta muutoksesta ja koskee vain uusia ihmisiä. Teksti julkaistaan
  versioina ja koskee kaikkia. Lohko on siis käyttöönoton näkymässä, mutta
  sen tieto ei ole käyttöönoton tietoa.
- Kuittaus (henkilö, versio, aika) on oma audit-tietonsa. Kirjautumisen
  `onboardingReceipt` kirjataan kerran eikä muutu, joten se ei kelpaa
  kuittaukselle. Ylläpitäjä näkee vain määrät, ei nimiä.
- `OnboardingStepId` ja ylläpitäjän `OnboardingStep` saavat arvon säännöille.
  Kartta tarvitsee Kaikille-ryhmän numeroidun reitin yläpuolelle, ja
  `previewSteps` tarvitsee lohkon, jotta "Näytä henkilön näkymä" näyttää sen.
- Agentin ohjeisiin teksti menee Habitatin ympäristöohjeen jälkeen, ennen
  henkilön omia ohjeita ja työtilan AGENTS.md:tä. Toteutuksen on vielä
  selvitettävä, ulottuuko se myös Taskfleet-workereihin ja päätteessä
  käynnistettyyn `pi`hin. Kierroksen sanamuoto "keskustelut selaimessa,
  taustatyöt ja päätteessä käynnistetty pi" on näkymän väite, ei varmistettu
  tieto.

## Mikä on oikeaa ja mikä simuloitua

Oikeaa tuotantoa muuttamattomana: `AccountSettings` (Palvelimen ylläpito ›
Käyttöönotto ja `OnboardingAdministration` sekä `OnboardingSettings`, joka
lukee synteettisen `/api/v1/server/onboarding`-dokumentin), henkilön Tili,
`NoteConversationStep`, `AppShell`, `WorkspaceRail`, `ConversationFrame`,
`Composer` (`beforeField`), tilivalikon `Menu`, `TextArea`, `TextField`,
`Checkbox`, `Segmented`, `Tabs`, `Callout`, `Surface`, react-arian
`ModalOverlay` tuotannon luokilla sekä `OnboardingFrame.module.css` ja
`OnboardingSettings.css`.

Simuloitua:

- `slot.tsx` portaalittaa lohkon rivin tuotannon reittilistaan
  (`<li>`-paikka), Kaikille-kortin reitin yläpuolelle ja lohkon asetukset
  paneeliin. Valinta ja numerointi tehdään kierroksen CSS:llä: CSS-laskuri
  numeroi rivit uudelleen, ja tuotannon valitun rivin korostus vaimennetaan.
- Henkilön Kartta on piirretty tuotannon CSS-moduulilla mutta omalla
  merkinnällä, koska `OnboardingStepId` ei vielä tunne lohkoa.
- Repot- ja AI-tili-vaiheet ohitetaan ("Avaa Habitat").
- `host.ts` vastaa `fetch`iin esimerkkiaineistolla.

Tilan painikkeet: Ylläpitäjä · Käyttöönotto, Henkilö · Ensimmäinen
kirjautuminen, Henkilö · Teksti muuttui (julkaisee version 3, jos ylläpitäjä
ei ole vielä julkaissut), Henkilö · Myöhemmin, Kirjoita muutos, Avaa valikko
(puhelin), Alusta ja Teema (Päivä, Yö, Kontrasti). Palvelin Tammi, ylläpitäjä
Aino Virtanen ja henkilö Leena Koski ovat keksittyjä.

## Rakentaminen

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-17-sivuston-teksti-2-k7vq3m
node design-system/prototypes/check-round.mjs rounds/2026-12-17-sivuston-teksti-2-k7vq3m --out <oma-hakemisto>
```
