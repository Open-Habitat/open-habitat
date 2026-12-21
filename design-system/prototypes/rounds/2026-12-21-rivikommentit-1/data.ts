import { lineDiff } from "../../../../web/src/app/turnChanges";

// Example Studio's web shop, invented for this round. Every line number, stale
// mark and moved line below is computed from these texts, not written by hand.

export type File = { path: string; before: string; after: string };
export type Turn = { id: string; time: string; files: File[] };
export type Side = "new" | "old";
export type Comment = {
  id: number;
  turn: string;
  path: string;
  side: Side;
  line: number;
  code: string;
  text: string;
};
/** A comment as it went: where its line was at that moment. */
export type SentPlace = Comment & { was: Now };
export type Sent = { id: number; intro: string; places: SentPlace[] };

const TOIMITUS = "src/kori/toimitus.ts";
const KORI = "src/kori/Kori.tsx";
const TEKSTIT = "tekstit/fi.json";

const toimitus0 = `export const TOIMITUSMAKSU = 590;
export const ULKOMAAN_MAKSU = 1290;

export function toimituskulut(summa: number, maa: string) {
  if (maa !== "FI") {
    return ULKOMAAN_MAKSU;
  }
  return TOIMITUSMAKSU;
}
`;
const toimitus1 = `export const TOIMITUSMAKSU = 590;
export const ULKOMAAN_MAKSU = 1290;
export const ILMAISEN_RAJA = 50;

export function toimituskulut(summa: number, maa: string) {
  if (maa !== "FI") {
    return ULKOMAAN_MAKSU;
  }
  if (summa > ILMAISEN_RAJA) {
    return 0;
  }
  return TOIMITUSMAKSU;
}
`;
const toimitus2 = toimitus1.replace(
  "export const ILMAISEN_RAJA = 50;",
  "// Raja koskee vain kotimaan tilauksia.\nexport const ILMAISEN_RAJA = 60;",
);
const kori0 = `export function Kori({ rivit, maa }: KoriProps) {
  const summa = laskeSumma(rivit);
  const kulut = toimituskulut(summa, maa);
  return (
    <aside className="kori">
      <Rivit rivit={rivit} />
      <p>Toimitus {hinta(kulut)}</p>
      <p>Yhteensä {hinta(summa + kulut)}</p>
    </aside>
  );
}
`;
const kori1 = kori0.replace(
  "      <p>Toimitus {hinta(kulut)}</p>\n",
  `      <p>{kulut ? \`Toimitus \${hinta(kulut)}\` : t("ilmainen")}</p>
      {kulut ? <p className="vihje">Vielä {ILMAISEN_RAJA - summa} €</p> : null}
`,
);
const kori2 = kori1.replace(/ {6}\{kulut \? <p className="vihje">.*\n/, "");
const tekstit0 = `{
  "kori": "Ostoskori",
  "toimitus": "Toimitus",
  "yhteensa": "Yhteensä"
}
`;
const tekstit1 = tekstit0.replace(
  '  "yhteensa"',
  '  "ilmainen": "Toimitus on tällä kertaa ilmainen",\n  "yhteensa"',
);

export const turn1: Turn = {
  id: "t1",
  time: "14.06",
  files: [
    { path: TOIMITUS, before: toimitus0, after: toimitus1 },
    { path: KORI, before: kori0, after: kori1 },
    { path: TEKSTIT, before: tekstit0, after: tekstit1 },
  ],
};
/** The agent's next turn, run while the comments wait unsent. */
export const turn2: Turn = {
  id: "t2",
  time: "14.13",
  files: [
    { path: TOIMITUS, before: toimitus1, after: toimitus2 },
    { path: KORI, before: kori1, after: kori2 },
  ],
};
/** The agent's answer to the comments. */
export function turn3(mid: boolean): Turn {
  const was = mid ? toimitus2 : toimitus1;
  const files = [
    {
      path: TOIMITUS,
      before: was,
      after: was
        .replace("RAJA = 50;", "RAJA = 5000;")
        .replace("RAJA = 60;", "RAJA = 6000;")
        .replace("summa > ILMAISEN", "summa >= ILMAISEN"),
    },
  ];
  if (!mid)
    files.push({
      path: KORI,
      before: kori1,
      after: kori1.replace(
        "Vielä {ILMAISEN_RAJA - summa} €",
        "Vielä {hinta(ILMAISEN_RAJA - summa)}",
      ),
    });
  return { id: "t3", time: "14.21", files };
}

// ---------- Lines ----------

export type Row =
  | { kind: "gap"; key: string }
  | { kind: " " | "+" | "-"; key: string; line: number; side: Side; text: string };

const memo = new Map<string, Row[]>();
/** The change as rows with the file's own line numbers, three lines around
 * each change, as the production diff cuts it. */
export function rowsOf(f: File): Row[] {
  const id = `${f.before}\0${f.after}`;
  const hit = memo.get(id);
  if (hit) return hit;
  const ops = lineDiff(f.before, f.after);
  const keep = ops.map((_, i) =>
    ops.some(([op], j) => op !== " " && Math.abs(i - j) <= 3),
  );
  let o = 0;
  let n = 0;
  let gap = false;
  const rows: Row[] = [];
  ops.forEach(([kind, text], i) => {
    if (kind !== "+") o++;
    if (kind !== "-") n++;
    if (!keep[i]) {
      gap = true;
      return;
    }
    if (gap) rows.push({ kind: "gap", key: `g${i}` });
    gap = false;
    const side: Side = kind === "-" ? "old" : "new";
    const line = side === "old" ? o : n;
    rows.push({ kind, key: `${side}${line}`, line, side, text });
  });
  if (gap) rows.push({ kind: "gap", key: "end" });
  memo.set(id, rows);
  return rows;
}
export const counts = (f: File) => {
  const ops = lineDiff(f.before, f.after);
  return {
    add: ops.filter((o) => o[0] === "+").length,
    del: ops.filter((o) => o[0] === "-").length,
  };
};

// ---------- Where a line is now ----------

export type Now =
  | { state: "same" | "moved" | "changed"; line: number; code: string }
  | { state: "gone" };

const words = (s: string) => new Set(s.match(/[\p{L}\p{N}_]+/gu) ?? []);
function alike(a: string, b: string) {
  const x = words(a);
  const y = words(b);
  const both = [...x].filter((w) => y.has(w)).length;
  return both / Math.max(1, x.size, y.size);
}
/** Follows one line of `from` into `to`: unchanged lines keep their comment
 * at the new number, a rewritten line is its likeliest replacement. */
export function follow(from: string, line: number, to: string): Now {
  const ops = lineDiff(from, to);
  let o = 0;
  let n = 0;
  for (let i = 0; i < ops.length; i++) {
    if (ops[i][0] === " ") {
      o++;
      n++;
      if (o === line)
        return { state: n === line ? "same" : "moved", line: n, code: ops[i][1] };
      continue;
    }
    let removed: string | undefined;
    const added: { line: number; code: string }[] = [];
    for (; i < ops.length && ops[i][0] !== " "; i++) {
      if (ops[i][0] === "-") {
        if (++o === line) removed = ops[i][1];
      } else added.push({ line: ++n, code: ops[i][1] });
    }
    i--;
    if (removed === undefined) continue;
    const was = removed;
    const best = added.sort((a, b) => alike(was, b.code) - alike(was, a.code))[0];
    return best && alike(was, best.code) >= 0.5
      ? { state: "changed", ...best }
      : { state: "gone" };
  }
  return { state: "gone" };
}

// ---------- The comments of the lab's scenes ----------

function on(id: number, path: string, needle: string, text: string, turn = turn1): Comment {
  const f = turn.files.find((x) => x.path === path);
  const row = f && rowsOf(f).find((r) => r.kind === "+" && r.text.includes(needle));
  if (!row || row.kind === "gap") throw new Error(`No line for ${needle}`);
  return { id, turn: turn.id, path, side: row.side, line: row.line, code: row.text, text };
}
export const sample: Comment[] = [
  on(1, TOIMITUS, "ILMAISEN_RAJA = 50", "Summat ovat sentteinä, joten tämän pitää olla 5000."),
  on(2, TOIMITUS, "summa > ILMAISEN", "Tasan 50 euron tilaus on myös ilmainen."),
  on(3, KORI, "vihje", "Näytä hinta samalla hinta()-funktiolla kuin muutkin."),
  on(4, TEKSTIT, "ilmainen", "Lyhyemmin: Ilmainen toimitus."),
];

// ---------- What the agent receives ----------

export const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);
export const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

export function agentText(s: Pick<Sent, "intro" | "places">): string {
  return [
    s.intro.trim(),
    "Kommentoidut rivit:",
    ...s.places.map((p, i) => {
      const where = `${p.path}:${p.line}${p.side === "old" ? " (muutoksessa poistettu rivi)" : ""}`;
      const now =
        p.was.state === "changed"
          ? `\n   Rivi on muuttunut kommentin jälkeen. Nyt rivi ${p.was.line}:\n   > ${p.was.code.trim()}`
          : p.was.state === "gone"
            ? "\n   Riviä ei enää ole tiedostossa."
            : p.was.state === "moved"
              ? `\n   Nyt rivi ${p.was.line}.`
              : "";
      return `${i + 1}. ${where}\n   > ${p.code.trim()}${now}${p.text ? `\n   ${p.text}` : ""}`;
    }),
  ]
    .filter(Boolean)
    .join("\n\n");
}
