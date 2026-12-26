import { useState } from "react";
import type { NavigateFunction } from "react-router";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { QuickTooltip } from "../../../../web/src/components/QuickTooltip";
import type { Old } from "./archive";
import type { Dir, Moment, Row } from "./data";

// What the versions share: the state, the page's own calls, and the earlier
// rounds' small parts (find, hidden, refresh, nothing yet), as they were.

/** Where the person is on the page. It outlives a visit to a conversation, so
 * that coming back is coming back to the same place. */
export type View = {
  /** 2: the side in sight. */
  side: "open" | "old";
  ws: string | null; q: string;
  /** 3: only what is archived. */
  only: boolean;
  /** How many rows are drawn; scrolling adds more. */
  more: number;
  /** The row that was opened, and where the page stood. */
  last?: string; top: number;
  /** Taken back on this visit: they stay in their place, marked. */
  back: Old[];
};
export const STEP = 60;
export const view0: View = { side: "open", ws: null, q: "", only: false, more: STEP, top: 0, back: [] };
export type St = {
  spaces: string[]; hidden: string[]; rows: Row[]; old: Old[]; part: boolean; clone: boolean; view: View;
  only: Record<"yours" | "running" | "quiet", string | null>;
  panel: string | null; refreshed: number;
  /** For the checks: what was last answered, archived, hidden or taken back,
   * and how many waiting ones were read. */
  mark: { answered?: string; archived?: string; hid?: string; restored?: string; read: number; out?: string };
};
export type Api = {
  st: St; dir: Dir; phone: boolean; moment: Moment;
  set: (p: Partial<St>) => void;
  /** Change where the person is on the page. */
  look: (p: Partial<View>) => void;
  /** Open a conversation from the page and remember the place. */
  open: (id: string) => void;
  say: (t: string, undo?: () => void) => void;
  go: (path: string) => void; nav: NavigateFunction;
  browser: () => void;
  answer: (id: string, text: string) => void;
  archive: (id: string, by?: "agent") => void;
  restore: (id: string) => void;
  read: (id: string) => void;
  hide: (ws: string) => void;
  output: (title: string) => void;
};
export const scroller = (phone: boolean) => document.querySelector<HTMLElement>(phone ? ".pl-app main" : ".pl-app .pl-scroll");

export const byName = (a: string, b: string) => a.localeCompare(b, "fi");
export const wsPath = (ws: string) => `/w/${encodeURIComponent(ws)}`;
export const newPath = (ws: string) => `/new/${encodeURIComponent(ws)}`;
export const wsIn = (path: string, st: St) => (path.startsWith("/c/") ? st.rows.find((r) => path === `/c/${r.id}`)?.ws : path.startsWith("/w/") || path.startsWith("/new/") ? decodeURIComponent(path.split("/")[2]) : undefined);
export const countOf = (st: St, ws: string, state: Row["state"]) => st.rows.filter((r) => r.ws === ws && r.state === state).length;
/** Questions first, since the agent stands still for them; then the newest. */
export const urgent = (a: Row, b: Row) => Number(!!b.ask) - Number(!!a.ask) || a.min - b.min;
export const Tile = (_: { ws: string }) => <Icon name="folder" className="pl-folder" />;

export const FIND_FROM = 12; // the product's own limit for its filter field

/** Finding by name, shared: starts first, then anywhere in the name. */
export function useFind(all: string[]) {
  const [term, setTerm] = useState("");
  const q = term.trim().toLocaleLowerCase("fi");
  const hits = all.filter((w) => w.toLocaleLowerCase("fi").includes(q)).sort((a, b) => Number(b.startsWith(q)) - Number(a.startsWith(q)) || byName(a, b));
  return { term, setTerm, q, hits };
}
/** Enter takes the first hit, with Shift a new conversation in it; the arrows
 * walk the rows. */
export function listKeys(e: React.KeyboardEvent<HTMLElement>) {
  const rows = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-space]")];
  const at = rows.indexOf(document.activeElement as HTMLElement);
  const inField = (e.target as HTMLElement).tagName === "INPUT";
  if (e.key === "Enter" && (inField || (at >= 0 && e.shiftKey))) {
    const row = rows[Math.max(0, at)];
    if (!row) return;
    e.preventDefault();
    (e.shiftKey ? row.closest("li")!.querySelector<HTMLElement>("[data-start]")! : row).click();
  } else if (e.key === "ArrowDown" || (e.key === "ArrowUp" && at >= 0)) {
    e.preventDefault();
    const next = rows[at + (e.key === "ArrowDown" ? 1 : -1)];
    (next ?? (e.key === "ArrowUp" ? e.currentTarget.querySelector<HTMLElement>("input") : null))?.focus();
  }
}
export const Find = ({ term, setTerm, phone }: { term: string; setTerm: (t: string) => void; phone: boolean }) => (
  <div className="pl-find"><Icon name="search" /><input data-testid="space-find" type="text" autoFocus={!phone} autoComplete="off" aria-label="Etsi työtilaa" placeholder="Etsi työtilaa" value={term} onChange={(e) => setTerm(e.target.value)} />{term ? <button type="button" aria-label="Tyhjennä" onClick={() => setTerm("")}><Icon name="cross" /></button> : null}</div>
);
export const Start = ({ api, ws }: { api: Api; ws: string }) => (
  <QuickTooltip label={`Uusi keskustelu: ${ws}`}><ControlButton size="row" variant="quiet" className="pl-start" data-start="" data-testid={`start-${ws}`} aria-label={`Uusi keskustelu työtilassa ${ws}`} onPress={() => api.go(newPath(ws))}><Icon name="plus" /></ControlButton></QuickTooltip>
);
export function Hidden({ api, force }: { api: Api; force: string }) {
  const [open, setOpen] = useState(false);
  const all = api.st.hidden.filter((w) => w.includes(force));
  if (!all.length) return null;
  const shown = open || !!force;
  return <div className="pl-hidden">
    <button type="button" data-testid="space-hidden" aria-expanded={shown} onClick={() => setOpen(!open)}><Icon name={shown ? "down" : "forward"} />Piilotetut <span className="ah-rail-count">{all.length}</span></button>
    {shown ? <ul>{all.map((w) => <li key={w}><span>{w}</span><ControlButton size="inline" variant="secondary" data-testid={`restore-${w}`} aria-label={`Palauta ${w}`} onPress={() => { api.set({ hidden: api.st.hidden.filter((x) => x !== w), spaces: [...api.st.spaces, w] }); api.say(`${w} on taas näkyvissä.`); }}>Palauta</ControlButton></li>)}</ul> : null}
  </div>;
}
export const Refresh = ({ api }: { api: Api }) => <QuickTooltip label="Päivitä luettelo"><ControlButton size="row" variant="quiet" data-testid="space-refresh" aria-label="Päivitä luettelo" onPress={() => { api.set({ refreshed: api.st.refreshed + 1 }); api.say("Luettelo on ajan tasalla."); }}><Icon name="refresh" /></ControlButton></QuickTooltip>;
export const Clone = () => <p className="pl-clone" role="status"><i className="pl-live" data-kind="work" aria-hidden="true" /><span><b>matkablogi</b> kopioituu GitHubista</span></p>;
export const Nothing = ({ api }: { api: Api }) => (
  <div className="pl-none"><b>Ei vielä työtiloja</b><p>Työtila on kansio, jossa agentti tekee yhtä asiaa: sen tiedostot ja keskustelut pysyvät yhdessä.</p>
    <ControlButton size="row" variant="primary" data-testid="space-new" onPress={() => api.go("/add")}><Icon name="plus" />Lisää ensimmäinen työtila</ControlButton></div>
);
