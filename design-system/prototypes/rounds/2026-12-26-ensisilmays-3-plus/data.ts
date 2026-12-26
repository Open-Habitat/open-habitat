import type { Workspace } from "../../../../web/src/app/snapshot.ts";

// Invented content: a household, a home page, a cycling trip and notes, and
// thirty-six more workspaces for the person who has forty.

export type State = "reply" | "question" | "working" | "quiet";
export type Message = { who: "me" | "agent"; text: string };
/** `waits`: its agent is still starting. `failed`: the agent did not start. */
export type Talk = { id: string; ws: string; title: string; state: State; minutes: number; recap?: string; next?: string; messages: Message[]; waits?: boolean; failed?: boolean };
export type World = { workspaces: Workspace[]; talks: Talk[] };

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

export const names = (list: string[], git: string[] = []) => list.map((n) => space(n, git.includes(n)));
const FOUR = ["kotisivu", "talous", "pyoraretki", "muistiinpanot"];

export const first = (): World => ({ workspaces: names(["muistiinpanot"]), talks: [] });
export const morning = (): World => ({ workspaces: names(FOUR, ["kotisivu"]), talks: TALKS });
export const forty = (): World => ({ workspaces: names([...FOUR, ...REST], ["kotisivu", "blogi", "verkkokauppa"]), talks: [...TALKS, ...FORTY] });
