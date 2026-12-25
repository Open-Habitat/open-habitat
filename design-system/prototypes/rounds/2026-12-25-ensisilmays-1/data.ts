import type { Workspace } from "../../../../web/src/app/snapshot";

// Invented content: a household, a home page, a cycling trip and recipes.
// energia.example is a reserved name.

export type State = "reply" | "question" | "working" | "quiet";
export type Message = { who: "me" | "agent"; text: string };
export type Talk = { id: string; ws: string; title: string; state: State; minutes: number; recap?: string; next?: string; messages: Message[] };
export type World = { workspaces: Workspace[]; talks: Talk[]; last: string };

export const space = (name: string, git = false): Workspace =>
  ({
    workspace_id: `ws_${name}`, name, path: `/home/aino/src/${name}`,
    kind: git ? "git_main_worktree" : "directory", visibility: "visible", mutation_state: "allowed", presence: "present",
    facts: [{ source: "filesystem", state: "confirmed" }],
    ...(git ? { git_summary: { branch: "main", dirty_count: 0 } } : {}),
  }) as unknown as Workspace;

const talk = (id: string, ws: string, title: string, state: State, minutes: number, ask: string, answer: string, recap?: string, next?: string): Talk => ({
  id, ws: `ws_${ws}`, title, state, minutes, recap, next,
  messages: [{ who: "me", text: ask }, ...(state === "working" ? [] : [{ who: "agent" as const, text: answer }])],
});

export const TALKS: Talk[] = [
  talk("sahko", "kotitalous", "Sähkölaskut 2026", "reply", 6,
    "Kokoa tämän vuoden sähkölaskut yhteen taulukkoon.",
    "Taulukossa ovat nyt tammi–kesäkuun laskut. Loput ovat palvelussa `energia.example`, ja sinne pitää kirjautua.\n\nKirjaudu sinne palvelimen selaimessa, jonka nimi on **Oma selain**. Haen loput laskut, kun olet kirjautunut.",
    "Tammi–kesäkuun laskut ovat taulukossa. Loput ovat energia.example-palvelussa.", "Kirjaudu palveluun Omassa selaimessa."),
  talk("reitti", "pyoraretki", "Reitti saaristoon", "question", 24,
    "Suunnittele kolmen päivän pyöräreitti saaristoon kesäkuulle.",
    "Reitistä on kaksi versiota. Toisessa on lyhyemmät päivät ja yksi lauttamatka enemmän. **Kumpaa jatkan?**",
    "Reitistä on kaksi versiota, ja lautta-ajat on tarkistettu.", "Valitse lyhyemmät päivät tai vähemmän lauttoja."),
  talk("yhteys", "kotisivu", "Yhteystiedot-sivu", "reply", 52,
    "Tee kotisivulle yhteystiedot.",
    "Sivu on valmis. Siinä ovat osoite, puhelinaika ja lomake.",
    "Yhteystiedot-sivu on valmis, ja lomake toimii.", "Katso sivu ja kerro, julkaistaanko se."),
  talk("kuvat", "kotisivu", "Kuvien pienennys", "working", 2, "Pienennä kotisivun kuvat, sivu latautuu hitaasti.", ""),
  talk("pakkaus", "pyoraretki", "Pakkauslista", "working", 4, "Tee pakkauslista kolmelle päivälle.", ""),
  talk("budjetti", "kotitalous", "Joulukuun budjetti", "quiet", 1500, "Tee joulukuun budjetti.", "Budjetti on tiedostossa `joulukuu.md`."),
  talk("piparit", "reseptikirja", "Piparit gluteenittomina", "quiet", 2900, "Muuta piparit gluteenittomiksi.", "Vaihdoin jauhot ja lisäsin psylliumia."),
  talk("ostos", "reseptikirja", "Viikon ostoslista", "quiet", 4400, "Tee ostoslista viikon resepteistä.", "Lista on valmis, ja siinä on 23 riviä."),
  talk("fontit", "kotisivu", "Isompi teksti puhelimeen", "quiet", 5900, "Teksti on puhelimessa liian pientä.", "Suurensin tekstin ja tarkistin rivityksen."),
  talk("vakuutus", "kotitalous", "Vakuutusten vertailu", "quiet", 8800, "Vertaa kotivakuutuksia.", "Vertailu on taulukossa. Erot ovat omavastuussa."),
];

export const first = (n: 1 | 2): World => ({
  workspaces: [space("muistiinpanot"), space("kotisivu", true)].slice(0, n), talks: [], last: "ws_muistiinpanot",
});
export const morning = (): World => ({
  workspaces: [space("kotisivu", true), space("kotitalous"), space("pyoraretki"), space("reseptikirja", true)], talks: TALKS, last: "ws_kotitalous",
});
