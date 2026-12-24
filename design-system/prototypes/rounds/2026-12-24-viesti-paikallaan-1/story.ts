// The invented conversation and the three answers, as functions of the time
// since the send. The timings are those of the synthetic lab's quick turns
// (work row 0.3 s after the send) stretched to 1, 6 and 40 seconds.
import type { WorkPreview } from "../../../../web/src/app/liveWork";

export type Length = "quick" | "medium" | "long";
export type Talk = "short" | "tall";
export const LENGTHS: { id: Length; label: string }[] = [
  { id: "quick", label: "Pika 1 s" },
  { id: "medium", label: "Keski 6 s" },
  { id: "long", label: "Pitkä 40 s" },
];

const QUICK = "Kyllä. Lautta lähtee lauantaina kello 9.40.";
const MEDIUM =
  "Yöpaikkoja on kolme, ja kaikki mahtuvat niihin:\n\n- **Kivilahti**, 14 paikkaa, sauna lämpiää kuudelta\n- **Mäntyranta**, 8 paikkaa, oma keittiö\n- **Vanha koulu**, 20 paikkaa, patjat valmiina\n\nKivilahti on lähimpänä lauttarantaa, joten varaisin sen ensimmäiseksi yöksi.";
const PLAN = "Luen ensin reitin ja varaukset, sitten kirjoitan ohjelman.";
const FOUND = "Reitti on 62 kilometriä. Toinen päivä on liian pitkä, joten jaan sen Vanhan koulun kohdalta.";
const LONG =
  "Ohjelma on valmis tiedostossa `ohjelma.md`.\n\n**Perjantai**\n\n- 16.00 kokoontuminen torilla, pyörien tarkistus\n- 17.15 lähtö, 18 km Kivilahteen\n- 20.00 iltapala ja sauna\n\n**Lauantai**\n\n- 9.40 lautta, liput on varattu 14 hengelle\n- 12.30 lounas Mäntyrannassa\n- 16.00 perillä Vanhalla koululla, 26 km\n\n**Sunnuntai**\n\n- 10.00 lähtö, 18 km takaisin torille\n- 13.00 keitto ja retken lopetus\n\nKaksi asiaa jäi auki: Mäntyrannan lounas pitää vahvistaa torstaihin mennessä, ja kahdelta osallistujalta puuttuu tieto ruokavaliosta.";

export const ASK: Record<Length, string> = {
  quick: "Ehdimmekö lauantain aamulautalle?",
  medium: "Mihin kaikki mahtuvat yöksi?",
  long: "Tee retkelle valmis ohjelma varausten pohjalta.",
};

type Past = { q: string; a: string };
const PAST: Past[] = [
  { q: "Montako ilmoittautui syysretkelle?", a: "Ilmoittautuneita on 14. Kaksi heistä tulee mukaan vasta lauantaina." },
  { q: "Kuka vastaa huoltoautosta?", a: "Huoltoautoa ajaa Ilmari. Autoon mahtuu neljä pyörää ja kaikkien laukut, ja hän tuo mukaan pumpun, varasisäkumit ja ketjutyökalun." },
  { q: "Tarkista vielä sääennuste.", a: "Perjantai on pilvinen ja tuulinen. Lauantaina sataa aamulla, mutta iltapäivä on poutainen. Sunnuntaina paistaa.\n\nLauantaina kannattaa varata sadevaatteet päälle jo lautalla." },
  { q: "Paljonko retki maksaa hengeltä?", a: "Osallistumismaksu on 45 euroa. Se kattaa yöpymiset, lautan ja kaksi iltapalaa." },
  { q: "Onko reitillä sorateitä?", a: "On, noin yhdeksän kilometriä lauttarannan jälkeen. Muuten reitti kulkee päällystettyä pyörätietä." },
  { q: "Lisää pakkauslistaan otsalamppu.", a: "Lisäsin otsalampun ja varaparistot pakkauslistaan." },
];
export const past = (talk: Talk): Past[] => (talk === "short" ? PAST.slice(0, 1) : [...PAST.slice(1), PAST[0], ...PAST.slice(1, 4)]);

export type Tool = { id: string; name: string; target: string; at: number; end: number; out: string };
type Text = { id: string; text: string; at: number; end: number; readable?: boolean };
type Script = { think: number; tools: Tool[]; texts: Text[]; end: number };
const SCRIPTS: Record<Length, Script> = {
  quick: { think: 500, tools: [], texts: [{ id: "a", text: QUICK, at: 750, end: 900 }], end: 1150 },
  medium: {
    think: 900,
    tools: [{ id: "t1", name: "read", target: "varaukset.md", at: 1800, end: 2600, out: "Kivilahti 14, Mäntyranta 8, Vanha koulu 20" }],
    texts: [{ id: "a", text: MEDIUM, at: 4300, end: 5900 }],
    end: 6000,
  },
  long: {
    think: 900,
    tools: [
      { id: "t1", name: "read", target: "reitti.gpx", at: 5000, end: 6500, out: "3 päivää, 62 km" },
      { id: "t2", name: "read", target: "varaukset.md", at: 7500, end: 9000, out: "Kivilahti 14, Mäntyranta 8, Vanha koulu 20" },
      { id: "t3", name: "bash", target: "python laske_matkat.py reitti.gpx", at: 10000, end: 14500, out: "pe 18 km\nla 35 km\nsu 9 km" },
      { id: "t4", name: "bash", target: "python laske_matkat.py --jaa vanha-koulu", at: 18000, end: 22500, out: "pe 18 km\nla 26 km\nsu 18 km" },
      { id: "t5", name: "write", target: "ohjelma.md", at: 24500, end: 26500, out: "38 riviä" },
    ],
    texts: [
      { id: "i1", text: PLAN, at: 3000, end: 3600 },
      { id: "i2", text: FOUND, at: 16000, end: 16900 },
      { id: "a", text: LONG, at: 31000, end: 39800 },
    ],
    end: 40000,
  },
};
export const endOf = (l: Length) => SCRIPTS[l].end;
export const ACK = 300;

export type Piece =
  | { kind: "thinking"; id: string; at: number }
  | { kind: "tool"; id: string; at: number; tool: Tool; running: boolean }
  | { kind: "text"; id: string; at: number; text: string };

/** What the turn has at `t` milliseconds after the send. */
export function turnAt(l: Length, t: number, stopped?: number) {
  const s = SCRIPTS[l];
  const now = Math.min(t, stopped ?? s.end);
  const pieces: Piece[] = [];
  if (now >= s.think) pieces.push({ kind: "thinking", id: "think", at: s.think });
  for (const x of [...s.tools, ...s.texts].filter((p) => p.at <= now).sort((a, b) => a.at - b.at)) {
    if ("name" in x) pieces.push({ kind: "tool", id: x.id, at: x.end, tool: x, running: now < x.end });
    else {
      // Whole words, as a provider's stream brings them.
      const words = x.text.split(/(?<=\s)/);
      const n = Math.ceil(words.length * Math.min(1, (now - x.at + 60) / (x.end - x.at)));
      pieces.push({ kind: "text", id: x.id, at: x.end, text: words.slice(0, n).join("") });
    }
  }
  const working = now < s.end && stopped === undefined;
  const tail = pieces.at(-1);
  const replying = tail?.kind === "text" && now < s.texts.find((x) => x.id === tail.id)!.end;
  const tool = tail?.kind === "tool" && tail.running ? tail.tool : undefined;
  const preview: WorkPreview | undefined = tool
    ? { kind: "command", name: tool.name, command: tool.target }
    : tail?.kind === "thinking" || tail?.kind === "tool"
      ? { kind: "thinking", sentence: l === "long" ? "Vertaan päivien pituuksia ja varauksia." : undefined }
      : undefined;
  return { pieces, working, replying, preview, seconds: Math.floor(now / 1000) };
}

export const DIRECTIONS = ["Odottaa", "Varattu", "Kasvaa alas", "Kentässä"];
/** -1 is the present behaviour: shown for comparison, not a direction. */
export const DECIDES: Record<number, string> = {
  [-1]: "Vertailuksi, ei suunta. Työrivin paikka on jo varattu lähetyksessä, joten viestiä nostaa vastaus ja laskee kentän yltä poistuva ”Sillä aikaa” -rivi.",
  0: "Aika antaa periksi. Työrivi ja ”Sillä aikaa” -rivi tulevat vasta, kun vastaus on kestänyt 3 sekuntia.",
  1: "Tyhjä tila antaa periksi. Viestin alle varataan paikka työriville ja lyhyelle vastaukselle, eikä viesti laske takaisin.",
  2: "Vanha keskustelu antaa periksi. Viesti asettuu näkymän yläosaan ja kaikki uusi kasvaa sen alle. Sivu vaihtuu vasta, kun tila loppuu.",
  3: "Tarjous antaa periksi. ”Sillä aikaa” -rivi on tyhjän viestikentän sisällä, joten kentän korkeus ei muutu.",
};
