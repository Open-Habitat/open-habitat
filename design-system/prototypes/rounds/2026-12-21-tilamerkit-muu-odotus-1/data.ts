// Fictional Example Studio conversations for the round.
import { at } from "./clock";
import type { MarkAsk, MarkState } from "../../../../web/src/components/HabitatMark";

export type TargetKind = "workers" | "person" | "process" | "wake";
export type Target = { kind: TargetKind; text: string; n?: number };
export type Section = "yours" | "running" | "quiet";
export type Person = { subject: string; name: string; invited: boolean; here: boolean; typing: boolean };
export type Row = {
  id: string;
  title: string;
  ws: "studio" | "asiakkaat" | "kuvat";
  section: Section;
  /** What the agent itself does. */
  does: "working" | "holding" | "done" | "reply" | "read" | "unknown";
  /** Everything it waits for besides the person, the one the row names first. */
  waits?: Target[];
  /** Minutes since the last change; since the wait began while it waits. */
  ago: number;
  /** The scheduled wake, Unix ms. */
  wakeAt?: number;
  workers?: { working: number; idle: number };
  processes?: number;
  ask?: MarkAsk;
  people?: Person[];
  /** How production draws the same state today. */
  today: MarkState;
  /** The state in words: the row's description and the header. */
  said: string;
  you: string;
  agent: string;
};

export const WS = {
  studio: { name: "Example Studio", letters: "ES", hue: 1 },
  asiakkaat: { name: "Asiakkaat", letters: "AS", hue: 5 },
  kuvat: { name: "Kuvapankki", letters: "KU", hue: 3 },
};

const eero: Person = { subject: "eero", name: "Eero Salo", invited: false, here: true, typing: false };

const w3: Target = { kind: "workers", n: 3, text: "3 workeria" };
const spring = {
  id: "kevat", title: "Kevätjulkaisu", ws: "studio",
  you: "Valmistele kevätjulkaisu: tekstit, kuvat ja linkit. Aja ne workereina.",
} as const;

/** One conversation's evening, step by step. */
export const PHASES: { label: string; row: Row }[] = [
  { label: "Agentti työskentelee itse", row: { ...spring, section: "running", does: "working", ago: 0, today: "working", said: "Työskentelee", agent: "Jaan työn kolmeen osaan ja kirjoitan workereille ohjeet." } },
  { label: "Odottaa kolmea workeria", row: { ...spring, section: "running", does: "holding", waits: [w3], workers: { working: 3, idle: 0 }, ago: 12, today: "working", said: "Odottaa 3 workeria", agent: "Käynnistin kolme workeria: tekstit, kuvat ja linkit. Jatkan, kun ne ovat valmiita." } },
  { label: "Yksi worker jäljellä", row: { ...spring, section: "running", does: "holding", waits: [{ kind: "workers", n: 1, text: "kuvat" }], workers: { working: 1, idle: 0 }, ago: 31, today: "working", said: "Odottaa workeria kuvat", agent: "Tekstit ja linkit ovat valmiit. Odotan vielä kuvia." } },
  { label: "Worker odottaa sinua", row: { ...spring, section: "yours", does: "reply", workers: { working: 0, idle: 1 }, ago: 2, today: "waiting", said: "Worker odottaa sinua", agent: "Kuvien worker pysähtyi ja odottaa, että katsot rajaukset." } },
  { label: "Uusi vastaus", row: { ...spring, section: "yours", does: "reply", ago: 0, today: "waiting", said: "Uusi vastaus", agent: "Kevätjulkaisu on valmis tarkistettavaksi. Kuvat, tekstit ja linkit ovat paikoillaan." } },
];

const others: Row[] = [
  { id: "kysely", title: "Asiakaskyselyn kooste", ws: "asiakkaat", section: "yours", does: "reply", ago: 6, today: "waiting", said: "Uusi vastaus", you: "Tee kyselystä yhden sivun kooste.", agent: "Kooste on valmis. Kolme asiaa nousi esiin ylitse muiden." },
  { id: "tarjous", title: "Tarjouspohjan uudistus", ws: "asiakkaat", section: "running", does: "working", workers: { working: 2, idle: 0 }, ago: 1, today: "working", said: "Työskentelee", you: "Uudista tarjouspohja uuden hinnaston mukaan.", agent: "Muokkaan pohjaa. Kaksi workeria tarkistaa samalla vanhoja tarjouksia." },
];

const base = (phase: number): Row[] => [
  PHASES[phase].row,
  ...others,
  { id: "hinnasto", title: "Hinnaston käännös", ws: "studio", section: "running", does: "holding", waits: [{ kind: "workers", n: 1, text: "kaannos" }], workers: { working: 1, idle: 0 }, ago: 8, today: "background", said: "Odottaa workeria kaannos", you: "Käännä hinnasto ruotsiksi.", agent: "Worker kääntää hinnastoa. Tarkistan tuloksen, kun se on valmis." },
  { id: "vienti", title: "Kuvapankin vienti", ws: "kuvat", section: "running", does: "holding", waits: [{ kind: "process", text: "vienti" }], processes: 1, ago: 24, today: "background", said: "Odottaa prosessia vienti", you: "Vie kevään kuvat kuvapankkiin.", agent: "Vienti on käynnissä. Jatkan, kun se päättyy." },
  { id: "syksy", title: "Syyskampanjan budjetti", ws: "studio", section: "running", does: "holding", waits: [{ kind: "person", text: "Eero" }], people: [eero], ago: 40, today: "done", said: "Pyyntösi odottaa Eeroa", you: "Päivitä budjettiin uudet mainospaikat.", agent: "Lähetin pyyntösi Eerolle, joka omistaa keskustelun. Jatkan, kun Eero hyväksyy sen." },
  { id: "toimitus", title: "Toimitusten seuranta", ws: "asiakkaat", section: "running", does: "holding", waits: [{ kind: "wake", text: "" }], wakeAt: at(0, 14, 30), ago: 55, today: "done", said: "Odottaa herätystä", you: "Seuraa toimituksia ja kerro, jos jokin myöhästyy.", agent: "Kaikki ajallaan. Tarkistan tilanteen uudelleen iltapäivällä." },
  { id: "raportti", title: "Viikkoraportti", ws: "studio", section: "quiet", does: "holding", waits: [{ kind: "wake", text: "" }], wakeAt: at(3, 9, 0), ago: 300, today: "done", said: "Odottaa herätystä", you: "Tee raportti joka viikko.", agent: "Raportti on lähetetty. Teen seuraavan sovittuna aikana." },
  { id: "uutiskirje", title: "Uutiskirje", ws: "studio", section: "quiet", does: "done", ago: 60 * 26, today: "done", said: "Valmis", you: "Oikolue uutiskirje.", agent: "Korjasin neljä kirjoitusvirhettä. Kirje on valmis." },
];

const many: Row[] = [
  { ...spring, section: "yours", does: "reply", workers: { working: 2, idle: 1 }, ago: 3, today: "waiting", said: "Worker odottaa sinua · 2 workeria työskentelee", agent: "Kuvien worker odottaa sinua. Tekstit ja linkit ovat vielä kesken." },
  { id: "kuvapankki", title: "Kuvapankin luettelo", ws: "kuvat", section: "yours", does: "read", processes: 1, ago: 50, today: "read", said: "Luettu, odottaa vastaustasi · esikatselu käynnissä", you: "Tee luettelosta esikatselu.", agent: "Esikatselu on auki. Kelpaako järjestys?" },
  others[1],
  { id: "kooste", title: "Julkaisun kokoaminen", ws: "studio", section: "running", does: "holding", waits: [{ kind: "workers", n: 2, text: "2 workeria" }, { kind: "process", text: "testit" }, { kind: "wake", text: "" }], workers: { working: 2, idle: 0 }, processes: 1, wakeAt: at(0, 10, 45), ago: 18, today: "background", said: "Odottaa 2 workeria, prosessia testit ja herätystä", you: "Kokoa julkaisu ja aja testit.", agent: "Kaksi workeria ja testit ovat käynnissä. Tarkistan tilanteen viimeistään kello 10.45." },
  { id: "arkisto", title: "Arkiston siirto", ws: "kuvat", section: "running", does: "holding", waits: [{ kind: "workers", n: 12, text: "12 workeria" }], workers: { working: 12, idle: 0 }, ago: 9, today: "working", said: "Odottaa 12 workeria", you: "Siirrä arkisto uuteen rakenteeseen.", agent: "Kaksitoista workeria siirtää kansioita, yksi kutakin vuotta kohti." },
  { id: "syksy", title: "Syyskampanjan budjetti", ws: "studio", section: "running", does: "holding", waits: [{ kind: "person", text: "Eero" }, { kind: "process", text: "laskenta" }], processes: 1, people: [eero], ago: 40, today: "background", said: "Pyyntösi odottaa Eeroa · odottaa prosessia laskenta", you: "Päivitä budjettiin uudet mainospaikat.", agent: "Pyyntösi on Eerolla. Laskenta on käynnissä." },
];

/** Waits that have gone on for long: the row's age is what tells it today. */
const long = base(1).map((r): Row =>
  r.id === "kevat" ? { ...r, ago: 60 * 5 }
    : r.id === "vienti" ? { ...r, ago: 60 * 26 }
      : r.id === "syksy" ? { ...r, ago: 60 * 24 * 3, people: [{ ...eero, here: false }] }
        : r.id === "toimitus" ? { ...r, wakeAt: at(2, 14, 30), ago: 60 * 24 * 4 }
          : r);

const lost = base(1).map((r): Row => ({ ...r, does: "unknown", today: "unknown", said: `${r.said} · tieto voi olla vanha`, workers: undefined, processes: undefined }));

export const SCENES = [
  { id: "a", label: "Kaikki rinnakkain", hint: "Agentti odottaa workereita, prosessia, toista ihmistä tai herätystä. Vertaa riveihin, joissa se työskentelee itse tai on valmis." },
  { id: "vaiheet", label: "Vaiheittain", hint: "Kevätjulkaisu etenee työstä odotukseen ja sinun vuoroosi." },
  { id: "monta", label: "Monta syytä", hint: "Rivi nimeää yhden kohteen: ihminen ennen workereita, ne ennen prosessia, prosessi ennen herätystä. Sinun vuorosi voittaa ne kaikki." },
  { id: "pitka", label: "Odotus venyy", hint: "Odotus on kestänyt tunteja tai päiviä." },
  { id: "poikki", label: "Yhteys poikki", hint: "Tilaa ei tiedetä, joten merkki ei väitä mitään. Kaikki suunnat näyttävät saman kuin nyt." },
] as const;
export type SceneId = (typeof SCENES)[number]["id"];

export const rowsOf = (scene: SceneId, phase: number): Row[] =>
  scene === "vaiheet" ? base(phase) : scene === "monta" ? many : scene === "pitka" ? long : scene === "poikki" ? lost : base(1);
