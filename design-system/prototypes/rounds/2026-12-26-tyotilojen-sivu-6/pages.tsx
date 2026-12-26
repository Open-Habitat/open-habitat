import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { Icon } from "../../../../web/src/components/Icon";
import { markedParts } from "../../../../web/src/components/Switcher";
import { dayName, GONE, NOW, type Old, searchAll, stretch } from "./archive";
import { ago, fails, Mark, plain, stateWord } from "./base";
import { DONE, type Row, usedOf } from "./data";
import { type Api, byName, Clone, countOf, Hidden, newPath, Nothing, scroller, Start, STEP, Tile, urgent, wsPath } from "./shared";

// Three answers to how the archive lives on the page of workspaces:
// 1 Below, 2 Sides, 3 Timeline. A row is one press and it opens the
// conversation; nothing is answered, unfolded or taken back here.
// Classes: ln- a row, dy- the days, ol- the archive, sd- 2, tl- 3.

/* ---------- A row ---------- */

type Hit = { text: string; terms: readonly string[]; title: boolean };
const Marked = ({ text, terms }: { text: string; terms: readonly string[] }) => <>{markedParts(text, terms).map((p, i) => (p.mark ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}</>;

/** What an open conversation says for itself, in one line: its question, the
 * current recap's next step, the last reply's first line. */
function gistOf(r: Row): ReactNode {
  if (r.state === "running") return r.answered ? `Vastasit: ${r.answered}` : r.doing;
  if (r.ask) return r.ask.text;
  return r.next && !r.recapIs ? <><b>Seuraavaksi</b> {r.next}</> : plain(r.reply ?? DONE);
}

function Line({ api, id, testid, mark, title, said, gist, ws, when, state, wait, off, fresh, hit }: {
  api: Api; id: string; testid: string; mark: ReactNode; title: string; said: string; gist?: ReactNode; ws?: ReactNode; when?: string;
  state: string; wait?: boolean; off?: boolean; fresh?: boolean; hit?: Hit;
}) {
  return (
    <li className="ln" data-state={state} data-wait={wait || undefined} data-matter={id} data-off={off || undefined} data-fresh={fresh || undefined} data-last={api.st.view.last === id || undefined}>
      <button type="button" data-testid={testid} onClick={() => api.open(id)}>
        <span className="ln-mark">{mark}</span>
        <span className="ln-title">{hit?.title ? <Marked text={title} terms={hit.terms} /> : title}<span className="ah-visually-hidden">, {said}</span></span>
        <span className="ln-gist">{hit ? <Marked text={hit.text} terms={hit.terms} /> : gist}</span>
        {ws ? <span className="ln-ws">{ws}</span> : null}
        {when !== undefined ? <small>{when}</small> : null}
      </button>
    </li>
  );
}
const place = (api: Api, w: string) => <>{w}{GONE.includes(w) ? <i> poistettu</i> : api.st.hidden.includes(w) ? <i> piilotettu</i> : null}</>;
const OpenLine = ({ api, row, when, hit, noWs }: { api: Api; row: Row; when?: string; hit?: Hit; noWs?: boolean }) => (
  <Line api={api} id={row.id} testid={`open-${row.id}`} mark={<Mark row={row} />} title={row.title} said={stateWord(row)} gist={gistOf(row)} ws={noWs ? null : place(api, row.ws)} when={when} state={row.state} wait={row.state === "yours"} hit={hit} />
);
/** Scrolls the page alone, not the window around it. */
const toTop = (el: Element | null | undefined, room = 0) => { const box = scroller(); if (el && box) box.scrollTop += (el.getBoundingClientRect().top - box.getBoundingClientRect().top) * (box.offsetHeight / box.getBoundingClientRect().height) - room; };
/** An archived one: the title, the workspace, what came of it. One taken back
 * on this visit keeps its place until the page is opened anew. */
function OldLine({ api, old, when, hit, noWs, mark }: { api: Api; old: Old; when?: string; hit?: Hit; noWs?: boolean; mark?: boolean }) {
  const back = api.st.view.back.some((o) => o.id === old.id);
  const to = old.to ? api.st.rows.find((r) => r.id === old.to)?.title : undefined;
  const first = back ? <strong>Palautettu, taas avoimissa</strong> : old.left ? <em>{old.left}</em> : old.by === "agent" ? <i>Agentti arkistoi</i> : null;
  return <Line api={api} id={old.id} testid={`old-${old.id}`} state="old" said={back ? "palautettu" : "arkistoitu"} title={old.title} ws={noWs ? null : place(api, old.ws)} when={when} hit={hit} fresh={old.at > NOW}
    mark={back ? <HabitatMark state="done" size={16} /> : mark ? <Icon name="archive" /> : null}
    gist={to ? <>Jatkuu keskustelussa <b>{to}</b></> : <>{first}{old.gist}{old.out ? <span className="ln-out"><Icon name="file" />{old.out}</span> : null}</>} />;
}

/* ---------- The days ---------- */

type Item = { id: string; t: number; ws: string; row?: Row; old?: Old };
const archived = (api: Api): Item[] => [...api.st.old, ...api.st.view.back].map((old) => ({ id: old.id, t: old.at, ws: old.ws, old })).sort((a, b) => b.t - a.t);
const inWs = (api: Api, items: Item[]) => (api.st.view.ws ? items.filter((i) => i.ws === api.st.view.ws) : items);

/** Rows by day in stretches of time, newest first. More are drawn as one
 * scrolls; what is read stays in place, since the browser anchors it. */
function Days({ api, items, counts, mixed, hits }: { api: Api; items: Item[]; counts?: boolean; mixed?: boolean; hits?: Map<string, Hit> }) {
  const { view } = api.st;
  const end = useRef<HTMLButtonElement>(null);
  const left = items.length > view.more;
  const add = () => api.look({ more: view.more + STEP });
  const more = useRef(add); more.current = add;
  useEffect(() => {
    if (!end.current) return;
    const see = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) more.current(); }, { root: scroller(), rootMargin: "400px" });
    see.observe(end.current);
    return () => see.disconnect();
  }, [left, view.more]);
  const total = new Map<string, number>();
  for (const i of items) total.set(stretch(i.t), (total.get(stretch(i.t)) ?? 0) + 1);
  const parts: { name: string; days: { name: string; items: Item[] }[] }[] = [];
  for (const i of items.slice(0, view.more)) {
    const s = stretch(i.t), d = dayName(i.t);
    if (parts.at(-1)?.name !== s) parts.push({ name: s, days: [] });
    const days = parts.at(-1)!.days;
    if (days.at(-1)?.name !== d) days.push({ name: d, items: [] });
    days.at(-1)!.items.push(i);
  }
  return <div className="dy" data-mixed={mixed || undefined}>
    {parts.map((p) => <section key={p.name} data-stretch={p.name}><h3>{p.name}{counts ? <span>{total.get(p.name)}</span> : null}</h3>
      {p.days.map((d) => <div className="dy-day" key={d.name}><h4>{d.name}</h4><ul>{d.items.map((i) => i.row
        ? <OpenLine key={i.id} api={api} row={i.row} hit={hits?.get(i.id)} noWs={!!view.ws} />
        : <OldLine key={i.id} api={api} old={i.old!} hit={hits?.get(i.id)} noWs={!!view.ws} mark={mixed} />)}</ul></div>)}</section>)}
    {left ? <button ref={end} type="button" className="dy-more" data-testid="older" onClick={add}>Näytä vanhempia</button> : null}
  </div>;
}

/* ---------- The search on the page: the same one as Ctrl+K ---------- */

function useSearch(api: Api) {
  const { rows, old, view } = api.st;
  const q = view.q.trim();
  return useMemo(() => {
    if (q.length < 2) return null;
    const { groups, terms } = searchAll(rows, old, q);
    const hits = new Map<string, Hit>();
    for (const g of groups) hits.set(g.conversation.agentId, { title: g.title, terms, text: g.hits[0]?.snippet ?? "" });
    for (const [id, h] of hits) if (!h.text) { const r = rows.find((x) => x.id === id), o = old.find((x) => x.id === id); h.text = r ? plain(r.ask?.text ?? r.reply ?? r.doing ?? "") : o?.gist ?? ""; }
    return { ids: groups.map((g) => g.conversation.agentId), hits };
  }, [q, rows, old]);
}
function Search({ api, label, onType }: { api: Api; label: string; onType?: () => void }) {
  const { q } = api.st.view;
  const set = (t: string) => { api.look({ q: t, more: STEP }); onType?.(); };
  return <div className="pl-find ol-find"><Icon name="search" /><input data-testid="page-find" type="text" autoComplete="off" aria-label={label} placeholder={api.phone ? "Hae" : label} value={q} onChange={(e) => set(e.target.value)} onKeyDown={(e) => {
    if (e.key === "Escape" && q) { e.preventDefault(); set(""); }
    if (e.key === "Enter") document.querySelector<HTMLElement>("[data-results] .ln > button")?.click();
    if (e.key === "ArrowDown") { e.preventDefault(); document.querySelector<HTMLElement>("[data-results] .ln > button")?.focus(); }
  }} />{q ? <button type="button" aria-label="Tyhjennä haku" onClick={() => set("")}><Icon name="cross" /></button> : null}</div>;
}
const lineKeys = (e: React.KeyboardEvent<HTMLElement>) => {
  const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>(".ln > button")], at = all.indexOf(document.activeElement as HTMLElement);
  if (!by || at < 0 || !all[at + by]) return;
  e.preventDefault(); all[at + by].focus();
};
const Miss = ({ api }: { api: Api }) => <p className="pl-empty">Ei osumia: ”{api.st.view.q.trim()}”{api.st.view.ws ? ` työtilassa ${api.st.view.ws}` : ""}. Kokeile lyhyempää sanaa{api.st.view.ws ? " tai kaikkia työtiloja" : ""}.</p>;

/** 1 and 2: the hits in the search's own order, the open ones first. */
function Found({ api, found }: { api: Api; found: NonNullable<ReturnType<typeof useSearch>> }) {
  const { rows, old, view } = api.st;
  const mine = <T extends { ws: string }>(x: T | undefined): x is T => !!x && (!view.ws || x.ws === view.ws);
  const open = found.ids.map((id) => rows.find((r) => r.id === id)).filter(mine);
  const past = found.ids.map((id) => old.find((o) => o.id === id)).filter(mine);
  return <div className="dy ol-found" data-results="">
    {open.length ? <section><h3>Avoimet<span>{open.length}</span></h3><ul>{open.map((r) => <OpenLine key={r.id} api={api} row={r} hit={found.hits.get(r.id)} when={usedOf(r.ws, [r])} />)}</ul></section> : null}
    {past.length ? <section><h3>Arkisto<span>{past.length}</span></h3><ul>{past.slice(0, view.more).map((o) => <OldLine key={o.id} api={api} old={o} hit={found.hits.get(o.id)} when={dayName(o.at)} />)}</ul>
      {past.length > view.more ? <button type="button" className="dy-more" onClick={() => api.look({ more: view.more + STEP })}>Näytä lisää</button> : null}</section> : null}
    {open.length || past.length ? null : <Miss api={api} />}
  </div>;
}

/* ---------- What waits, and the workspaces ---------- */

const Add = ({ api }: { api: Api }) => <ControlButton size="row" variant="secondary" data-testid="space-new" onPress={() => api.go("/add")}><Icon name="folderPlus" />Uusi työtila</ControlButton>;
const numbers = (api: Api) => {
  const n = (s: Row["state"]) => api.st.rows.filter((r) => r.state === s).length;
  return `${n("yours") ? `${n("yours")} odottaa sinua` : "Mikään ei odota sinua"}${n("running") ? ` · ${n("running")} käynnissä` : ""}`;
};
const size = (api: Api) => (api.st.part ? `yli ${Math.floor(api.st.old.length / 10) * 10}` : `${api.st.old.length}`);

/** Taken when the page opens, so that nothing moves under the hand: one that
 * is archived meanwhile stays, marked, and what comes is offered on top. */
function Waits({ api, resume }: { api: Api; resume?: boolean }) {
  const { st } = api;
  const [taken, setTaken] = useState(() => st.rows.filter((r) => r.state === "yours").sort(urgent).map((r) => r.id));
  const now = st.rows.filter((r) => r.state === "yours").sort(urgent).map((r) => r.id);
  const fresh = now.filter((id) => !taken.includes(id));
  const lines = taken.map((id) => {
    const row = st.rows.find((r) => r.id === id), old = st.old.find((o) => o.id === id);
    if (row) return <OpenLine key={id} api={api} row={row} when={ago(row)} />;
    return old ? <Line key={id} api={api} id={id} testid={`open-${id}`} mark={<Icon name="archive" />} title={old.title} said="arkistoitu" gist="Arkistoitu" ws={old.ws} state="old" off /> : null;
  }).filter(Boolean);
  const failed = st.spaces.filter((w) => fails(w));
  const again = !lines.length && resume ? st.rows.filter((r) => r.state === "quiet" && r.next && !r.recapIs).sort((a, b) => a.min - b.min).slice(0, 3) : [];
  return <>
    <div className="wa-new" role="status">{fresh.length ? <button type="button" data-testid="show-fresh" onClick={() => setTaken([...new Set([...fresh, ...taken])])}><Icon name="up" />{fresh.length === 1 ? "1 uusi odottaa" : `${fresh.length} uutta odottaa`}<b>Näytä</b></button> : null}</div>
    {lines.length || failed.length ? <section aria-label="Odottaa sinua" onKeyDown={lineKeys}><ul className="ln-list">{lines}
      {failed.map((w) => <li className="ln" data-state="note" key={w}><button type="button" data-testid={`fail-${w}`} onClick={() => api.go("/schedules")}><span className="ln-mark"><Icon name="clock" /></span><span className="ln-title">{fails(w)!.name}</span><span className="ln-gist">Ajastus: {fails(w)!.failed!.toLocaleLowerCase("fi")}</span><span className="ln-ws">{w}</span><small /></button></li>)}</ul></section> : null}
    {again.length ? <section onKeyDown={lineKeys}><h2>Jatka tästä</h2><ul className="ln-list">{again.map((r) => <OpenLine key={r.id} api={api} row={r} when={ago(r)} />)}</ul></section> : null}
  </>;
}
/** Said short, so that the names fit side by side. */
const lastUsed = (api: Api, w: string) => {
  const min = Math.min(...api.st.rows.filter((r) => r.ws === w).map((r) => r.min), ...api.st.old.filter((o) => o.ws === w).map((o) => (NOW - o.used) / 60_000));
  const d = Math.floor(min / 1440);
  return min === Infinity ? "uusi" : min < 60 ? `${Math.max(1, Math.floor(min))} min` : min < 1440 ? `${Math.floor(min / 60)} t` : d < 14 ? `${d} pv` : d < 60 ? `${Math.floor(d / 7)} vk` : `${Math.floor(d / 30)} kk`;
};
/** Every workspace in its place by name, whether or not something waits. */
function Spaces({ api }: { api: Api }) {
  const { st } = api;
  return <section className="sp"><h2>Kaikki työtilat</h2>{st.clone ? <Clone /> : null}
    <ul className="pl-rest">{[...st.spaces].sort(byName).map((w) => <li key={w}><button type="button" className="pl-row" data-space="" data-testid={`space-${w}`} onClick={() => api.go(wsPath(w))}><Tile ws={w} /><span>{w}</span>
      <small>{countOf(st, w, "yours") ? <b>{countOf(st, w, "yours")}<i> odottaa</i></b> : countOf(st, w, "running") ? <span className="wa-run"><HabitatMark state="working" size={13} /><i>käynnissä</i></span> : lastUsed(api, w)}</small></button><Start api={api} ws={w} /></li>)}</ul>
    <Hidden api={api} force="" /></section>;
}

/* ---------- The archive's own parts ---------- */

const spread = (api: Api) => {
  const n = new Map<string, number>();
  for (const o of api.st.old) n.set(o.ws, (n.get(o.ws) ?? 0) + 1);
  const rank = (w: string) => (GONE.includes(w) ? 2 : api.st.hidden.includes(w) ? 1 : 0);
  return [...n].sort(([a], [b]) => rank(a) - rank(b) || byName(a, b)).map(([w, k]) => ({ w, k, note: ["", "piilotettu", "poistettu"][rank(w)] }));
};
const choose = (api: Api, ws: string | null) => api.look({ ws, more: STEP, last: undefined });
const Pick = ({ api }: { api: Api }) => {
  const { ws } = api.st.view, all = spread(api);
  return <span className="ol-pick" data-on={!!ws || undefined}><select data-testid="old-ws" aria-label="Työtila" value={ws ?? ""} onChange={(e) => choose(api, e.target.value || null)}><option value="">Kaikki työtilat</option>
    {ws && !all.some((x) => x.w === ws) ? <option value={ws}>{ws} · 0</option> : null}{all.map((x) => <option key={x.w} value={x.w}>{x.w} · {x.k}{x.note ? ` (${x.note})` : ""}</option>)}</select><Icon name="down" /></span>;
};
const Broken = ({ api }: { api: Api }) => !api.st.part ? null : <p className="ol-part" role="status"><Icon name="warning" /><span>Arkistoa ei saatu luettua kokonaan. Vanhempia keskusteluja voi puuttua tästä ja hausta.</span>
  <ControlButton size="inline" variant="secondary" data-testid="read-again" onPress={() => { api.set({ part: false }); api.say("Arkisto on nyt kokonaan luettu."); }}>Lue uudelleen</ControlButton></p>;
function Archive({ api, found }: { api: Api; found: ReturnType<typeof useSearch> }) {
  const items = inWs(api, archived(api));
  if (found) return <Found api={api} found={found} />;
  if (!api.st.old.length && !items.length) return <p className="pl-empty">Arkisto on tyhjä. Arkistoimasi keskustelut tulevat tähän, joka työtilasta.</p>;
  if (!items.length) return <p className="pl-empty">Työtilassa {api.st.view.ws} ei ole arkistoituja keskusteluja.</p>;
  return <div data-results=""><Days api={api} items={items} counts /></div>;
}

/** Back from a conversation: the page stands where it stood, and the row that
 * was opened has the focus. */
function useReturn(api: Api) {
  useLayoutEffect(() => {
    const { last, top } = api.st.view, box = scroller();
    if (!last || !box) return;
    document.querySelector<HTMLElement>(`.pl-app [data-matter="${CSS.escape(last)}"] > button`)?.focus({ preventScroll: true });
    box.scrollTop = top;
  }, []);
}

/* ---------- 1 Alla ---------- */

export function Below({ api }: { api: Api }) {
  const { st, phone } = api;
  const found = useSearch(api);
  const old = useRef<HTMLElement>(null);
  const jump = () => { toTop(old.current); if (!phone) old.current?.querySelector("input")?.focus({ preventScroll: true }); };
  useReturn(api);
  // From a workspace's own page: straight to its archive.
  useLayoutEffect(() => { if (st.view.side === "old") { jump(); api.look({ side: "open" }); } }, []);
  if (!st.spaces.length) return <div className="pl-page" data-testid="spaces-page"><header><div><h1>Työtilat</h1></div></header><Nothing api={api} /></div>;
  return (
    <div className="pl-page wa" data-testid="spaces-page">
      <header><div><h1>Työtilat</h1><p>{numbers(api)}</p></div>
        {st.old.length ? <ControlButton size="row" variant="quiet" data-testid="to-old" onPress={jump}><Icon name="down" />Arkisto</ControlButton> : null}<Add api={api} /></header>
      <Waits api={api} resume />
      <Spaces api={api} />
      <section className="ol" ref={old} data-weekly={st.view.ws ?? ""} data-empty={!st.old.length || undefined} onKeyDown={lineKeys}>
        <div className="ol-head"><h2>Arkisto{st.old.length ? <span>{size(api)}</span> : null}</h2>{st.old.length ? <><Search api={api} label="Hae keskusteluista" /><Pick api={api} /></> : null}</div>
        <Broken api={api} />
        <Archive api={api} found={found} />
      </section>
    </div>
  );
}

/* ---------- 2 Oma puoli ---------- */

export function Sides({ api }: { api: Api }) {
  const { st, phone } = api;
  const found = useSearch(api);
  const old = st.view.side === "old";
  useReturn(api);
  const turn = (side: "open" | "old") => {
    if (side === st.view.side) return;
    api.look({ side, last: undefined, top: 0, more: STEP });
    scroller()?.scrollTo(0, 0);
    if (side === "old" && !phone) requestAnimationFrame(() => document.querySelector<HTMLElement>('.pl-app [data-testid="page-find"]')?.focus({ preventScroll: true }));
  };
  const items = archived(api), shown = inWs(api, items);
  const stretches = [...new Set(shown.map((i) => stretch(i.t)))];
  const to = (name: string) => {
    const at = shown.findIndex((i) => stretch(i.t) === name);
    api.look({ more: Math.max(st.view.more, at + STEP) });
    requestAnimationFrame(() => requestAnimationFrame(() => toTop(document.querySelector(`.pl-app [data-stretch="${name}"]`), 92)));
  };
  if (!st.spaces.length) return <div className="pl-page" data-testid="spaces-page"><header><div><h1>Työtilat</h1></div></header><Nothing api={api} /></div>;
  const tab = (side: "open" | "old", name: string, n?: string) => <button type="button" data-testid={`side-${side}`} aria-pressed={st.view.side === side} onClick={() => turn(side)}>{name}{n ? <span>{n}</span> : null}</button>;
  return (
    <div className="pl-page wa sd" data-testid="spaces-page">
      <header><div className="sd-top"><h1>Työtilat</h1><span className="sd-tabs" role="group" aria-label="Puoli">{tab("open", "Avoimet", `${st.rows.length}`)}{tab("old", "Arkisto", st.old.length ? size(api) : undefined)}</span></div>{old ? null : <Add api={api} />}</header>
      {old ? <section className="ol" data-weekly={st.view.ws ?? ""} data-empty={!st.old.length || undefined} onKeyDown={lineKeys}>
        {st.old.length ? <div className="ol-head"><Search api={api} label="Hae keskusteluista" /><Pick api={api} />
          {found || stretches.length < 3 ? null : <div className="sd-months" role="group" aria-label="Siirry aikaan">{stretches.map((s) => <button key={s} type="button" data-testid={`to-${s}`} onClick={() => to(s)}>{s.replace(" viikolla", " vko").replace("Tällä", "Tämä").replace("Viime", "Viime")}</button>)}</div>}</div> : null}
        <Broken api={api} />
        <div className="sd-cols">
          {st.old.length ? <nav aria-label="Arkisto työtiloittain"><ul>{[{ w: null, k: st.old.length, note: "" }, ...spread(api)].map((x, i, all) => <li key={x.w ?? ""}>{x.note && !all[i - 1].note ? <h4>Piilotetut ja poistetut</h4> : null}<button type="button" data-testid={`ws-${x.w ?? "all"}`} aria-pressed={st.view.ws === x.w} onClick={() => choose(api, x.w)}><span title={x.note || undefined}>{x.w ?? "Kaikki työtilat"}</span><small>{x.k}</small></button></li>)}</ul></nav> : null}
          <div><Archive api={api} found={found} /></div>
        </div>
      </section> : <><Waits api={api} resume /><Spaces api={api} /></>}
    </div>
  );
}

/* ---------- 3 Aikajana ---------- */

export function Timeline({ api }: { api: Api }) {
  const { st } = api;
  const { ws, only } = st.view;
  const found = useSearch(api);
  const [away, setAway] = useState(!!ws && !st.spaces.includes(ws));
  const line = useRef<HTMLElement>(null);
  // Words and the switch bring the line to the top, so that what waits does
  // not stand between the question and its answer.
  const up = () => toTop(line.current);
  useReturn(api);
  useLayoutEffect(() => { if (st.view.side === "old") { up(); api.look({ side: "open" }); } }, []);
  if (!st.spaces.length) return <div className="pl-page" data-testid="spaces-page"><header><div><h1>Työtilat</h1></div></header><Nothing api={api} /></div>;
  const back = new Set(st.view.back.map((o) => o.id));
  const all: Item[] = [
    ...st.rows.filter((r) => !back.has(r.id)).map((row) => ({ id: row.id, t: NOW - row.min * 60_000, ws: row.ws, row })),
    ...[...st.old, ...st.view.back].map((old) => ({ id: old.id, t: Math.min(old.used, NOW), ws: old.ws, old })),
  ].sort((a, b) => b.t - a.t);
  // What waits is on top already, so the timeline leaves it out, unless one
  // asks for a word or a workspace.
  const items = inWs(api, all).filter((i) => (found ? found.hits.has(i.id) : only ? !!i.old : ws || i.row?.state !== "yours"));
  const others = spread(api).filter((x) => x.note);
  const hidden = [...new Set([...st.hidden, ...others.map((x) => x.w)])];
  const chip = (w: string) => <button key={w} type="button" className="tl-chip" data-space="" data-testid={`chip-${w}`} aria-pressed={ws === w} onClick={() => choose(api, ws === w ? null : w)}>{place(api, w)}</button>;
  return (
    <div className="pl-page wa tl" data-testid="spaces-page" data-weekly={only ? ws ?? "" : undefined}>
      <header><div><h1>Työtilat</h1><p>{numbers(api)}</p></div><Add api={api} /></header>
      {st.clone ? <Clone /> : null}
      <Waits api={api} />
      <section className="ol" ref={line} onKeyDown={lineKeys}>
        <div className="ol-head"><Search api={api} label="Hae keskusteluista" onType={up} />{st.old.length ? <button type="button" className="tl-only" role="switch" aria-checked={only} data-testid="only-old" onClick={() => { api.look({ only: !only, more: STEP }); up(); }}><i aria-hidden="true" />Vain arkistoidut</button> : null}</div>
        <div className="tl-ws" role="group" aria-label="Rajaa työtilaan">{[...st.spaces].sort(byName).map(chip)}
          {hidden.length ? away ? hidden.map(chip) : <button type="button" className="tl-chip" data-quiet="" data-testid="chips-hidden" onClick={() => setAway(true)}>+ {hidden.length} piilossa</button> : null}</div>
        {ws ? <div className="tl-one"><b>{ws}</b><span>{inWs(api, all).length === 1 ? "1 keskustelu" : `${inWs(api, all).length} keskustelua`}</span>
          {st.spaces.includes(ws) ? <><ControlButton size="row" variant="secondary" data-testid={`start-${ws}`} onPress={() => api.go(newPath(ws))}><Icon name="plus" />Uusi keskustelu</ControlButton><ControlButton size="row" variant="quiet" data-testid={`space-${ws}`} onPress={() => api.go(wsPath(ws))}>Avaa työtilan sivu</ControlButton></>
            : st.hidden.includes(ws) ? <ControlButton size="row" variant="secondary" data-testid={`restore-${ws}`} onPress={() => { api.set({ hidden: st.hidden.filter((x) => x !== ws), spaces: [...st.spaces, ws] }); api.say(`${ws} on taas näkyvissä.`); }}>Palauta työtila</ControlButton> : null}</div> : null}
        <Broken api={api} />
        <div data-results="">{items.length ? <Days api={api} items={items} mixed counts={only && !found} hits={found?.hits} /> : found ? <Miss api={api} /> : <p className="pl-empty">Ei muita keskusteluja.</p>}</div>
      </section>
    </div>
  );
}
