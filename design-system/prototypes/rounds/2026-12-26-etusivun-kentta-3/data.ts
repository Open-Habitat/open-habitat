import type { Workspace } from "../../../../web/src/app/snapshot.ts";

// Invented content: a household, a home page, a cycling trip and notes, and
// thirty-six more workspaces for the person who has forty.

export type State = "reply" | "question" | "working" | "quiet";
export type Message = { who: "me" | "agent"; text: string };
/** `start` is how the agent's beginning goes: absent once it runs. */
export type Talk = { id: string; ws: string; title: string; state: State; minutes: number; recap?: string; next?: string; messages: Message[]; start?: "starting" | "failed" };
export type World = { workspaces: Workspace[]; talks: Talk[] };
export type Waiting = 0 | 3 | 12;

export const nameOf = (id: string) => id.slice(3);

export const space = (name: string, git = false): Workspace =>
  ({
    workspace_id: `ws_${name}`, name, path: `/home/aino/src/${name}`,
    kind: git ? "git_main_worktree" : "directory", visibility: "visible", mutation_state: "allowed", presence: "present",
    facts: [{ source: "filesystem", state: "confirmed" }],
    ...(git ? { git_summary: { branch: "main", dirty_count: 0 } } : {}),
  }) as unknown as Workspace;

/** What a start page says the workspace is for. Many have none. */
export const ABOUT: Record<string, string> = {
  talous: "Laskut, budjetti ja vakuutukset",
  kotisivu: "Kotisivun sivut, kuvat ja julkaisu",
  pyoraretki: "Reitit, lautat ja varusteet",
  muistiinpanot: "Kaikki, millä ei ole muuta paikkaa",
  yhteinen: "Tiimin ohjeet ja luettelo muista työtiloista",
  asiakaskirjeet: "Kirjepohjat ja lähetetyt kirjeet",
  tuotesivut: "Verkkokaupan tuotetekstit ja kuvat",
  raportit: "Kuukausiraportit ja luvut",
  reseptikirja: "Reseptit ja ostoslistat",
  sukututkimus: "Sukupuu ja lähteet",
  puutarha: "Istutukset ja kasvien hoito",
  kirjanpito: "Tositteet ja tilinpäätös",
  kesamokki: "Mökin remontti ja huolto",
  valokuvat: "Kuvien järjestely ja albumit",
  kuorolaulu: "Nuotit ja harjoitusaikataulu",
  kielikurssi: "Ranskan sanastot ja tehtävät",
};
const REST = ["reseptikirja", "sukututkimus", "puutarha", "kirjanpito", "kesamokki", "valokuvat", "kuorolaulu", "kielikurssi", "taloyhtio", "autohuolto", "blogi", "blogin-teema", "kirjastohaku", "saaasema", "lautapelit", "matkapaivakirja", "kuntosali", "lukupiiri", "partio", "kokoustila", "laskupohjat", "verkkokauppa", "verkkokauppa-testi", "uutiskirje", "podcast", "tilastot", "karttatyo", "varmuuskopiot", "kotiautomaatio", "kysely-2026", "esitykset", "ansioluettelo", "vuokrasopimus", "joululahjat", "talviurheilu", "arkisto-2025"];

const talk = (id: string, ws: string, title: string, state: State, minutes: number, ask: string, answer: string, recap?: string, next?: string): Talk => ({
  id, ws: `ws_${ws}`, title, state, minutes, recap, next,
  messages: [{ who: "me", text: ask }, ...(state === "working" ? [] : [{ who: "agent" as const, text: answer }])],
});

export const TALKS: Talk[] = [
  talk("sahko", "talous", "Sähkölaskut 2026", "reply", 6,
    "Kokoa tämän vuoden sähkölaskut yhteen taulukkoon.",
    "Taulukossa ovat nyt tammi–marraskuun laskut. Joulukuun lasku tulee vasta tammikuussa.",
    "Tammi–marraskuun laskut ovat taulukossa.", "Lisää joulukuun lasku, kun se tulee."),
  talk("reitti", "pyoraretki", "Reitti saaristoon", "question", 24,
    "Suunnittele kolmen päivän pyöräreitti saaristoon kesäkuulle.",
    "Reitistä on kaksi versiota. Toisessa on lyhyemmät päivät ja yksi lauttamatka enemmän. **Kumpaa jatkan?**",
    "Reitistä on kaksi versiota, ja lautta-ajat on tarkistettu.", "Valitse lyhyemmät päivät tai vähemmän lauttoja."),
  talk("yhteys", "kotisivu", "Yhteystiedot-sivu", "reply", 52,
    "Tee kotisivulle yhteystiedot.",
    "Sivu on valmis. Siinä ovat osoite, puhelinaika ja lomake.",
    "Yhteystiedot-sivu on valmis, ja lomake toimii.", "Katso sivu ja kerro, julkaistaanko se."),
  talk("kuvat", "kotisivu", "Kuvien pienennys", "working", 12, "Pienennä kotisivun kuvat, sivu latautuu hitaasti.", ""),
  talk("pakkaus", "pyoraretki", "Pakkauslista", "working", 14, "Tee pakkauslista kolmelle päivälle.", ""),
  talk("budjetti", "talous", "Joulukuun budjetti", "quiet", 1500, "Tee joulukuun budjetti.", "Budjetti on tiedostossa `joulukuu.md`."),
  talk("piparit", "muistiinpanot", "Piparit gluteenittomina", "quiet", 2900, "Muuta piparit gluteenittomiksi.", "Vaihdoin jauhot ja lisäsin psylliumia."),
  talk("fontit", "kotisivu", "Isompi teksti puhelimeen", "quiet", 5900, "Teksti on puhelimessa liian pientä.", "Suurensin tekstin ja tarkistin rivityksen."),
  talk("vakuutus", "talous", "Vakuutusten vertailu", "quiet", 8800, "Vertaa kotivakuutuksia.", "Vertailu on taulukossa. Erot ovat omavastuussa."),
];
const FORTY: Talk[] = [
  talk("aidat", "puutarha", "Pensasaidan leikkaus", "quiet", 800, "Milloin pensasaita leikataan?", "Loppukesällä."),
  talk("tosite", "kirjanpito", "Puuttuvat tositteet", "reply", 90, "Mitkä tositteet puuttuvat?", "Kolme tositetta puuttuu lokakuulta.", "Kolme tositetta puuttuu lokakuulta.", "Etsi tositteet."),
];

/** Nine more that wait, for the morning after a busy night. */
const MORE: Talk[] = [
  talk("lauttaliput", "pyoraretki", "Lauttaliput kesäkuulle", "question", 95, "Etsi lauttaliput.", "Aamulautta on halvempi. **Varataanko se?**", "Aamulautta on 14 euroa halvempi kuin iltalautta.", "Päätä, varataanko aamulautta."),
  talk("etusivukuva", "kotisivu", "Uusi kuva etusivulle", "reply", 110, "Vaihda etusivun kuva.", "Vaihdoin kuvan ja tein siitä pienen version puhelimeen.", "Etusivun kuva on vaihdettu.", "Katso kuva puhelimella."),
  talk("vesimaksu", "talous", "Vesimaksun nousu", "reply", 130, "Miksi vesimaksu nousi?", "Perusmaksu nousi, kulutus ei.", "Perusmaksu nousi lokakuussa, kulutus pysyi samana.", "Ei vaadi sinulta mitään."),
  talk("lahjalista", "muistiinpanot", "Lahjalista", "question", 160, "Tee lahjalista.", "Listalla on kuusi ihmistä. **Puuttuuko joku?**", "Listalla on kuusi ihmistä ja kaksi ehdotusta kullekin.", "Kerro, puuttuuko joku."),
  talk("varaosat", "pyoraretki", "Varaosat mukaan", "reply", 190, "Mitä varaosia matkalle?", "Kaksi sisärengasta, ketjulukko ja jarrupalat.", "Varaosien lista on valmis.", "Tarkista renkaan koko."),
  talk("lomake", "kotisivu", "Lomakkeen kiitosviesti", "question", 220, "Lisää lomakkeeseen kiitosviesti.", "Viesti on valmis. **Lähetetäänkö se myös sähköpostiin?**", "Kiitosviesti näkyy lomakkeen jälkeen.", "Päätä, lähteekö se myös sähköpostiin."),
  talk("verokortti", "talous", "Verokortin tulot", "reply", 260, "Laske vuoden tulot verokorttia varten.", "Laskin tulot marraskuun loppuun.", "Tulot on laskettu marraskuun loppuun.", "Lisää joulukuun palkka."),
  talk("kirjalista", "muistiinpanot", "Luettavat kirjat", "reply", 300, "Kokoa luettavat kirjat yhteen.", "Listalla on 14 kirjaa.", "Neljätoista kirjaa on yhdessä listassa.", "Valitse seuraava."),
  talk("kartta", "kotisivu", "Kartta yhteystietoihin", "reply", 340, "Lisää kartta.", "Kartta on kuvana, joten sivu ei hae mitään muualta.", "Kartta on lisätty kuvana.", "Tarkista, että paikka on oikein."),
];
const names = (list: string[], git: string[] = []) => list.map((n) => space(n, git.includes(n)));
const FOUR = ["kotisivu", "talous", "pyoraretki", "muistiinpanot"];

const waiting = (talks: Talk[], n: Waiting) =>
  n === 12 ? [...talks, ...MORE] : n ? talks : talks.map((t) => (t.state === "reply" || t.state === "question" ? { ...t, state: "quiet" as const, minutes: t.minutes + 900 } : t));
export const first = (): World => ({ workspaces: names(["muistiinpanot"]), talks: [] });
export const morning = (n: Waiting): World => ({ workspaces: names(FOUR, ["kotisivu"]), talks: waiting(TALKS, n) });
export const forty = (n: Waiting): World => ({ workspaces: names([...FOUR, ...REST], ["kotisivu", "blogi", "verkkokauppa"]), talks: waiting([...TALKS, ...FORTY], n) });
export const everyTalk = () => [...TALKS, ...FORTY, ...MORE];

export const MODELS = [
  { id: "anthropic/claude-opus-5-5", name: "Opus 5.5" },
  { id: "anthropic/claude-sonnet-5-5", name: "Sonnet 5.5" },
  { id: "anthropic/claude-haiku-5-5", name: "Haiku 5.5" },
];
/** Before the place is known: whichever model that workspace uses. */
export const PLACES_MODEL = { id: "tyotila", name: "Työtilan oletusmalli" };
/** The workspace's own default model, as the choice made there. */
export const modelOf = (ws?: string) => (ws === "ws_kotisivu" ? MODELS[1].id : MODELS[0].id);

/** What a sent message is called and what the agent says to it. */
const REPLIES: [RegExp, string, string][] = [
  [/desilitra/i, "Desilitra vehnäjauhoja", "Noin 60 grammaa. Tiiviiksi painettuna lähes 70."],
  [/sähkölasku taulukkoon/i, "Joulukuun sähkölasku", "Lisäsin joulukuun rivin taulukkoon. Laskua ei ole vielä kansiossa, joten summa on tyhjä. Lisää lasku, niin täydennän sen."],
  [/aukioloajat/i, "Joulun aukioloajat", "Lisäsin aukioloajat yhteystietosivulle. Sivu odottaa julkaisua, ja teen sen, kun sanot."],
  [/vuokrasopimus/i, "Vuokrasopimusten erot", "Tärkein ero on irtisanomisaika: vanhassa yksi kuukausi, uudessa kolme. Uudessa on myös indeksikorotus. Tein vertailun ja kolme kysymystä vuokranantajalle tiedostoon `vuokra-erot.md`."],
  [/tositteet/i, "Marraskuun tositteet", "Marraskuulta puuttuu kaksi tositetta: puhelinlasku ja postimaksu."],
  [/parturi/i, "Parturin aika", "Lisäsin muistiin: varaa parturi ennen joulua."],
  [/lautta/i, "Ensimmäinen lautta", "Kesäkuussa ensimmäinen lautta lähtee kello 7.10."],
  [/voit tehdä/i, "Mitä voin tehdä", "Voin kirjoittaa, laskea, etsiä tietoa ja tehdä tiedostoja puolestasi. Kerro jokin asia, joka odottaa tekijäänsä, niin aloitetaan siitä."],
];
export const titleOf = (text: string) => REPLIES.find(([r]) => r.test(text))?.[1] ?? (text.length > 46 ? `${text.slice(0, 44).trimEnd()}…` : text);
export const answerOf = (text: string, ws: string) => REPLIES.find(([r]) => r.test(text))?.[2] ?? `Selvä. Katson ensin, mitä työtilassa \`${nameOf(ws)}\` on, ja kerron sitten, miten etenen.`;
