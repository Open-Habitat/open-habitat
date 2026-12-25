// Everything is invented: a small club's trip and a summer cottage.

export type Moment = "first" | "later" | "knows";
export const MOMENTS: { id: Moment; label: string }[] = [
  { id: "first", label: "Ensimmäinen päivä" },
  { id: "later", label: "Viikkoja myöhemmin" },
  { id: "knows", label: "Selitä on jo tuttu" },
];

export const NAMES = ["1 Näkyvissä", "2 Ihmetellessä", "3 Katselemalla"];
export const LINES = [
  "Painike Mikä tämä on? pysyy samassa kulmassa joka sivulla.",
  "Selitys tulee sen kohdan viereen, jota jäät miettimään.",
  "Rauhallinen sivu näyttää, mitä täällä voi tehdä, ja avaa oikean paikan.",
];

/** What to try in each direction, by moment, with a pointer and by touch. */
export const TRY: Record<Moment, [string, string]>[] = [
  {
    first: ["Paina vasemman alakulman Mikä tämä on? ja vie osoitin minkä tahansa kohdan päälle.", "Paina yläreunan ?-painiketta ja napauta sitten mitä tahansa kohtaa."],
    later: ["Mietit yläpalkin kuvaketta, jossa on kaksi palstaa. Paina Mikä tämä on? ja osoita sitä.", "Mietit yläpalkin rengasta. Paina ? ja napauta rengasta."],
    knows: ["Sanat ovat jääneet pois, ja jäljellä on ?. Paikka ei muutu.", "Pelkkä ? pysyy paikallaan. Mikään ei vilku eikä ehdota."],
  },
  {
    first: ["Pidä osoitinta sekunti Oma selain -painikkeen päällä.", "Paina jotakin painiketta pitkään, esimerkiksi Sanele."],
    later: ["Mietit yläpalkin kuvaketta, jossa on kaksi palstaa. Pidä osoitinta sen päällä.", "Avaa ⋯ ja paina Mitä nämä tekevät? Tai paina rengasta pitkään."],
    knows: ["Pidä osoitinta saman kuvakkeen päällä: näkyy enää nimi.", "⋯-valikossa on yhä sama rivi. Pitkä painallus toimii, mutta mikään ei mainosta sitä."],
  },
  {
    first: ["Paina Katso, mitä täällä voi tehdä, ja valitse listasta jokin kohta.", "Paina Katso, mitä täällä voi tehdä, ja valitse listasta jokin kohta."],
    later: ["Avaa Etusivu. Rivi sivun lopussa vie samaan listaan, samoin tilivalikko.", "Avaa Etusivu talon kuvasta. Rivi on sivun lopussa."],
    knows: ["Etusivulla ei ole enää riviä. Lista löytyy tilivalikosta.", "Etusivulla ei ole enää riviä. Lista löytyy tilivalikosta."],
  },
];

export const QUIET = [
  "Hiljenee: kolmen käyttökerran jälkeen sanat jäävät pois ja ? jää.",
  "Hiljenee: sama kohta selittyy kahdesti, sitten näkyy vain nimi. Selitä-rivi lähtee, kun sitä on kerran käytetty tai se on näkynyt viidesti.",
  "Hiljenee: etusivun rivi lähtee, kun lista on katsottu tai painat Ei kiitos. Sivu jää tilivalikkoon.",
];

export const T = {
  what: "Mikä tämä on?",
  others: "Selitä muutkin kohdat",
  whole: "Selitä koko näkymä",
  menuWhat: "Mitä nämä tekevät?",
  restHint: "Mietityttääkö jokin? Pidä osoitinta sen päällä hetki.",
  pressHint: "Mietityttääkö jokin? Paina sitä pitkään.",
  tour: "Mitä täällä voi tehdä",
  tourLink: "Katso, mitä täällä voi tehdä",
  tourLead: "Valitse, mikä kiinnostaa. Näet oikean paikan ja sen selityksen.",
  seen: "Katsottu",
  noThanks: "Ei kiitos, älä näytä etusivulla",
  gone: "Etusivu ei enää näytä tätä. Lista löytyy tilivalikosta.",
  notHere: "Tämä paikka ei ole mukana prototyypissä.",
};

/** The page of direction 3: the wish first, the product's own part second. */
export type Tour = { wish: string; text: string; where: "rail" | "bar" | "field"; sel: string; menu?: string };
export const TOUR: { title: string; items: Tour[] }[] = [
  {
    title: "Keskustelussa",
    items: [
      { wish: "Puhu kirjoittamisen sijaan", text: "Sanele viesti, ja teksti ilmestyy kenttään.", where: "field", sel: '[data-testid="dictation-mic"]' },
      { wish: "Muokkaa tiedostoa yhdessä", text: "Avaa tiedosto keskustelun viereen ja kirjoita samaan aikaan agentin kanssa.", where: "bar", sel: '[data-testid="toggle-editor"]', menu: '[data-testid="menu-toggle-editor"]' },
      { wish: "Siirrä valmis pois silmistä", text: "Arkistoi keskustelu. Sen saa takaisin.", where: "bar", sel: '[data-testid="header-archive"]', menu: '[data-testid="menu-archive"]' },
    ],
  },
  {
    title: "Koko Habitatissa",
    items: [
      { wish: "Löydä vanha keskustelu", text: "Hae nimellä tai sanalla, jonka muistat.", where: "rail", sel: '[data-testid="search-door"]' },
      { wish: "Kirjaudu sivustolle agentin puolesta", text: "Kirjaudu itse, ja agentti jatkaa siitä.", where: "rail", sel: '[data-testid="browser-rail-row"]' },
      { wish: "Katso, mitä on tehty", text: "Agentin tekemät sivut ja tiedostot ovat yhdessä paikassa.", where: "rail", sel: '[data-testid="rail-shares"]' },
      { wish: "Pane työ toistumaan", text: "Agentti tekee saman joka maanantai, vaikka et ole paikalla.", where: "rail", sel: '[data-testid="rail-schedules"]' },
      { wish: "Tarkista, mihin agentti pääsee", text: "Näet tilit ja koneet, joita agentti voi käyttää.", where: "rail", sel: '[data-testid="rail-resources"]' },
    ],
  },
];

export const START = {
  title: "Kevätretki",
  body: "Täällä suunnitellaan yhdistyksen **kevätretki**. Kansiossa ovat viime vuoden ohjelma ja osallistujalista.",
  goals: [
    { title: "Tee retkelle ohjelma", when: "Kun päivä on päätetty.", prompt: "Tee kevätretkelle ohjelma viime vuoden pohjalta." },
    { title: "Kirjoita kutsu", when: "Kun ohjelma on valmis.", prompt: "Kirjoita kutsu kevätretkelle." },
    { title: "Vertaa bussitarjouksia", when: "Kun tarjoukset ovat kansiossa.", prompt: "Vertaa bussitarjouksia." },
    { title: "Tutustu kansioon", when: "Kun et vielä tunne sen sisältöä.", prompt: "Kerro, mitä kansiossa on." },
  ],
};

export const ASK = "Montako ilmoittautunutta retkelle on, ja mahtuvatko kaikki yhteen bussiin?";
export const REPLY =
  "Ilmoittautuneita on **46**, ja bussissa on 49 paikkaa, joten kaikki mahtuvat.\n\n- Neljä pyysi kasvisruokaa.\n- Kaksi nousee kyytiin vasta huoltoasemalta.\n\nPäivitin osallistujalistan. Haluatko, että kirjoitan muistutuksen niille, jotka eivät ole vielä maksaneet?";
export const ASK_2 = "Kirjoita. Pidä se lyhyenä.";
export const REPLY_2 =
  "Muistutus on valmis tiedostossa `muistutus.md`:\n\n> Hei! Kevätretken maksu puuttuu vielä. Ehdithän hoitaa sen perjantaihin mennessä. Nähdään bussilla!\n\nEn ole lähettänyt sitä kenellekään.";

export const CONVERSATIONS = [
  { id: "retki", title: "Kevätretken bussi", ws: "kevatretki", state: "waiting", age: 4 },
  { id: "kutsu", title: "Kutsu jäsenille", ws: "kevatretki", state: "waiting", age: 32 },
  { id: "laituri", title: "Laiturin puutavara", ws: "kesamokki", state: "working", age: 2 },
  { id: "kasvimaa", title: "Kasvimaan suunnitelma", ws: "kesamokki", state: "quiet", age: 1500 },
  { id: "budjetti", title: "Yhdistyksen budjetti", ws: "yhdistys", state: "quiet", age: 2900 },
] as const;
