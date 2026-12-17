// The site text as the fictional server Tammi has it: seven people,
// administrator Aino Virtanen, person Leena Koski. Version 2 is what everyone
// acknowledged; version 3 is the change the round makes, so the person's
// "changed" view and the administrator's save show the same difference.

export const SERVER = "Tammi";
export const ADMIN = "Aino Virtanen";
export const PERSON = "Leena Koski";
export const PEOPLE = 7;

export const V1 = `Tällä palvelimella tehdään Tammen omaa kehitystyötä.

- Älä tuo tälle palvelimelle asiakkaiden henkilötietoja. Käytä testiaineistoa tai poista tunnistetiedot ennen siirtoa.
- Jos et ole varma, saako aineiston tuoda tänne, kysy Ainolta ennen siirtoa.`;

export const V2 = `Tällä palvelimella tehdään Tammen omaa kehitystyötä.

- Älä tuo tälle palvelimelle asiakkaiden henkilötietoja. Käytä testiaineistoa tai poista tunnistetiedot ennen siirtoa.
- Salasanat ja API-avaimet kuuluvat avainsäilöön, eivät keskusteluihin eivätkä repositorioihin.
- Jos et ole varma, saako aineiston tuoda tänne, kysy Ainolta ennen siirtoa.`;

export const V3 = `Tällä palvelimella tehdään Tammen omaa kehitystyötä.

- Älä tuo tälle palvelimelle asiakkaiden henkilötietoja. Käytä testiaineistoa tai poista tunnistetiedot ennen siirtoa.
- Salasanat ja API-avaimet kuuluvat avainsäilöön, eivät keskusteluihin eivätkä repositorioihin.
- Älä jaa julkista linkkiä keskusteluun, jossa käsitellään tarjouksia tai hintoja.
- Jos et ole varma, saako aineiston tuoda tänne, kysy Ainolta ennen siirtoa.`;

export const CHANGE_NOTE = "Lisätty kohta julkisista linkeistä tarjouskeskusteluihin.";

/** The honest limit, said the same way everywhere. */
export const LIMIT = "Teksti ohjaa ihmisiä ja agentteja. Se ei tunnista eikä estä aineistoa.";

export type Version = { n: number; at: string; by: string; note: string; acked: number; text: string };
export const history: Version[] = [
  { n: 1, at: "4.11.2026", by: ADMIN, note: "Ensimmäinen versio.", acked: 5, text: V1 },
  { n: 2, at: "28.11.2026", by: ADMIN, note: "Lisätty kohta avainsäilöstä.", acked: 7, text: V2 },
];

/** Lines of `next` that `prev` does not have: the person's "what changed". */
export function addedLines(prev: string, next: string): Set<string> {
  const had = new Set(prev.split("\n").map((l) => l.trim()));
  return new Set(next.split("\n").map((l) => l.trim()).filter((l) => l && !had.has(l)));
}

/** How the text is placed in an agent's instructions (the daemon's job). */
export function agentBlock(text: string, at: string) {
  return `## Palvelimen ${SERVER} säännöt\n\nYlläpitäjä on kirjoittanut tämän kaikille tämän palvelimen ihmisille ja agenteille (muutettu ${at}). Noudata sitä joka työtilassa. Jos pyyntö on ristiriidassa sen kanssa, kerro siitä ihmiselle ennen kuin jatkat.\n\n${text}`;
}

/** The order an agent reads its instructions in, the site text second. */
export const layers = [
  { id: "habitat", label: "Habitatin ympäristö", who: "Open Habitat", desc: "Miten tämä palvelin toimii: selain, näkymät, taustatyö." },
  { id: "site", label: `Palvelimen ${SERVER} säännöt`, who: "Ylläpitäjä", desc: "Tämä teksti. Henkilö tai agentti ei voi muuttaa sitä." },
  { id: "own", label: "Omat ohjeet", who: "Henkilö", desc: "Asetukset › Tili › Ohjeet agentille." },
  { id: "project", label: "Työtilan AGENTS.md", who: "Repositorio", desc: "Projektin omat ohjeet." },
] as const;

/** Where the text reaches agents (an assumption to verify in implementation). */
export const REACH = "Keskustelut selaimessa, taustatyöt ja päätteessä käynnistetty pi";
