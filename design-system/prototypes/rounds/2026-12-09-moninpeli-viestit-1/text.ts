// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components and
// web/src/text/multiplayer.ts where they already say the thing. Every person,
// workspace and message is synthetic. Names are interpolated only in the
// nominative, as production does, because the browser cannot inflect them.

export type Who = "aino" | "ville" | "eero" | "maija";
export const NAMES: Record<Who, string> = {
  aino: "Aino Laine",
  ville: "Ville Virtanen",
  eero: "Eero Salo",
  maija: "Maija Koski",
};
export const first = (w: Who) => NAMES[w].split(" ")[0];

/** The story's moments: two people write, the agent has answered, Maija joined. */
export type Step = 1 | 2 | 3;

export const T = {
  title: "Moninpeli: viestit usean ihmisen kesken",
  intro:
    "Aino (omistaja) pyysi agentilta ilmoittautumislomaketta, ja agentti teki pitkän työn. Sitten Ville ja Eero kirjoittivat 20 sekunnin välein. Kierros näyttää kolme asiaa: kenelle agentti vastaa ja miten vastaus kertoo sen, miten agentin pitkä työ pysyy ihmisten viestien rinnalla luettavana, ja mitä Maija näkee liittyessään pitkään keskusteluun. Osallistuja (Ville) ja omistaja (Aino) samalla hetkellä, alla liittyjä (Maija). Kehysten painikkeet toimivat: Näytä koko vastaus, lainauksen hyppy viestiin, yhteenvedon Näytä koko historia / Piilota ja Lähetä.",
  directions: ["1 Vuorotellen", "2 Yhdessä", "Rinnakkain"],
  lines: [
    "Agentti vastaa viesti kerrallaan tulojärjestyksessä, ja toinen odottaa merkinnällä Jonossa · seuraavana. Vastauksen yllä on Pyytäjä ja lainaus viestistä, johon se vastaa. Pitkästä vastauksesta näkyy viisi riviä, työvaiheet kuten tuotannossa. Liittyjä näkee yhteenvedon, ja aiempi historia on sen alla kiinni.",
    "Agentti lukee peräkkäiset viestit yhdessä ja vastaa kerran nimi kerrallaan; yllä Pyytäjät: Ville, Eero. Agentin vuoro on yksi tiivis lohko: vastauksen ensimmäinen kappale ja työn yhteenveto. Liittyjän yhteenveto pysyy näkymän yläreunassa, ja koko historia on sen alla paikallaan.",
    "Molemmat suunnat puhelimessa: osallistuja ja liittyjä samassa vaiheessa.",
  ],
  stepLabel: "Vaihe",
  steps: { 1: "1 Ville ja Eero kirjoittavat", 2: "2 Agentti vastasi", 3: "3 Maija liittyi" } as Record<Step, string>,
  stepNotes: {
    1: "Ville ja Eero kirjoittivat 20 sekunnin välein, kun agentti oli juuri vastannut Ainolle. Suunta 1: agentti vastaa Villelle, Eeron viesti on seuraavana. Suunta 2: agentti luki molemmat ja kirjoittaa yhtä vastausta.",
    2: "Agentti on vastannut. Ylempänä Ainon pyytämä pitkä työ: suunnassa 1 vastaus leikattuna viiteen riviin ja työvaiheet tuotannon riveinä, suunnassa 2 yksi tiivis lohko. Avaa Näytä koko vastaus kehyksessä.",
    3: "Maija liittyi. Muut näkevät vain liittymisrivin; Maijan oma näkymä on alla omana osionaan.",
  } as Record<Step, string>,
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  reset: "Alusta",
  guestSide: "Osallistuja · Ville",
  ownerSide: "Omistaja · Aino",
  joinerSide: "Liittyjä · Maija, juuri liittynyt",
  desk: "Työpöytä",
  phone: "Puhelin 390 px",
  joinerSection: "Liittyjä: Maija avaa keskustelun ensimmäistä kertaa",
  joinerNote:
    "Maija liittyy vaiheen 2 jälkeen. Yhteenveto on vain hänen näkymässään; muut näkevät liittymisrivin.",
  sideBy: "Suunnat rinnakkain puhelimessa",
  rowLabel: "Keskustelun ihmiset",

  workspace: "yhdistys-sivut",
  title1: "Kevään tapahtumasivu",
  ownerOf: (name: string) => `Omistaja: ${name}`,
  model: "Claude Sonnet 5.5",
  modelId: "anthropic/claude-sonnet-5-5",
  mpMark: "Moninpeli",
  working: "Työskentelee",
  peopleLabel: (n: number, here: number) => `Keskustelun ihmiset: ${n}, paikalla ${here}`,

  // Whom an answer is for (the Pyytäjä line of step 4, round 1).
  forOne: (name: string) => `Pyytäjä: ${name}`,
  forMany: (names: string[]) => `Pyytäjät: ${names.join(", ")}`,
  youWord: "sinä",
  answering: "Agentti vastaa",
  jumpTo: (name: string) => `Siirry viestiin, johon agentti vastaa: ${name}`,
  queuedNext: "Jonossa · seuraavana",
  queuedWith: "Agentti lukee tämän samaan vastaukseen",

  // Collapsed agent output.
  showAll: "Näytä koko vastaus",
  showLess: "Näytä vähemmän",
  showAllWork: "Näytä koko vastaus ja työ",
  workSummary: "1 välivastaus · 5 työkalua · 2 min 40 s",

  // The catch-up a joiner sees.
  catchTitle: "Mitä tähän mennessä",
  catchMark: "Mallin kirjoittama",
  catchMeta: (n: number, at: string) => `${n} viestistä, kun liityit ${at} · Vain sinä näet tämän`,
  catchText:
    "Aino, Ville ja Eero tekevät yhdistyksen kevään tapahtumasivua (`sivut/tapahtumat.md`). Sivulla ovat talkoot la 12.4. ja kevätkokous su 26.4., ja talkoille on ilmoittautumislomake, jonka viimeinen päivä on su 5.4.",
  catchNext:
    "Auki: lomakkeen vastaanottajaosoite puuttuu, ja Ville ehdotti lomakkeeseen ruoka-allergioita ja aikaa.",
  catchNextLabel: "Auki",
  showHistory: (n: number) => `Näytä aiempi historia (${n} viestiä)`,
  hideHistory: "Piilota aiempi historia",
  toStart: "Siirry alkuun",
  collapseCatch: "Pienennä yhteenveto",
  expandCatch: "Näytä yhteenveto",
  catchShort: "Yhteenveto ennen liittymistäsi",
  historyCount: 13,

  lineStarted: "Aino aloitti moninpelin. Malli: Claude Sonnet 5.5 (palvelimen).",
  placeholder: "Kirjoita viesti",

  // Conversation content.
  m1: "Tehdään kevään tapahtumasivu: talkoot 12.4. ja kevätkokous 26.4. Ville ja Eero tuntevat tapahtumat, kutsun heidät mukaan.",
  r1: "Selvä. Teen tapahtumille omat osiot tiedostoon `sivut/tapahtumat.md`, kun tiedot ovat koossa. Kertokaa paikat ja ajat.",
  h1: "Talkoot ovat kerhotalon pihalla la 12.4. klo 10–14, sateella sisällä.",
  h2: "Kevätkokous on seurakuntatalolla su 26.4. klo 18. Kokouskutsuun tarvitaan lyhyt saate.",
  hr: "Lisäsin talkoot ja kevätkokouksen tiedostoon `sivut/tapahtumat.md`, ja `make test` meni läpi. Kevätkokouksen saate:\n\nTervetuloa yhdistyksen kevätkokoukseen seurakuntatalolle su 26.4. klo 18. Käsittelemme toimintakertomuksen ja tilinpäätöksen sekä valitsemme hallituksen. Kahvitarjoilu.",
  h3: "Hyvä, saate kelpaa.",

  ask: "Lisää talkoisiin ilmoittautumislomake tapahtumasivulle ja aja testit.",
  think: "Tarkistan ensin, onko sivustolla lomakepohjaa ja miten tapahtumasivu linkittää.",
  interim:
    "Sivustolla ei ole lomakepohjaa. Teen talkoille oman lomakkeen tiedostoon `lomakkeet/talkoot.html` ja linkin tapahtumasivulle.",
  long:
    "Talkoiden ilmoittautumislomake on sivulla, ja `make test` menee läpi.\n\nMitä tein:\n\n- Tein lomakkeen `lomakkeet/talkoot.html`: nimi, sähköposti ja lisätiedot. Ilmoittautuminen päättyy su 5.4.\n- Lisäsin tiedostoon `sivut/tapahtumat.md` talkoiden kohdalle linkin Ilmoittaudu talkoisiin.\n- Lomake lähettää vastaukset osoitteeseen, joka asetetaan tiedostossa `asetukset.yml` (kenttä `lomakkeet.vastaanottaja`). Kenttä on nyt tyhjä, joten lomake ei vielä lähetä mitään.\n- Lisäsin lomakkeelle testin `testit/lomakkeet.test.js`. Testejä on nyt 15, ja kaikki menevät läpi.\n\nSeuraavaksi: kerro, mikä osoite vastaanottajaksi laitetaan, niin lisään sen.",

  qVille: "Mitä muuta lomakkeessa kannattaisi kysyä kuin nimi? Talkoissa on keittolounas.",
  qEero: "Mikä on ilmoittautumisen viimeinen päivä? Laitan saman kevätkokouksen kutsuun.",
  aVille:
    "Nimen lisäksi kysyisin ruoka-allergiat keittolounasta varten, puhelinnumeron ja milloin pääsee paikalle (klo 10–12, 12–14 tai koko ajan). Lomakkeen muuttaminen tarvitsee työkaluja, joten Aino päättää, lisätäänkö kentät.",
  aVilleLive: "Nimen lisäksi kysyisin ruoka-allergiat keittolounasta varten, puhelinnumeron ja",
  aEero: "Ilmoittautuminen päättyy su 5.4. Sama päivä käy kevätkokouksen kutsuun.",
  aBoth:
    "**Ville:** nimen lisäksi kysyisin ruoka-allergiat keittolounasta varten, puhelinnumeron ja milloin pääsee paikalle (klo 10–12, 12–14 tai koko ajan). Lomakkeen muuttaminen tarvitsee työkaluja, joten Aino päättää, lisätäänkö kentät.\n\n**Eero:** ilmoittautuminen päättyy su 5.4. Sama päivä käy kevätkokouksen kutsuun.",
  aBothLive: "**Ville:** nimen lisäksi kysyisin ruoka-allergiat keittolounasta varten, puhelinnumeron ja",
};
