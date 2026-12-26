// Finnish texts and invented content of the round. No real people or places.
export const NAMES = ["1 Jää", "2 Herättää", "3 Odottaa"];
export const LINES = [
  "Painallus ajaa komennon, ja tulos jää keskusteluun. Agentti lukee sen vasta, kun kirjoitat sille.",
  "Painallus ajaa komennon. Agentti sanoi etukäteen, mitä se haluaa kuulla: viasta se saa tiedon heti ja alkaa korjata.",
  "Agentti pysähtyy kesken työn ja odottaa painallusta. Tulos menee samaan työhön, ja agentti jatkaa siitä.",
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

export type Moment = "evening" | "publish" | "work" | "stopped" | "morning" | "shared";
export const MOMENTS: [Moment, string][] = [
  ["evening", "Ilta"], ["publish", "Julkaisu"], ["work", "Kesken työn"],
  ["stopped", "Pysäytetty"], ["morning", "Aamu"], ["shared", "Jaettu"],
];
/** What is going on, said above the product so that nobody needs the notes. */
export const SCENE: Record<Moment, string> = {
  evening: "Kirjoitat sivua itse ja tarkistat linkit jokaisen muutoksen jälkeen. Seuraava tarkistus löytää vian.",
  publish: "Sivu on valmis. Viet sen julki, kun itse haluat.",
  work: "Agentti tekee pitkää työtä. Sinä muokkaat samaa sivua sen vieressä.",
  stopped: "Pysäytit agentin illalla ja palaat nyt samaan keskusteluun.",
  morning: "Palaat aamulla. Siirsit sivun kansioon sivu/, joten eilinen skripti ei löydä sitä.",
  shared: `Tätä näkee ${GUEST}, jonka ${OWNER} on kutsunut keskusteluun.`,
};
export const START: Record<Moment, number> = { evening: 20 * 60 + 30, publish: 21 * 60 + 40, work: 21 * 60 + 5, stopped: 22 * 60 + 10, morning: 8 * 60 + 5, shared: 20 * 60 + 40 };

export type Outcome = "ok" | "bug" | "crash" | "long";
export const OUTCOMES: [Outcome, string][] = [["ok", "Kunnossa"], ["bug", "Vika löytyy"], ["crash", "Skripti kaatuu"], ["long", "Pitkä tuloste"]];

export type Sid = "check" | "publish";
/** When the agent is told: with the next message, on failure, or always. */
export type Rule = "next" | "failure" | "always" | "wait";
export const SCRIPTS: Record<Sid, { label: string; cmd: string }> = {
  check: { label: "Tarkista linkit", cmd: "./tarkista-linkit.sh" },
  publish: { label: "Vie sivu julki", cmd: "rsync -a --delete sivu/ julkaisu@yhdistys.example:kesajuhla/" },
};
export const ruleOf = (dir: number, sid: Sid): Rule => (dir === 0 ? "next" : dir === 2 ? "wait" : sid === "check" ? "failure" : "always");
/** Said by Habitat from the rule, never by the agent. */
export const RULES: Record<Rule, string> = {
  next: "Tulos jää keskusteluun. Agentti lukee sen, kun kirjoitat sille.",
  failure: "Jos komento epäonnistuu, agentti saa tuloksen heti ja aloittaa vuoron. Muuten sille ei kerrota.",
  always: "Agentti saa tuloksen heti ja aloittaa vuoron.",
  wait: "Painallus ajaa komennon ja antaa tuloksen agentille. Se jatkaa työtään heti.",
};

const long = [
  ...Array.from({ length: 309 }, (_, i) => `ok     /arkisto/${2016 + (i % 10)}/kuva-${String(i + 1).padStart(3, "0")}`),
  "rikki  /arkisto/2019/ohjelma", "rikki  /kartta", "312 linkkiä, 2 rikki",
].join("\n");
export function outcome(sid: Sid | undefined, o: Outcome): { exit: number; out: string } {
  if (!sid) return { exit: 0, out: "" };
  if (sid === "publish")
    return o === "bug" || o === "crash"
      ? { exit: 255, out: "ssh: connect to host yhdistys.example port 22: Connection timed out\nrsync: connection unexpectedly closed" }
      : { exit: 0, out: "" };
  if (o === "ok") return { exit: 0, out: "14 linkkiä, kaikki toimivat" };
  if (o === "bug") return { exit: 1, out: "rikki  /kartta  (kesajuhla.html, rivi 42)\n14 linkkiä, 1 rikki" };
  if (o === "crash") return { exit: 2, out: "grep: kesajuhla.html: No such file or directory" };
  return { exit: 1, out: long };
}

export const SAMPLE = "Korjaa löytyneet viat.";

/** The two questions people ask of each direction, answered beside the picture. */
export const FACTS: [string, string][][] = [
  [
    ["Jos et paina koskaan", "Agentti ei odota eikä tiedä siitä."],
    ["Jos painat viisi kertaa", "Agentti lukee kaikki viisi tulosta, kun kirjoitat sille. Jokainen vie tilaa sen muistista."],
    ["Jos skripti muuttuu", "Komento ajaa sen, mitä tiedostossa silloin on."],
  ],
  [
    ["Jos et paina koskaan", "Agentti ei odota eikä tiedä siitä."],
    ["Jos painat viisi kertaa", "Onnistuneista ei kerrota. Jos agentti on jo työssä, se saa vioista vain viimeisimmän."],
    ["Jos skripti muuttuu", "Komento ajaa sen, mitä tiedostossa silloin on. Jos se kaatuu, agentti saa senkin tietää."],
  ],
  [
    ["Jos et paina koskaan", "Agentti odottaa, eikä muu työ etene. Odotus ei kuluta kiintiötä."],
    ["Jos painat viisi kertaa", "Yksi painallus vastaa yhteen odotukseen. Viisi tarkistusta on viisi jatkoa."],
    ["Jos skripti muuttuu", "Komento ajaa sen, mitä tiedostossa silloin on. Agentti näkee tuloksen joka tapauksessa."],
  ],
];
