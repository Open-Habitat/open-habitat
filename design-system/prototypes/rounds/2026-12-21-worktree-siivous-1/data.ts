// Synthetic: Example Studio. Dates are words, so the story reads the same
// whenever the page is opened.
export type Item = { id: string; ws: string; branch: string; mb: number };
export type Stay = Item & { icon: "file" | "branch" | "pencil" | "bots" | "terminal" | "editor" | "archive"; why: string; then: string };

export const STEPS = [
  { day: "Pois päältä", label: "Lähtötilanne" },
  { day: "ma 21.12.", label: "Otat käyttöön" },
  { day: "su 27.12.", label: "Päivää ennen" },
  { day: "ma 28.12.", label: "Viikko täynnä" },
  { day: "ke 20.1.", label: "30 päivää" },
] as const;

/** Merged, published, unused and without a single ignored file. */
export const READY: Item[] = [
  { id: "alennuskoodit", ws: "example-studio-web", branch: "feature/alennuskoodit", mb: 96 },
  { id: "kuittien-tulostus", ws: "tilausportaali", branch: "feature/kuittien-tulostus", mb: 148 },
  { id: "vanha-raportti", ws: "varasto-api", branch: "fix/vanha-raportti", mb: 212 },
  { id: "kielivalikko", ws: "example-studio-web", branch: "feature/kielivalikko", mb: 88 },
];

export const STAY: Stay[] = [
  { id: "hintalaskuri", ws: "tilausportaali", branch: "feature/hintalaskuri", mb: 1900, icon: "pencil", why: "Tallentamatonta työtä: 3 muutettua tiedostoa ja 1 uusi.", then: "Pyydä agenttia tallentamaan tai hylkäämään muutokset." },
  { id: "saldo-tarkistus", ws: "varasto-api", branch: "wt/saldo-tarkistus", mb: 1100, icon: "bots", why: "Worker odottaa päätöstäsi. Taskfleet omistaa worktreen.", then: "Vastaa workerille keskustelussa." },
  { id: "maksutavat", ws: "tilausportaali", branch: "feature/maksutavat", mb: 104, icon: "terminal", why: "Pääte on auki taustalla.", then: "Viikko alkaa, kun pääte on suljettu." },
  { id: "tuotekuvat", ws: "example-studio-web", branch: "feature/tuotekuvat", mb: 640, icon: "editor", why: "Tiedosto kuvat.ts on auki editorissa.", then: "Viikko alkaa, kun tiedosto on suljettu." },
  { id: "toimitusajat", ws: "varasto-api", branch: "feature/toimitusajat", mb: 120, icon: "branch", why: "Yhdistetty vain tällä palvelimella. Päähaaraa ei ole vielä julkaistu.", then: "Viikko alkaa, kun main on julkaistu." },
  { id: "tuotehaku", ws: "example-studio-web", branch: "feature/tuotehaku", mb: 2600, icon: "file", why: "Tiedostoja, joita Git ei seuraa: node_modules ja .env.local.", then: "Sääntö ei arvaa, onko niissä jotain ainoaa. Poista itse, jos ne saavat hävitä." },
  { id: "varmuuskopiot", ws: "varasto-api", branch: "wt/varmuuskopiot", mb: 940, icon: "archive", why: "Päättyneen workerin worktree.", then: "Taskfleet siivoaa omansa. Habitat ei koske niihin." },
];
export const size = (mb: number) => (mb >= 1000 ? `${(mb / 1000).toFixed(1).replace(".", ",")} Gt` : `${mb} Mt`);
export const sum = (list: Item[]) => size(list.reduce((n, i) => n + i.mb, 0));
