// Finnish texts and invented content of the round. No real people or places.
export const NAMES = ["1 Viesti", "2 Skripti", "3 Työkalu"];
export const LINES = [
  "Painallus lähettää viestin. Painikkeessa lukee koko viesti, ja agentti tekee työn.",
  "Painallus ajaa agentin kirjoittaman skriptin heti, ilman agenttia. Habitat näyttää ja rajaa, mitä skripti saa tehdä.",
  "Agentti tekee työtä varten pienen työkalun. Valitset, mitä tarkistetaan, ja painat. Työkalu pysyy kentän yllä.",
];
export const WS = ["kesajuhla", "yhdistys", "retket"];
export const MAIN = "sivu";
export const ROWS: { id: string; title: string; ws: number; min: number }[] = [
  { id: MAIN, title: "Kesäjuhlan sivu", ws: 0, min: 4 },
  { id: "kokous", title: "Kevätkokouksen esitys", ws: 1, min: 130 },
  { id: "kuvat", title: "Nimeä retken kuvat", ws: 2, min: 320 },
];
export const OWNER = "Aino Testaaja";
export const GUEST = "Veera Kokeilija";

export type Moment = "offer" | "run" | "fail" | "tomorrow" | "publish" | "week" | "shared";
export const MOMENTS: [Moment, string][] = [
  ["offer", "Tarjous"], ["run", "Työssä"], ["fail", "Ei onnistu"], ["tomorrow", "Huomenna"],
  ["publish", "Julkaisu"], ["week", "Viikon päästä"], ["shared", "Jaettu"],
];

/** What the host allows the script; it also blocks the rest. */
export type Limits = "read" | "all";
export const LIMITS: Record<Limits, string> = {
  read: "Saa vain lukea tätä työtilaa",
  all: "Saa muuttaa tiedostoja ja käyttää verkkoa",
};
export const LIMITS_HINT: Record<Limits, string> = {
  read: "Habitat estää kaiken muun, myös verkon.",
  all: "Habitat kysyy sinulta ennen jokaista ajoa.",
};

export type Id = "links" | "preview" | "publish" | "seats";
export type Script = { id: Id; label: string; file: string; limits: Limits; stays?: boolean; code: string };
export const SCRIPTS: Record<Id, Script> = {
  links: {
    id: "links", label: "Tarkista linkit", file: "tyokalut/linkit.mjs", limits: "read",
    code: 'import {readFileSync, existsSync} from "node:fs";\nconst sivu = readFileSync("kesajuhla.html", "utf8");\nconst linkit = [...sivu.matchAll(/href="\\/(\\w+)"/g)].map((m) => m[1]);\nconst rikki = linkit.filter((l) => !existsSync(`${l}.html`));\nconsole.log(`${linkit.length} linkkiä, rikki ${rikki.length}`);\nfor (const l of rikki) console.log(`/${l}`);',
  },
  preview: {
    id: "preview", label: "Esikatselu", file: "tyokalut/esikatselu.sh", limits: "read", stays: true,
    code: "npx serve --listen 4173 .",
  },
  publish: {
    id: "publish", label: "Vie sivu julki", file: "tyokalut/vie-sivu.sh", limits: "all",
    code: "set -e\nrsync -a --delete sivu/ julkaisu@yhdistys.example:sivut/kesajuhla/\necho \"Sivu on osoitteessa yhdistys.example/kesajuhla\"",
  },
  seats: {
    id: "seats", label: "Vapaat paikat", file: "tyokalut/paikat.mjs", limits: "read",
    code: 'import {readFileSync} from "node:fs";\nconst rivit = readFileSync("ilmoittautuneet.csv", "utf8").trim().split("\\n");\nconsole.log(`Vapaana ${80 - (rivit.length - 1)} paikkaa`);',
  },
};
/** The publishing tool's first step: it only looks. */
export const LIST_SCRIPT: Script = { id: "publish", label: "Näytä muutokset", file: "tyokalut/muutokset.sh", limits: "read", code: "diff -rq .julkaistu/ sivu/" };

export type Tool = { id: string; title: string };
export const TOOLS: Tool[] = [
  { id: "page", title: "Kesäjuhlan sivu" },
  { id: "publish", title: "Julkaisu" },
  { id: "seats", title: "Paikkalaskuri" },
];

/** A message a button sends (direction 1). The button is the message. */
export type Say = { text: string; field?: boolean };
export type Item = {
  id: string;
  who: "me" | "agent" | "guest" | "live" | "line";
  text: string;
  time: string;
  say?: Say[];
  scripts?: Id[];
  tools?: string[];
};

const ASK = "Tarkista kesäjuhlan sivun linkit. Korjaan tekstin itse.";
const FOUND = "Kaksi linkkiä ei toimi: `/kartta` ja `/ilmoittaudu`.";
export const SAY_LINKS: Say = { text: "Tarkista kesäjuhlan sivun linkit uudelleen." };
export const SAY_PUBLISH: Say = { text: "Vie kesäjuhlan sivu osoitteeseen yhdistys.example. Näytä ensin, mikä muuttuu.", field: true };
const SAY_SEATS: Say = { text: "Montako paikkaa kesäjuhlassa on vapaana?" };

/** The offer's reason, in the agent's words, by direction. */
const OFFER = [
  `${FOUND}\n\nKun olet korjannut ne, voit pyytää saman tarkistuksen tästä.`,
  `${FOUND}\n\nTein tarkistuksesta painikkeen, niin voit ajaa sen jokaisen muutoksen jälkeen.`,
  `${FOUND}\n\nTein sivun muokkaamista varten työkalun. Siinä on tarkistus ja esikatselu.`,
];
const READY = [
  "Sivu on valmis julkaistavaksi. Kaikki 14 linkkiä toimivat.",
  "Sivu on valmis julkaistavaksi. Viet sen julki tästä myös silloin, kun muutat sivua myöhemmin.",
  "Sivu on valmis julkaistavaksi. Työkalu näyttää ensin, mitkä tiedostot muuttuvat.",
];

const offers = (dir: number, id: "links" | "publish"): Partial<Item> =>
  dir === 0 ? { say: [id === "links" ? SAY_LINKS : SAY_PUBLISH] } : dir === 1 ? { scripts: [id] } : { tools: [id === "links" ? "page" : "publish"] };

export function story(dir: number, moment: Moment): Item[] {
  const day = moment === "tomorrow" ? "eilen 14.05" : "14.05";
  const first: Item[] = [
    { id: "u1", who: "me", text: ASK, time: moment === "tomorrow" ? "eilen 14.02" : "14.02" },
    { id: "a1", who: "agent", text: OFFER[dir], time: day, ...offers(dir, "links") },
  ];
  if (moment === "run" && dir === 0)
    return [first[0], { ...first[1], say: undefined }, { id: "u2", who: "me", text: SAY_LINKS.text, time: "14.20" }, { id: "l", who: "live", text: "", time: "" }];
  if (moment === "fail" && dir === 0)
    return [first[0], { ...first[1], say: undefined }, { id: "u2", who: "me", text: SAY_LINKS.text, time: "14.20" },
      { id: "a2", who: "agent", time: "14.21", text: "Tarkistus kaatui, koska `kesajuhla.html` on nyt kansiossa `sivu`. Korjasin polun ja tarkistin uudelleen.\n\nYksi linkki ei toimi: `/kartta`.", say: [SAY_LINKS] }];
  if (moment === "publish")
    return [{ id: "u3", who: "me", text: "Linkit on korjattu. Onko sivu valmis?", time: "16.30" }, { id: "a3", who: "agent", text: READY[dir], time: "16.31", ...offers(dir, "publish") }];
  if (moment === "week") {
    const seats: Partial<Item> = dir === 0 ? { say: [SAY_SEATS, SAY_LINKS] } : {};
    return [
      { id: "u4", who: "me", text: "Montako on ilmoittautunut?", time: "ma 9.10" },
      { id: "a4", who: "agent", text: "Ilmoittautuneita on 61, joten vapaana on 19 paikkaa.", time: "ma 9.11" },
      { id: "u5", who: "me", text: "Lisää ohjelmaan lasten kilpailu klo 13.", time: "ti 18.40" },
      { id: "a5", who: "agent", text: "Lasten kilpailu on ohjelmassa klo 13. Sivua ei ole vielä viety julki.", time: "ti 18.42", ...seats },
    ];
  }
  return first;
}
export const TIMES: Record<Moment, string> = { offer: "14.20", run: "14.20", fail: "14.20", tomorrow: "9.15", publish: "16.33", week: "18.45", shared: "14.20" };
