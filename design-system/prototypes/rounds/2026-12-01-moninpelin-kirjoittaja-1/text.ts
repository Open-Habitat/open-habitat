// The round's words, Finnish only: the round is reviewed in Finnish.
// Production words come through the production components. Every person,
// workspace, repository and message is synthetic.

export type Who = "aino" | "ville" | "juha" | "maija";
export type Viewer = "aino" | "ville";
export const NAMES: Record<Who, string> = {
  aino: "Aino Laine",
  ville: "Ville Virtanen",
  juha: "Juha Mäkelä",
  maija: "Maija Koski",
};
/** Daemon subjects; production's personHue maps them to three different
 * --ah-glyph colours (2, 1 and 5). */
export const SUBJECT: Record<Who, string> = { aino: "aino", ville: "ville", juha: "u1004", maija: "maija" };
export const first = (w: Who) => NAMES[w].split(" ")[0];
export type Role = "owner" | "participant" | "full_rights";
export const ROLE: Record<Who, Role> = { aino: "owner", ville: "full_rights", juha: "participant", maija: "participant" };

/** The conversation, in order. `own` lines differ by who is looking. */
export type Entry =
  | { k: "note"; id: string; text: Record<Viewer, string> }
  | { k: "member"; id: string; who: Who; event: "joined" | "full_rights_given" }
  | { k: "continue"; id: string; who: Who }
  | { k: "msg"; id: string; who: Who; at: string; text: string }
  | { k: "agent"; id: string; at: string; text: string };

export const CONVO: Entry[] = [
  {
    k: "note",
    id: "n1",
    text: {
      aino: "Aloitit moninpelin. Agentti vastaa kaikille mallilla GPT-5.5 (oma OpenAI-avain).",
      ville: "Aino aloitti moninpelin. Agentti vastaa kaikille mallilla GPT-5.5 (Ainon OpenAI-avain).",
    },
  },
  {
    k: "note",
    id: "n2",
    text: { aino: "Kutsuit: Ville, Juha ja Maija. Kutsu näkyy heillä kohdassa Jaettu kanssasi.", ville: "Aino kutsui: Ville, Juha ja Maija." },
  },
  {
    k: "msg",
    id: "m1",
    who: "aino",
    at: "14.02",
    text: "Tehdään kevätkokouksen sivu: aika, paikka ja esityslista. Ville ja Juha, täydentäkää, jos jotain puuttuu.",
  },
  {
    k: "agent",
    id: "a1",
    at: "14.03",
    text: "Teen luonnoksen tiedostoon `sivut/kevatkokous.md`. Tarvitsen vielä kokouksen ajan ja paikan; esityslistaan otan sääntöjen vakiokohdat.",
  },
  { k: "member", id: "j1", who: "ville", event: "joined" },
  { k: "member", id: "f1", who: "ville", event: "full_rights_given" },
  { k: "msg", id: "m2", who: "ville", at: "14.05", text: "Kokous on torstaina 26.3. klo 18 seurojentalolla, Kirkkotie 4." },
  {
    k: "msg",
    id: "m3",
    who: "ville",
    at: "14.05",
    text: "Esityslistaan pitää lisätä hallituksen jäsenten valinta, kaksi paikkaa on erovuorossa.",
  },
  {
    k: "agent",
    id: "a2",
    at: "14.06",
    text: "Lisäsin sivulle:\n\n- **Aika ja paikka:** torstai 26.3. klo 18, seurojentalo, Kirkkotie 4\n- **Esityslistan kohta 7:** hallituksen jäsenten valinta (2 erovuoroista paikkaa)\n\n`make site` meni läpi.",
  },
  { k: "note", id: "d1", text: { aino: "Maija ei liity.", ville: "Maija ei liity." } },
  { k: "member", id: "j2", who: "juha", event: "joined" },
  {
    k: "msg",
    id: "m4",
    who: "juha",
    at: "14.11",
    text: "Voisiko sivulle lisätä ilmoittautumislomakkeen? Kahvitarjoilua varten pitäisi tietää osallistujamäärä.",
  },
  {
    k: "agent",
    id: "a3",
    at: "14.11",
    text: "Lomake vaatii muutoksia sivuston tiedostoihin, ja vastaan sinulle vain tekstillä, kunnes Aino päästää minut jatkamaan. Sillä välin sivulle voisi laittaa sähköpostiosoitteen ilmoittautumisille.",
  },
  { k: "continue", id: "c1", who: "juha" },
  {
    k: "agent",
    id: "a4",
    at: "14.13",
    text: "Lisäsin ilmoittautumislomakkeen (`lomakkeet/ilmoittautuminen.yml`) ja linkin kevätkokouksen sivulle. Vastaukset tulevat hallituksen sähköpostiin.",
  },
  { k: "msg", id: "m5", who: "aino", at: "14.15", text: "Hyvä. Juha, katsotko vielä kahvitarjoilun tekstin?" },
  { k: "msg", id: "m6", who: "juha", at: "14.16", text: "Katson illalla ja kirjoitan tähän, jos jotain pitää muuttaa." },
  { k: "agent", id: "a5", at: "14.16", text: "Selvä. En muuta kahvitarjoilun tekstiä ennen Juhan kommentteja." },
];

export const T = {
  title: "Moninpelin kirjoittaja · kierros 1",
  intro:
    "Kolmen ihmisen ja agentin moninpeli. Vain se vaihtelee, miten kunkin ihmisen viestistä näkyy, kuka sen kirjoitti. Agentin vastaukset, Habitatin rivit, yläpalkki ja kirjoituskenttä ovat tuotannon. Näytä nykyinen tuotanto -valinta näyttää samat viestit tuotannon raidallisina.",
  directions: ["1 Kasvot", "2 Nimirivi", "3 Raita"],
  lines: [
    "Muiden viestit vasemmalla, kirjoittajan värirenkainen avatar kuplan vieressä ja nimi kuplassa; saman ihmisen peräkkäiset viestit yhden avatarin alla. Omat viestit oikealla kuten nyt.",
    "Kaikki ihmisten viestit samassa palstassa, omat mukaan lukien. Jokaisen kuplan yläpuolella nimirivi, jonka alussa kirjoittajan värinen piste, samassa muodossa kuin agentin PI-rivi. Ei ryhmittelyä.",
    "Tuotannon raita hiottuna: ohuempi kirjoittajan värinen raita kulkee saman ihmisen peräkkäisten viestien vierellä yhtenä, nimi kerran raidan alussa, ei avataria eikä kuplaa. Omat viestit oikealla kuten nyt.",
  ],
  /** The same lines for a phone, where the review bar must leave room for the conversation. */
  short: [
    "avatar kuplan vieressä, peräkkäiset viestit yhden alla; omat oikealla.",
    "värillinen piste ja nimi kuplan yllä, kaikki samassa palstassa.",
    "ohut värinen raita peräkkäisten viestien vierellä, nimi kerran; omat oikealla.",
  ],
  viewer: "Kenen silmin",
  viewers: { aino: "Aino (omistaja)", ville: "Ville (osallistuja)" } as Record<Viewer, string>,
  baseline: "Näytä nykyinen tuotanto",
  theme: "Teema",
  themes: { light: "Päivä", dark: "Yö" },
  notHere: "Tämä toiminto ei kuulu kierrokseen.",
  you: "Sinä",

  workspace: "yhdistys-sivut",
  convTitle: "Kevätkokouksen sivu",
  model: "GPT-5.5",
  mpMark: "Moninpeli",
  present: (n: number) => `${n} paikalla`,
  invite: "Kutsu",
  railMp: "Moninpeli · 3 paikalla",
  railOrdinary: "Valmis",
  open: [
    { id: "jasen", title: "Jäsenrekisterin siivous" },
    { id: "talkoot", title: "Kevättalkoiden ilmoitus" },
  ],
};
