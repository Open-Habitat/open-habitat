import { item, type Dir, type Id, type Item, NEW, OLD, type Op, REPLY, type Story, type W } from "./text";

// Two facts that production keeps as one. `read` is the person's: what they
// have read, wherever they read it (their daemon would keep it). A window's
// `anchor` is the window's own: where it stands in the conversation.

export type Anchor = { k: "end" } | { k: "new" } | { k: "row"; id: string; off: number };
/** end: stood at the end. front: stood where this window's reading ended,
 * with nothing read below. back: had scrolled back into what was read. */
export type Mode = "end" | "front" | "back";
export type Fold = { ids: string[]; open: boolean };
export type Win = {
  name: W; open: boolean; online: boolean;
  anchor: Anchor; mode: Mode;
  /** Read in this window. */
  here: Set<string>;
  /** Read here while offline, not yet told to the person's daemon. */
  pending: Set<string>;
  /** What this window knows; behind the host's while offline. */
  items: Item[]; read: Set<string>; grown: Set<string>;
  /** The return's new messages, as the divider counts them. */
  batch: string[];
  folds: Fold[];
  back?: Anchor;
  /** Put back as unread here: not read again before the window is left. */
  held: Set<string>;
  /** Entirely below the view: safe to fold while the window is in use. */
  below: Set<string>;
  /** Bumped when the window must take its anchor again. */
  place: number; glide: boolean;
};

const win = (name: W): Win => ({ name, open: true, online: true, anchor: { k: "end" }, mode: "end", here: new Set(), pending: new Set(), items: [], read: new Set(), grown: new Set(), batch: [], folds: [], held: new Set(), below: new Set(), place: 0, glide: false });

export class Sim {
  items: Item[] = [];
  read = new Set<string>();
  grown = new Set<string>();
  wins: Record<W, Win> = { A: win("A"), B: win("B") };
  /** The window touched last. At most one is in use, as the person has one
   * pair of hands; the attention sound picks its tab the same way. */
  active: W | null = null;
  touchedAt = 0;
  step = 0;
  live = false;
  private timers: number[] = [];
  constructor(readonly dir: Dir, readonly story: Story, step: number, private redraw: () => void) {
    const s = story.start;
    this.items = s.items.map(item);
    this.read = new Set(s.read);
    for (const name of ["A", "B"] as const) {
      const w = this.wins[name];
      const from = s[name] as Story["start"]["A"];
      w.here = new Set(from.here);
      w.open = from.open !== false;
      w.mode = from.mode ?? "end";
      w.anchor = typeof from.at === "string" ? { k: from.at } : { k: "row", id: from.at.row, off: from.at.off };
      this.learn(w);
      w.batch = this.fresh(w);
      if (from.online === false) {
        w.online = false;
        for (const id of w.here) if (!this.read.has(id)) { w.pending.add(id); w.read.add(id); }
        w.batch = [];
      }
    }
    for (let i = 0; i <= step; i++) this.run(story.steps[i].ops);
    this.step = step;
    this.live = true;
  }
  dispose() { for (const t of this.timers) clearTimeout(t); this.redraw = () => {}; }

  /* ---------- What a window can say ---------- */
  index(w: Win, id: string) { return w.items.findIndex((i) => i.id === id); }
  unread(w: Win) { return w.items.filter((i) => !w.read.has(i.id)).map((i) => i.id); }
  /** Unread after the furthest reading, wherever it happened. */
  fresh(w: Win) {
    let last = -1;
    w.items.forEach((i, n) => { if (w.read.has(i.id)) last = n; });
    return w.items.slice(last + 1).map((i) => i.id);
  }
  /** Unread above the furthest reading: skipped, not new. */
  skipped(w: Win) { const f = new Set([...this.fresh(w), ...w.batch]); return this.unread(w).filter((id) => !f.has(id)); }
  /** Read elsewhere after this window's own last reading. */
  stretch(w: Win) {
    let front = -1;
    w.items.forEach((i, n) => { if (w.here.has(i.id)) front = n; });
    return front < 0 ? [] : w.items.slice(front + 1).filter((i) => w.read.has(i.id)).map((i) => i.id);
  }

  /* ---------- What happens ---------- */
  private learn(w: Win) {
    w.items = [...this.items];
    w.read = new Set(this.read);
    w.grown = new Set(this.grown);
  }
  /** The person's daemon told an open window something new. */
  private hear(w: Win) {
    if (!w.online || !w.open) return;
    const known = new Set(w.items.filter((i) => !w.read.has(i.id)).map((i) => i.id));
    this.learn(w);
    // New, or read before and unread again: grown since, or put back.
    const arrived = w.items.filter((i) => !known.has(i.id) && !w.read.has(i.id)).map((i) => i.id);
    if (this.active === w.name) {
      // Under the person's eyes nothing moves, except that a window at the
      // end keeps following, no further than the first new message's start.
      if (arrived.length) {
        w.batch = [...w.batch.filter((id) => w.items.some((i) => i.id === id)), ...arrived];
        if (w.mode === "end") { w.batch = arrived; w.anchor = { k: "new" }; this.take(w); }
      }
      if (this.dir === 2) this.fold(w, true);
      return;
    }
    const batch = this.fresh(w);
    // Read to the end here and nothing new: the divider stays until then.
    w.batch = batch;
    if (w.mode === "front" && this.dir === 0 && this.stretch(w).length) {
      w.back = w.anchor;
      w.mode = "end";
    }
    if (this.dir === 2) this.fold(w, false);
    if (w.mode === "end") w.anchor = { k: batch.length ? "new" : "end" };
    this.take(w);
  }
  private take(w: Win) { w.place++; w.glide = this.live; }
  /** Folds only grow during a visit: a fold that opened by itself would move
   * the text. The conversation's last message always stays in view. */
  private fold(w: Win, inUse: boolean) {
    const last = w.items.at(-1)?.id;
    const can = new Set(this.stretch(w).filter((id) => id !== last && !w.grown.has(id) && (!inUse || w.below.has(id))));
    const open = new Set(w.folds.filter((f) => f.open).flatMap((f) => f.ids));
    for (const f of w.folds) for (const id of f.ids) can.add(id);
    const folds: Fold[] = [];
    let run: string[] = [];
    const end = () => { if (run.length > 1) folds.push({ ids: run, open: run.some((id) => open.has(id)) }); run = []; };
    for (const i of w.items) if (can.has(i.id) && w.read.has(i.id)) run.push(i.id); else end();
    end();
    w.folds = folds;
  }
  private tell() { for (const w of Object.values(this.wins)) this.hear(w); }

  markRead(w: Win, ids: string[]) {
    const now = ids.filter((id) => !w.held.has(id) && (!w.read.has(id) || !w.here.has(id)));
    if (!now.length) return;
    for (const id of now) { w.here.add(id); w.read.add(id); if (w.online) this.read.add(id); else w.pending.add(id); }
    if (w.online) this.hearOthers(w);
    this.redraw();
  }
  private hearOthers(w: Win) { this.hear(this.wins[w.name === "A" ? "B" : "A"]); }
  use(name: W) {
    this.touchedAt = Date.now();
    if (this.active === name) return;
    this.active = name;
    this.wins[name].held.clear();
    this.redraw();
  }
  arrive(ids: Id[]) { this.items.push(...ids.map(item)); this.tell(); this.redraw(); }
  setOnline(name: W, on: boolean) {
    const w = this.wins[name];
    w.online = on;
    if (on) {
      // Reading only adds up, so the order of the two does not matter.
      for (const id of w.pending) this.read.add(id);
      w.pending.clear();
      this.tell();
    }
    this.redraw();
  }
  openWindow(name: W) {
    const w = this.wins[name];
    w.open = true;
    this.learn(w);
    w.here = new Set(this.read);
    w.batch = this.fresh(w);
    w.folds = [];
    w.mode = "end";
    w.anchor = { k: w.batch.length ? "new" : "end" };
    this.take(w);
    w.glide = false;
    this.redraw();
  }
  /** The one thing that takes reading back, and it does so everywhere. */
  putBack(name: W, id: string) {
    const from = this.items.findIndex((i) => i.id === id);
    const ids = this.items.slice(from).filter((i) => i.who === "agent").map((i) => i.id);
    for (const w of Object.values(this.wins)) {
      if (!w.online && w.name !== name) continue;
      for (const x of ids) { w.here.delete(x); w.pending.delete(x); }
      w.folds = w.folds.map((f) => ({ ...f, ids: f.ids.filter((x) => !ids.includes(x)) })).filter((f) => f.ids.length > 1);
    }
    for (const x of ids) this.read.delete(x);
    const w = this.wins[name];
    for (const x of ids) { w.held.add(x); w.read.delete(x); }
    w.batch = this.fresh(w);
    this.hearOthers(w);
    this.redraw();
  }
  send(name: W, text: string) {
    const w = this.wins[name];
    if (!text.trim() || !w.online) return;
    const at = new Date().toLocaleTimeString("fi-FI", { hour: "numeric", minute: "2-digit" });
    const mine: Item = { id: `me${this.items.length}`, who: "me", time: at, text: text.trim() };
    this.items.push(mine);
    this.read.add(mine.id);
    w.here.add(mine.id);
    this.learn(w);
    w.anchor = { k: "end" }; w.mode = "end"; this.take(w);
    this.hearOthers(w);
    this.redraw();
    this.timers.push(window.setTimeout(() => {
      this.items.push({ id: `re${this.items.length}`, who: "agent", time: at, text: REPLY });
      this.tell();
      this.redraw();
    }, 1400));
  }

  /* ---------- The story's steps ---------- */
  private run(ops: Op[]) {
    for (const o of ops) {
      if (o.op === "read") {
        const w = this.wins[o.win];
        if (this.active !== o.win) this.active = null;
        for (const id of o.ids) if (w.items.some((i) => i.id === id)) { w.here.add(id); w.read.add(id); this.read.add(id); }
        w.anchor = { k: o.at ?? "end" };
        w.mode = "end";
        if (o.at !== "new") w.batch = this.fresh(w);
        this.take(w);
        this.hearOthers(w);
      } else if (o.op === "arrive") { this.items.push(...o.ids.map(item)); this.tell(); }
      else if (o.op === "grow") { this.grown.add(o.id); this.read.delete(o.id); for (const w of Object.values(this.wins)) w.here.delete(o.id); this.tell(); }
      else if (o.op === "online") this.setOnline(o.win, true);
      else if (o.op === "open") this.openWindow(o.win);
      else if (o.op === "use") { this.active = o.win; this.touchedAt = Date.now(); }
      else this.putBack(o.win, o.id);
    }
  }
  /** The next step, played on whatever the person has done so far. */
  next() {
    if (this.step >= this.story.steps.length - 1) return;
    this.run(this.story.steps[++this.step].ops);
    this.redraw();
  }
  get replyRead() { const last = [...this.items].reverse().find((i) => i.who === "agent"); return !last || this.read.has(last.id); }
}
export const ALL = [...OLD, ...NEW];
