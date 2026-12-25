import type { CardId } from "../../../../web/src/components/explainParts";
// Everything is invented: a small club's trip and a summer cottage.

export type Moment = "first" | "fast" | "wonder" | "step" | "ask";
export const MOMENTS: { id: Moment; label: string }[] = [
  { id: "first", label: "Ensimmäinen päivä" },
  { id: "fast", label: "Tavallinen päivä" },
  { id: "wonder", label: "Mietin yhtä" },
  { id: "step", label: "Selitystilaan ja takaisin" },
  { id: "ask", label: "Kysyn agentilta" },
];

export const NAMES = ["1 Kasvaa", "2 Pyydettäessä", "3 Lämpenee"];
export const LINES = [
  "Ensin nimi. Kun jäät paikalle, sama laatikko kasvaa selitykseksi.",
  "Nimi ja ? tulevat heti. Selitys tulee vain, kun pyydät.",
  "Ensimmäinen selitys antaa odottaa. Sen jälkeen naapurit vastaavat heti.",
];

/** What to try, by direction and moment, with a pointer and by touch. */
const STEP = "Paina selityksessä Selitä muutkin kohdat. Kentässä on viesti kesken: katso, että se säilyy. Esc tai Lopeta palauttaa.";
const STEP_TOUCH = "Paina @-merkkiä pitkään, nosta sormi ja paina Selitä muutkin kohdat. Kentän keskeneräinen viesti säilyy. Lopeta palauttaa.";
const ASK: [string, string] = ["Valitse kysymys alta tai kirjoita se itse. Älä koske mihinkään, kun vastaus tulee, niin kohta aukeaa.", "Valitse kysymys. Puhelimessa sivupalkin kohta aukeaa vasta vastauksen painikkeesta."];
export const TRY: Record<Moment, [string, string]>[] = [
  {
    first: ["Pidä osoitinta yläpalkin kuvakkeen päällä noin sekunti.", "Paina mikrofonia pitkään. Pidä sormi alhaalla ja katso, miten laatikko kasvaa."],
    fast: ["Kulje nopeasti yläpalkin ja sivupalkin yli. Selityksiä ei pitäisi tulla yhtään.", "Käytä painikkeita tavallisesti. Lyhyt napautus ei selitä mitään."],
    wonder: ["Mietit yläpalkin kuvaketta, jossa on kaksi palstaa. Jää sen päälle ja vie osoitin sitten laatikkoon.", "Mietit kentän alla olevaa @-merkkiä. Paina sitä pitkään."],
    step: [`Jää Editori-kuvakkeen päälle. ${STEP}`, STEP_TOUCH],
    ask: ASK,
  },
  {
    first: ["Vie osoitin yläpalkin kuvakkeen päälle ja paina laatikon ?-merkkiä.", "Paina mikrofonia pitkään. Pitkä painallus on jo pyyntö, joten selitys tulee heti."],
    fast: ["Kulje nopeasti yläpalkin yli. Näet vain nimiä, vaikka jäisit paikalle.", "Käytä painikkeita tavallisesti. Lyhyt napautus ei selitä mitään."],
    wonder: ["Vie osoitin kahden palstan kuvakkeen päälle ja paina ?. Myös ?-näppäin toimii, kun et ole kirjoittamassa.", "Mietit kentän alla olevaa @-merkkiä. Paina sitä pitkään."],
    step: [`Paina Editori-kuvakkeen laatikossa ?. ${STEP}`, STEP_TOUCH],
    ask: ASK,
  },
  {
    first: ["Pidä osoitinta yläpalkin kuvakkeen päällä, kunnes selitys tulee. Siirry sitten viereiseen.", "Paina mikrofonia pitkään ja liu'uta sormi nostamatta viereiseen painikkeeseen."],
    fast: ["Kulje nopeasti yläpalkin ja sivupalkin yli. Mikään ei lämpene, ellet pysähdy.", "Käytä painikkeita tavallisesti. Lyhyt napautus ei selitä mitään."],
    wonder: ["Jää kahden palstan kuvakkeen päälle. Kulje sitten sen naapureissa ja sivupalkissa.", "Paina kentän alla olevaa @-merkkiä pitkään ja liu'uta sormi nostamatta sen naapureihin."],
    step: [`Jää Editori-kuvakkeen päälle. ${STEP}`, STEP_TOUCH],
    ask: ASK,
  },
];

export const T = {
  askThis: "Mitä tämä tekee?",
  others: "Selitä muutkin kohdat",
  whole: "Selitä koko näkymä",
  menuWhat: "Mitä nämä tekevät?",
  close: "Sulje",
  hints: ["Mietityttääkö jokin? Pidä osoitinta sen päällä hetki.", "Mietityttääkö jokin? Vie osoitin sen päälle ja paina ?", "Mietityttääkö jokin? Pidä osoitinta sen päällä hetki."],
  pressHint: "Mietityttääkö jokin? Paina sitä pitkään.",
  notHere: "Tämä paikka ei ole mukana prototyypissä.",
  hidden: "Kohta ei ole nyt näkyvissä.",
};

/* ---------- Asking the agent ---------- */

/** A place on the person's screen, as the agent names it. */
export type Place = {
  /** The place's address in the agent's command. */
  address: string;
  card?: CardId;
  name: string;
  where: string;
  sel?: string;
  view?: "workspace";
  rail?: true;
  menu?: string;
  button: string;
};
const BROWSER: Place = { address: "explain:B07", card: "B07", name: "Oma selain", where: "Sivupalkissa", sel: '[data-testid="browser-rail-row"]', rail: true, button: "Näytä" };
const EDITOR: Place = { address: "explain:Y07", card: "Y07", name: "Editori", where: "Yläpalkissa", sel: '[data-testid="toggle-editor"]', menu: '[data-testid="menu-toggle-editor"]', button: "Näytä" };
const TERMINAL: Place = { address: "explain:Y08", card: "Y08", name: "Pääte", where: "Yläpalkissa", sel: '[data-testid="toggle-terminal"]', menu: '[data-testid="menu-toggle-terminal"]', button: "Näytä" };
const DELETE: Place = { address: "explain:T06", card: "T06", name: "Poista työtila…", where: "Työtilan sivulla", sel: '[data-testid="delete-workspace"]', view: "workspace", button: "Avaa sivu ja näytä" };
const MODE: Place = { address: "explain", name: "Selitystila", where: "Koko näkymä", button: "Selitä" };

export type Question = { id: string; chip: string; ask: string; match: RegExp; reply: string; places: Place[]; leaves?: true };
export const QUESTIONS: Question[] = [
  {
    id: "seen", chip: "Mikä tuo nuolen kuva on?", ask: "Mikä tuo nuolen kuva tuolla vasemmalla on?", match: /nuol|ikkuna|selain|vasemmalla/i,
    reply: "Se on **Oma selain**: selain, joka on palvelimella ja jota voimme käyttää molemmat. Avaa se esimerkiksi silloin, kun tarvitsen sivustoa, jolle vain sinä voit kirjautua.", places: [BROWSER],
  },
  { id: "mode", chip: "Näytä selitykset", ask: "Näytä selitykset", match: /selity|selitä|selitys/i, reply: "Selitystila kertoo, mitä mikin kohta tekee. Osoita tai napauta kohtaa, jota mietit. Lopeta-painike vie takaisin.", places: [MODE] },
  { id: "page", chip: "Mistä poistan työtilan?", ask: "Mistä poistan työtilan?", match: /poist/i, reply: "Työtilan omalta sivulta, painikkeesta **Poista työtila…**. Kansio menee roskakoriin, ja sieltä sen saa takaisin.", places: [DELETE] },
  { id: "unsure", chip: "Mikä se neliö ylhäällä on?", ask: "Mikä se neliö ylhäällä on?", match: /neliö|ylhäällä/i, reply: "Ylhäällä on kaksi neliön näköistä painiketta. **Editori** avaa tiedostot ja **Pääte** komentorivin. Kumpaa tarkoitit?", places: [EDITOR, TERMINAL] },
  { id: "left", chip: "Kysyn ja ehdin lähteä", ask: "Mikä tuo nuolen kuva tuolla vasemmalla on?", match: /$^/, reply: "Se on **Oma selain**: selain, joka on palvelimella ja jota voimme käyttää molemmat. Avaa se esimerkiksi silloin, kun tarvitsen sivustoa, jolle vain sinä voit kirjautua.", places: [BROWSER], leaves: true },
];
export const UNKNOWN = "Tässä kokeilussa osaan vastata vain ylälaidan valmiisiin kysymyksiin.";

export const START = {
  title: "Kevätretki",
  body: "Täällä suunnitellaan yhdistyksen **kevätretki**. Kansiossa ovat viime vuoden ohjelma ja osallistujalista.",
  goals: [
    { title: "Tee retkelle ohjelma", when: "Kun päivä on päätetty.", prompt: "Tee kevätretkelle ohjelma viime vuoden pohjalta." },
    { title: "Kirjoita kutsu", when: "Kun ohjelma on valmis.", prompt: "Kirjoita kutsu kevätretkelle." },
    { title: "Vertaa bussitarjouksia", when: "Kun tarjoukset ovat kansiossa.", prompt: "Vertaa bussitarjouksia." },
  ],
};
export const DRAFT = "Lisää muistutukseen vielä, että bussi lähtee";

export const SAID = [
  { id: "q1", who: "you" as const, text: "Montako ilmoittautunutta retkelle on, ja mahtuvatko kaikki yhteen bussiin?", time: "10.02" },
  { id: "a1", who: "agent" as const, text: "Ilmoittautuneita on **46**, ja bussissa on 49 paikkaa, joten kaikki mahtuvat.\n\n- Neljä pyysi kasvisruokaa.\n- Kaksi nousee kyytiin vasta huoltoasemalta.\n\nPäivitin osallistujalistan. Haluatko, että kirjoitan muistutuksen niille, jotka eivät ole vielä maksaneet?", time: "10.04" },
  { id: "q2", who: "you" as const, text: "Kirjoita. Pidä se lyhyenä.", time: "10.06" },
  { id: "a2", who: "agent" as const, text: "Muistutus on valmis tiedostossa `muistutus.md`. En ole lähettänyt sitä kenellekään.", time: "10.07" },
];

export const CONVERSATIONS = [
  { id: "retki", title: "Kevätretken bussi", ws: "kevatretki", state: "waiting", age: 4 },
  { id: "kutsu", title: "Kutsu jäsenille", ws: "kevatretki", state: "waiting", age: 32 },
  { id: "laituri", title: "Laiturin puutavara", ws: "kesamokki", state: "working", age: 2 },
  { id: "kasvimaa", title: "Kasvimaan suunnitelma", ws: "kesamokki", state: "quiet", age: 1500 },
  { id: "budjetti", title: "Yhdistyksen budjetti", ws: "yhdistys", state: "quiet", age: 2900 },
] as const;
